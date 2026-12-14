"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { nameSchema } from "@/lib/validations/course";
import type { FormState } from "@/components/action-form";

const ADMINS = ["admin", "super_admin"] as const;
const uuid = z.string().uuid();

async function run(fn: (db: Awaited<ReturnType<typeof createClient>>) => PromiseLike<{ error: { message: string; code?: string } | null }>, ok: string): Promise<FormState> {
  await requireRole([...ADMINS]);
  const { error } = await fn(await createClient()); // RLS يمنع غير المديرين حتى لو تجاوز أحدهم الواجهة
  if (error) return { error: error.code === "23505" ? "العنصر موجود من قبل" : "تعذّر الحفظ: " + error.message };
  revalidatePath("/admin/structure");
  return { ok };
}

export async function addStage(_: FormState, fd: FormData) {
  const name = nameSchema.safeParse(fd.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  return run(async (db) => {
    const { count } = await db.from("academic_stages").select("*", { count: "exact", head: true });
    return db.from("academic_stages").insert({ name: name.data, sort_order: (count ?? 0) + 1 });
  }, "تمت إضافة المرحلة");
}

export async function addGrade(_: FormState, fd: FormData) {
  const name = nameSchema.safeParse(fd.get("name"));
  const stage = uuid.safeParse(fd.get("stageId"));
  if (!name.success) return { error: name.error.issues[0].message };
  if (!stage.success) return { error: "اختر المرحلة" };
  return run(async (db) => {
    const { count } = await db.from("grades").select("*", { count: "exact", head: true }).eq("stage_id", stage.data);
    return db.from("grades").insert({ name: name.data, stage_id: stage.data, sort_order: (count ?? 0) + 1 });
  }, "تمت إضافة الصف");
}

export async function addSubject(_: FormState, fd: FormData) {
  const name = nameSchema.safeParse(fd.get("name"));
  if (!name.success) return { error: name.error.issues[0].message };
  return run((db) => db.from("subjects").insert({ name: name.data }), "تمت إضافة المادة");
}

export async function linkSubject(_: FormState, fd: FormData) {
  const g = uuid.safeParse(fd.get("gradeId")), s = uuid.safeParse(fd.get("subjectId"));
  if (!g.success || !s.success) return { error: "اختر الصف والمادة" };
  return run((db) => db.from("grade_subjects").upsert({ grade_id: g.data, subject_id: s.data }), "تم ربط المادة بالصف");
}

const TABLES = { stage: "academic_stages", grade: "grades", subject: "subjects" } as const;

/** حذف ناعم: يخفي العنصر دون كسر الكورسات المرتبطة به. */
export async function removeItem(_: FormState, fd: FormData) {
  const kind = String(fd.get("kind")) as keyof typeof TABLES;
  const id = uuid.safeParse(fd.get("id"));
  if (!(kind in TABLES) || !id.success) return { error: "طلب غير صحيح" };
  return run((db) => db.from(TABLES[kind]).update({ deleted_at: new Date().toISOString(), is_active: false }).eq("id", id.data), "تم الحذف");
}
