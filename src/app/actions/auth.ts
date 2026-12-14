"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { roleHome, type Role } from "@/lib/auth";
import { studentSignUpSchema, loginSchema, classifyIdentifier } from "@/lib/validations/auth";
import { getSettings } from "@/lib/settings";

export type ActionResult = { error?: string; fieldErrors?: Record<string, string[] | undefined> };

const PHONE_DOMAIN = "phone.almoalem.app";

export async function signUpAction(input: unknown): Promise<ActionResult> {
  const parsed = studentSignUpSchema.safeParse(input); // .strict(): أي حقل role يُرفض
  if (!parsed.success) return { error: "تحقق من البيانات المدخلة", fieldErrors: parsed.error.flatten().fieldErrors };
  const d = parsed.data;

  // إعدادات التسجيل من لوحة الإدارة (يفرضها الخادم لا الواجهة فقط)
  const { registration } = await getSettings();
  if (!registration.open) return { error: "التسجيل مغلق حاليًا. تواصل مع الإدارة." };
  if (registration.email_required && !d.email) return { error: "البريد الإلكتروني مطلوب للتسجيل", fieldErrors: { email: ["البريد الإلكتروني مطلوب"] } };

  const admin = createAdminClient();
  const { data: existing } = await admin.from("profiles").select("id").eq("phone", d.phone).maybeSingle();
  if (existing) return { error: "رقم الهاتف مسجّل من قبل" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: d.email ?? `${d.phone}@${PHONE_DOMAIN}`,
    password: d.password,
    options: { data: { full_name: d.fullName, phone: d.phone, grade_id: d.gradeId, governorate: d.governorate } },
  });
  if (error) return { error: error.message.includes("registered") ? "البريد الإلكتروني مسجّل من قبل" : "تعذّر إنشاء الحساب، حاول مرة أخرى" };
  if (!data.session) return { error: "تم إنشاء الحساب لكن تأكيد البريد مفعّل في Supabase. عطّل Confirm email من إعدادات Authentication." };
  redirect("/student");
}

export async function signInAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { error: "أدخل بياناتك كاملة" };
  const { kind, value } = classifyIdentifier(parsed.data.identifier);

  let email = value;
  if (kind === "phone") {
    const { data } = await createAdminClient().from("profiles").select("email").eq("phone", value).maybeSingle();
    email = data?.email ?? `${value}@${PHONE_DOMAIN}`;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: parsed.data.password });
  if (error || !data.user) return { error: "بيانات الدخول غير صحيحة" };

  const { data: profile } = await supabase.from("profiles").select("role,is_active").eq("id", data.user.id).single();
  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return { error: "هذا الحساب معطّل. تواصل مع الإدارة." };
  }
  redirect(roleHome(profile.role as Role));
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function resetPasswordAction(email: string): Promise<ActionResult> {
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "أدخل بريدًا إلكترونيًا صحيحًا" };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/login` });
  return {}; // نفس الرد دائمًا حتى لا يُكشف وجود الحساب
}
