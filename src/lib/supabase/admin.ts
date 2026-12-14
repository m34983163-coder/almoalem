import { createClient } from "@supabase/supabase-js";

/**
 * عميل بصلاحيات الخادم الكاملة (يتجاوز RLS). يُستخدم فقط داخل Server Actions / Route Handlers،
 * ولا يُستورد أبدًا من مكوّن عميل ("use client").
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY غير مضبوط في متغيرات البيئة");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
