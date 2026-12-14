import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** عميل Supabase للخادم يستخدم مفتاح anon + جلسة المستخدم (تُطبَّق سياسات RLS). */
export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("متغيرات Supabase غير مضبوطة. راجع .env.example");
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); } catch { /* Server Component */ }
      },
    },
  });
}
