import { createClient } from "@supabase/supabase-js";

/**
 * عميل للبيانات العامة فقط (بلا جلسة ولا كوكيز) حتى تبقى الصفحات العامة قابلة للتخزين المؤقت.
 * يعمل بمفتاح anon وتحكمه سياسات RLS للزوار.
 */
export function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("متغيرات Supabase غير مضبوطة. راجع .env.example");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
