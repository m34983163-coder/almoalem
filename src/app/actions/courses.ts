"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { courseSchema } from "@/lib/validations/course";
import { COVER_BUCKET, COVER_MIME, MAX_COVER_BYTES, coverPublicUrl, isCoverUrl } from "@/lib/cover";
import type { FormState } from "@/components/action-form";

function refresh() {
  revalidatePath("/admin/courses");
  revalidatePath("/teacher/courses");
  revalidatePath("/");
}

/** رفع غلاف الكورس: يتحقق الخادم من النوع والحجم ثم يصدر رابط رفع موقّعًا، والمتصفح يرفع مباشرة. */
export async function prepareCoverUpload(mime: string, size: number): Promise<{ error?: string; path?: string; token?: string; url?: string }> {
  const me = await requireRole(["teacher", "admin", "super_admin"]);
  const ext = COVER_MIME[mime];
  if (!ext) return { error: "المسموح به صور JPG أو PNG أو WEBP فقط" };
  if (size <= 0 || size > MAX_COVER_BYTES) return { error: "الحد الأقصى لحجم الصورة 5 ميجابايت" };
  const path = `${me.id}/${randomUUID()}.${ext}`;
  const { data, error } = await createAdminClient().storage.from(COVER_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "تعذّر تجهيز الرفع. تأكد من تشغيل الترحيل 0008 في Supabase." };
  return { path, token: data.token, url: coverPublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL!, path) };
}

export async function saveCourse(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole(["teacher", "admin", "super_admin"]);
  const parsed = courseSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const c = parsed.data;

  // المدرس مالك كورسه دائمًا. المدير إن لم يحدد مدرسًا يصبح هو مالك الكورس (يمكن نقله لاحقًا).
  const teacherId = me.role === "teacher" ? me.id : c.teacherId ?? me.id;

  if (c.coverUrl && !isCoverUrl(c.coverUrl, process.env.NEXT_PUBLIC_SUPABASE_URL)) return { error: "رابط صورة الغلاف غير صالح" };

  const db = await createClient();
  const { data: grade } = await db.from("grades").select("stage_id").eq("id", c.gradeId).is("deleted_at", null).maybeSingle();
  if (!grade) return { error: "الصف غير موجود" };
  if (c.subjectId) {
    const { data: link } = await db.from("grade_subjects").select("grade_id").eq("grade_id", c.gradeId).eq("subject_id", c.subjectId).maybeSingle();
    if (!link) return { error: "هذه المادة غير مرتبطة بالصف المختار. اربطها من صفحة المراحل والصفوف والمواد." };
  }

  const row = {
    title: c.title, description: c.description ?? null,
    stage_id: grade.stage_id, grade_id: c.gradeId,
    ...(c.subjectId ? { subject_id: c.subjectId } : {}), // المادة اختيارية ولا تُمسح عند التعديل
    ...(c.coverUrl ? { cover_url: c.coverUrl } : {}),
    is_free: c.isFree, price: c.isFree ? 0 : c.price ?? 0, access_days: c.accessDays ?? null,
    is_published: c.isPublished,
  };

  if (c.id) {
    // المدرس لا يغيّر مالك الكورس؛ RLS يرفض تعديل كورس غيره (يرجع صفر صفوف)
    const { data, error } = await db.from("courses").update(row).eq("id", c.id).select("id");
    if (error) return { error: "تعذّر الحفظ: " + error.message };
    if (!data?.length) return { error: "غير مسموح بتعديل هذا الكورس" };
  } else {
    const { error } = await db.from("courses").insert({ ...row, teacher_id: teacherId });
    if (error) return { error: "تعذّر الإنشاء: " + error.message };
  }
  refresh();
  return { ok: c.id ? "تم حفظ التعديلات" : "تم إنشاء الكورس" };
}

export async function deleteCourse(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole(["teacher", "admin", "super_admin"]);
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { data, error } = await db.from("courses").update({ deleted_at: new Date().toISOString(), is_published: false }).eq("id", id.data).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "غير مسموح بحذف هذا الكورس" };
  refresh();
  return { ok: "تم حذف الكورس" };
}
