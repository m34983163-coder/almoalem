import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import RegisterForm from "./register-form";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "إنشاء حساب" };

export default async function RegisterPage() {
  const { registration } = await getSettings();
  if (!registration.open) {
    return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 text-center"><h1 className="mb-3 text-2xl font-extrabold">التسجيل مغلق حاليًا</h1><p className="text-muted">لا تُقبل حسابات جديدة الآن. إن كان لديك حساب فسجّل الدخول.</p><Link href="/login" className="mt-4 font-bold text-brand">تسجيل الدخول</Link></main>;
  }
  const supabase = await createClient();
  const { data: grades } = await supabase.from("grades").select("id,name").eq("is_active", true).is("deleted_at", null).order("sort_order");
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <h1 className="mb-6 text-3xl font-extrabold">إنشاء حساب طالب</h1>
      <RegisterForm grades={grades ?? []} emailRequired={registration.email_required} />
    </main>
  );
}
