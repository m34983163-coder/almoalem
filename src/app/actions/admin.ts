"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createTeacherSchema, grantBundleSchema, renewSchema, toggleSchema, roleSchema } from "@/lib/validations/admin";
import type { FormState } from "@/components/action-form";

const ADMINS = ["admin", "super_admin"] as const;
const PHONE_DOMAIN = "phone.almoalem.app";
const refresh = () => { revalidatePath("/admin/subscriptions"); revalidatePath("/admin/users"); revalidatePath("/admin"); };

export async function grantBundleAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...ADMINS]);
  const courseIds = fd.getAll("courseIds").map(String);
  const amounts = Object.fromEntries(courseIds.map((id) => [id, fd.get(`amount_${id}`)]).filter(([, v]) => v !== null && v !== ""));
  const parsed = grantBundleSchema.safeParse({ phone: fd.get("phone"), courseIds, amounts, reason: fd.get("reason"), days: fd.get("days") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const { phone, reason, days } = parsed.data;

  const db = await createClient();
  const { data: student } = await db.from("profiles").select("id,full_name,is_active").eq("phone", phone).eq("role", "student").maybeSingle();
  if (!student) return { error: "لا يوجد طالب بهذا الرقم" };
  if (!student.is_active) return { error: "حساب الطالب معطّل" };

  const done: string[] = [];
  for (const courseId of courseIds) {
    // كل استدعاء يتحقق أن المستدعي مدير، ويسجّل من فعّل ولماذا في audit_logs
    const { error } = await db.rpc("admin_grant_enrollment", { p_student: student.id, p_course: courseId, p_reason: reason, p_days: days ?? null, p_amount: parsed.data.amounts[courseId] ?? null });
    if (error) { refresh(); return { error: `تم فتح ${done.length} من ${courseIds.length} ثم حدث خطأ: ${error.message}` }; }
    done.push(courseId);
  }
  refresh();
  return { ok: `تم فتح ${done.length} كورس للطالب ${student.full_name}` };
}

export async function renewAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...ADMINS]);
  const p = renewSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const { error } = await (await createClient()).rpc("admin_renew_enrollment", { p_enrollment: p.data.id, p_days: p.data.days, p_reason: p.data.reason, p_amount: p.data.amount ?? null });
  if (error) return { error: error.message };
  refresh();
  return { ok: "تم تجديد الاشتراك" };
}

export async function toggleEnrollmentAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...ADMINS]);
  const p = toggleSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const { error } = await (await createClient()).rpc("admin_set_enrollment_active", { p_enrollment: p.data.id, p_active: p.data.active, p_reason: p.data.reason });
  if (error) return { error: error.message };
  refresh();
  return { ok: p.data.active ? "تم استئناف الاشتراك" : "تم إيقاف الاشتراك" };
}

export async function toggleUserAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...ADMINS]);
  const p = toggleSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const { error } = await (await createClient()).rpc("admin_set_user_active", { p_user: p.data.id, p_active: p.data.active, p_reason: p.data.reason });
  if (error) return { error: error.message };
  // حظر/رفع حظر الحساب في Supabase Auth أيضًا حتى تسقط الجلسات الجديدة (RLS يمنع الوصول للبيانات فورًا في كل الأحوال)
  const ban = await createAdminClient().auth.admin.updateUserById(p.data.id, { ban_duration: p.data.active ? "none" : "876000h" });
  refresh();
  if (ban.error) return { error: "عُطّل الحساب في المنصة لكن تعذّر حظره في Supabase Auth: " + ban.error.message };
  return { ok: p.data.active ? "تم تفعيل الحساب" : "تم تعطيل الحساب" };
}

export async function changeRoleAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...ADMINS]);
  const p = roleSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const { error } = await (await createClient()).rpc("admin_set_role", { p_user: p.data.id, p_role: p.data.role, p_reason: p.data.reason });
  if (error) return { error: error.message };
  refresh();
  return { ok: "تم تغيير الدور" };
}

export async function createTeacherAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole([...ADMINS]);
  const p = createTeacherSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const d = p.data;
  const admin = createAdminClient();

  const { data: taken } = await admin.from("profiles").select("id").eq("phone", d.phone).maybeSingle();
  if (taken) return { error: "رقم الهاتف مسجّل من قبل" };

  const { data, error } = await admin.auth.admin.createUser({
    email: d.email ?? `${d.phone}@${PHONE_DOMAIN}`, password: d.password, email_confirm: true,
    user_metadata: { full_name: d.fullName, phone: d.phone },
  });
  if (error || !data.user) return { error: error?.message.includes("already") ? "البريد الإلكتروني مسجّل من قبل" : "تعذّر إنشاء الحساب: " + (error?.message ?? "") };

  // المشغّل ينشئ الملف كطالب؛ نرقّيه هنا بمفتاح الخادم (لا يمكن للعميل فعل ذلك)
  const up = await admin.from("profiles").update({ role: "teacher" }).eq("id", data.user.id);
  if (up.error) { await admin.auth.admin.deleteUser(data.user.id); return { error: "تعذّر تعيين الدور: " + up.error.message }; }
  await admin.from("audit_logs").insert({ actor_id: me.id, action: "teacher_created", entity: "profiles", entity_id: data.user.id, details: { phone: d.phone } });
  refresh();
  return { ok: `تم إنشاء حساب المدرس ${d.fullName}. سلّمه رقم الهاتف وكلمة المرور.` };
}

/** تمييز مدرس ليظهر في «المدرسون المميزون» بالصفحة الرئيسية. */
export async function toggleFeaturedAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...ADMINS]);
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return { error: "طلب غير صحيح" };
  const featured = fd.get("featured") === "true";
  const { data, error } = await (await createClient()).from("teachers").update({ is_featured: featured }).eq("profile_id", id.data).select("profile_id");
  if (error || !data?.length) return { error: "تعذّر التحديث" };
  revalidatePath("/");
  refresh();
  return { ok: featured ? "أصبح المدرس مميزًا" : "أُلغي تمييز المدرس" };
}
