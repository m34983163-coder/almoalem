"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseSettingsForm, PUBLIC_KEYS } from "@/lib/validations/settings";
import type { FormState } from "@/components/action-form";

/** للمدير العام فقط. RLS يرفض الكتابة لغيره حتى لو تجاوز أحدهم الواجهة. */
export async function saveSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole(["super_admin"]);
  const p = parseSettingsForm(Object.fromEntries(fd));
  if (!p.success) { const i = p.error.issues[0]; return { error: i?.message ?? "بيانات غير صحيحة" }; }
  const d = p.data;
  const pub = new Set<string>(PUBLIC_KEYS);
  const rows = Object.entries({
    site_name: d.site_name, site_tagline: d.site_tagline, description: d.description, logo_url: d.logo_url ?? "",
    colors: d.colors, contact: d.contact, social: d.social, registration: d.registration, courses: d.courses, notifications: d.notifications,
  }).map(([key, value]) => ({ key, value, is_public: pub.has(key), updated_by: me.id, updated_at: new Date().toISOString() }));

  const db = await createClient();
  const { error } = await db.from("platform_settings").upsert(rows, { onConflict: "key" });
  if (error) return { error: "تعذّر الحفظ: " + error.message };
  revalidatePath("/", "layout");
  return { ok: "تم حفظ الإعدادات" };
}
