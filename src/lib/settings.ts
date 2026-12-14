import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { DEFAULT_SETTINGS, PUBLIC_KEYS, mergeSettings, type Settings } from "@/lib/validations/settings";

/** إعدادات المنصة العامة. أي فشل في القراءة يعيد القيم الافتراضية حتى لا يتعطل الموقع. */
export const getSettings = cache(async (): Promise<Settings> => {
  try {
    const { data, error } = await createPublicClient().from("platform_settings").select("key,value").in("key", [...PUBLIC_KEYS]);
    if (error || !data) return DEFAULT_SETTINGS;
    return mergeSettings(data);
  } catch {
    return DEFAULT_SETTINGS;
  }
});
