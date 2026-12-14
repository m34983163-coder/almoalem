"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionProfile } from "@/lib/auth";
import { profileSchema, passwordSchema } from "@/lib/validations/profile";
import type { FormState } from "@/components/action-form";

const opt = (v: FormDataEntryValue | null) => { const s = typeof v === "string" ? v.trim() : ""; return s === "" ? undefined : s; };

/** تعديل الملف الشخصي: الاسم لكل الأدوار، والمحافظة/الصف للطالب، والنبذة للمدرس. الهاتف والدور لا يُعدّلان من هنا. */
export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await getSessionProfile();
  if (!me) return { error: "سجّل الدخول أولًا" };
  const p = profileSchema.safeParse({ fullName: fd.get("fullName"), governorate: opt(fd.get("governorate")), gradeId: opt(fd.get("gradeId")), bio: opt(fd.get("bio")) });
  if (!p.success) return { error: p.error.issues[0].message };
  const db = await createClient();
  const r1 = await db.from("profiles").update({ full_name: p.data.fullName }).eq("id", me.id).select("id");
  if (r1.error || !r1.data?.length) return { error: "تعذّر حفظ البيانات" };
  if (me.role === "student") {
    const upd: Record<string, string> = {};
    if (p.data.governorate) upd.governorate = p.data.governorate;
    if (p.data.gradeId) upd.grade_id = p.data.gradeId;
    if (Object.keys(upd).length) {
      const r = await db.from("students").update(upd).eq("profile_id", me.id).select("profile_id");
      if (r.error || !r.data?.length) return { error: "تعذّر حفظ بيانات الطالب" };
    }
  }
  if (me.role === "teacher") {
    const r = await db.from("teachers").update({ bio: p.data.bio ?? null }).eq("profile_id", me.id).select("profile_id");
    if (r.error || !r.data?.length) return { error: "تعذّر حفظ النبذة" };
  }
  revalidatePath("/", "layout");
  return { ok: "تم حفظ البيانات" };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await getSessionProfile();
  if (!me) return { error: "سجّل الدخول أولًا" };
  const p = passwordSchema.safeParse({ password: fd.get("password"), confirm: fd.get("confirm") });
  if (!p.success) return { error: p.error.issues[0].message };
  const { error } = await (await createClient()).auth.updateUser({ password: p.data.password });
  return error ? { error: "تعذّر تغيير كلمة المرور، سجّل الدخول من جديد وحاول ثانيةً" } : { ok: "تم تغيير كلمة المرور" };
}
