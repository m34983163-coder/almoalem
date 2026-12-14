import { z } from "zod";

const empty = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : v);
const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "اللون يجب أن يكون بصيغة #RRGGBB");
const httpsUrl = z.string().trim().url("رابط غير صحيح").max(300).refine((u) => u.startsWith("https://"), "الرابط يجب أن يبدأ بـ https");
const optUrl = z.preprocess(empty, httpsUrl.optional());
const optText = (max: number) => z.preprocess(empty, z.string().trim().max(max).optional());

export const settingsSchema = z.object({
  site_name: z.string().trim().min(2, "اسم المنصة مطلوب").max(60),
  site_tagline: z.string().trim().max(120).default(""),
  description: z.string().trim().max(300).default(""),
  logo_url: optUrl,
  colors: z.object({ navy: hex, brand: hex, gold: hex }),
  contact: z.object({ email: z.preprocess(empty, z.string().trim().email("بريد التواصل غير صحيح").optional()), phone: optText(30), whatsapp: optText(30) }),
  social: z.object({ facebook: optUrl, youtube: optUrl, instagram: optUrl, tiktok: optUrl, telegram: optUrl }),
  registration: z.object({ open: bool, email_required: bool }),
  notifications: z.object({ lesson: bool, exam: bool, result: bool, expiry: bool, exam_soon: bool }),
  courses: z.object({ landing_limit: z.coerce.number().int().min(3, "الحد الأدنى 3").max(12, "الحد الأقصى 12") }),
});
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  site_name: "المُعَلِّم",
  site_tagline: "تعلّم بذكاء، وتقدّم بثقة.",
  description: "منصة تعليمية متكاملة: محاضرات منظمة وامتحانات تفاعلية ومتابعة مستمرة لمستواك الدراسي.",
  logo_url: undefined,
  colors: { navy: "#101D35", brand: "#2563EB", gold: "#F2B84B" },
  contact: { email: undefined, phone: undefined, whatsapp: undefined },
  social: { facebook: undefined, youtube: undefined, instagram: undefined, tiktok: undefined, telegram: undefined },
  registration: { open: true, email_required: false },
  notifications: { lesson: true, exam: true, result: true, expiry: true, exam_soon: true },
  courses: { landing_limit: 6 },
};

/** المفاتيح العامة يقرؤها الزوار (الصفحة الرئيسية)، أما notifications فتقرؤها قاعدة البيانات فقط. */
export const PUBLIC_KEYS = ["site_name", "site_tagline", "description", "logo_url", "colors", "contact", "social", "registration", "courses"] as const;

/** يحوّل حقول النموذج المسطّحة (colors_navy ...) إلى كائن متداخل ثم يتحقق منه. */
export function parseSettingsForm(raw: Record<string, unknown>) {
  const g = (k: string) => raw[k];
  return settingsSchema.safeParse({
    site_name: g("site_name"), site_tagline: g("site_tagline") ?? "", description: g("description") ?? "", logo_url: g("logo_url"),
    colors: { navy: g("colors_navy"), brand: g("colors_brand"), gold: g("colors_gold") },
    contact: { email: g("contact_email"), phone: g("contact_phone"), whatsapp: g("contact_whatsapp") },
    social: { facebook: g("social_facebook"), youtube: g("social_youtube"), instagram: g("social_instagram"), tiktok: g("social_tiktok"), telegram: g("social_telegram") },
    registration: { open: g("registration_open"), email_required: g("registration_email_required") },
    notifications: { lesson: g("notif_lesson"), exam: g("notif_exam"), result: g("notif_result"), expiry: g("notif_expiry"), exam_soon: g("notif_exam_soon") },
    courses: { landing_limit: g("courses_landing_limit") },
  });
}

/** دمج القيم المخزنة مع الافتراضية بأمان (قيمة تالفة في القاعدة لا تكسر الموقع). */
export function mergeSettings(rows: { key: string; value: unknown }[]): Settings {
  const s: Settings = structuredClone(DEFAULT_SETTINGS);
  for (const { key, value } of rows) {
    try {
      switch (key) {
        case "site_name": if (typeof value === "string" && value.trim()) s.site_name = value; break;
        case "site_tagline": if (typeof value === "string") s.site_tagline = value; break;
        case "description": if (typeof value === "string") s.description = value; break;
        case "logo_url": if (typeof value === "string" && httpsUrl.safeParse(value).success) s.logo_url = value; break;
        case "colors": { const c = z.object({ navy: hex, brand: hex, gold: hex }).safeParse(value); if (c.success) s.colors = c.data; break; }
        case "contact": if (value && typeof value === "object") { const v = value as Record<string, unknown>; s.contact = { email: str(v.email), phone: str(v.phone), whatsapp: str(v.whatsapp) }; } break;
        case "social": if (value && typeof value === "object") { const v = value as Record<string, unknown>; for (const k of ["facebook", "youtube", "instagram", "tiktok", "telegram"] as const) { const u = httpsUrl.safeParse(v[k]); s.social[k] = u.success ? u.data : undefined; } } break;
        case "registration": if (value && typeof value === "object") { const v = value as Record<string, unknown>; s.registration = { open: v.open !== false, email_required: v.email_required === true }; } break;
        case "courses": { const n = Number((value as { landing_limit?: unknown })?.landing_limit); if (Number.isInteger(n) && n >= 3 && n <= 12) s.courses.landing_limit = n; break; }
        case "notifications": if (value && typeof value === "object") { const v = value as Record<string, unknown>; for (const k of ["lesson", "exam", "result", "expiry", "exam_soon"] as const) s.notifications[k] = v[k] !== false; } break;
      }
    } catch { /* تجاهل القيمة التالفة */ }
  }
  return s;
}
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 300) : undefined);
