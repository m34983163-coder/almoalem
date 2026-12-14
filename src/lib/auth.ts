import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "student" | "teacher" | "admin" | "super_admin";
export type SessionProfile = { id: string; role: Role; full_name: string; is_active: boolean };

export function roleHome(role: Role): string {
  return role === "student" ? "/student" : role === "teacher" ? "/teacher" : "/admin";
}

export async function getSessionProfile(): Promise<SessionProfile | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser(); // يتحقق من الجلسة لدى Supabase
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("id,role,full_name,is_active").eq("id", user.id).single();
  return (data as SessionProfile | null) ?? null;
}

/** حماية على الخادم: يعيد الملف الشخصي أو يحوّل المستخدم. */
export async function requireRole(allowed: Role[]): Promise<SessionProfile> {
  const p = await getSessionProfile();
  if (!p) redirect("/login");
  if (!p.is_active) redirect("/login?error=disabled");
  if (!allowed.includes(p.role)) redirect(roleHome(p.role));
  return p;
}
