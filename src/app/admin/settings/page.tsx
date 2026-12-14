import DashShell from "@/components/dash-shell";
import ActionForm from "@/components/action-form";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveSettingsAction } from "@/app/actions/settings";
import { mergeSettings } from "@/lib/validations/settings";
import { ADMIN_NAV } from "../nav";

export const metadata = { title: "إعدادات المنصة" };
export const dynamic = "force-dynamic";
const input = "w-full rounded-lg border border-border bg-transparent p-2";

export default async function SettingsPage() {
  const me = await requireRole(["super_admin"]);
  const db = await createClient();
  const { data } = await db.from("platform_settings").select("key,value"); // المدير العام يقرأ الكل بما فيه الإشعارات
  const s = mergeSettings(data ?? []);
  const F = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="block text-sm"><span className="mb-1 block font-bold">{label}</span>{children}</label>;
  const Check = ({ name, label, on }: { name: string; label: string; on: boolean }) => <label className="flex items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={on} />{label}</label>;

  return (
    <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}>
      <ActionForm action={saveSettingsAction} submit="حفظ الإعدادات" className="max-w-3xl space-y-6">
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">الهوية</h2>
          <F label="اسم المنصة"><input name="site_name" defaultValue={s.site_name} className={input} required /></F>
          <F label="الشعار النصي"><input name="site_tagline" defaultValue={s.site_tagline} className={input} /></F>
          <F label="وصف المنصة"><textarea name="description" defaultValue={s.description} rows={2} className={input} /></F>
          <F label="رابط الشعار (صورة https)"><input name="logo_url" defaultValue={s.logo_url ?? ""} className={input} dir="ltr" /></F>
          <div className="grid gap-3 md:grid-cols-3">
            <F label="اللون الأساسي (كحلي)"><input name="colors_navy" type="color" defaultValue={s.colors.navy} className="h-10 w-full" /></F>
            <F label="اللون الثانوي (أزرق)"><input name="colors_brand" type="color" defaultValue={s.colors.brand} className="h-10 w-full" /></F>
            <F label="اللون الذهبي"><input name="colors_gold" type="color" defaultValue={s.colors.gold} className="h-10 w-full" /></F>
          </div>
        </section>
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">التواصل والمواقع الاجتماعية</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <F label="البريد"><input name="contact_email" defaultValue={s.contact.email ?? ""} className={input} dir="ltr" /></F>
            <F label="الهاتف"><input name="contact_phone" defaultValue={s.contact.phone ?? ""} className={input} dir="ltr" /></F>
            <F label="واتساب (بالرمز الدولي)"><input name="contact_whatsapp" defaultValue={s.contact.whatsapp ?? ""} className={input} dir="ltr" placeholder="2010xxxxxxxx" /></F>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {(["facebook", "youtube", "instagram", "tiktok", "telegram"] as const).map((k) => <F key={k} label={k}><input name={`social_${k}`} defaultValue={s.social[k] ?? ""} className={input} dir="ltr" placeholder="https://" /></F>)}
          </div>
        </section>
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">التسجيل وظهور الكورسات</h2>
          <Check name="registration_open" label="فتح التسجيل للطلاب الجدد" on={s.registration.open} />
          <Check name="registration_email_required" label="اشتراط البريد الإلكتروني عند التسجيل" on={s.registration.email_required} />
          <F label="عدد الكورسات المعروضة في الصفحة الرئيسية (3 إلى 12)"><input name="courses_landing_limit" type="number" min={3} max={12} defaultValue={s.courses.landing_limit} className={input + " max-w-[8rem]"} /></F>
        </section>
        <section className="space-y-2 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">الإشعارات التلقائية</h2>
          <Check name="notif_lesson" label="محاضرة جديدة" on={s.notifications.lesson} />
          <Check name="notif_exam" label="نشر امتحان جديد" on={s.notifications.exam} />
          <Check name="notif_result" label="نشر النتيجة" on={s.notifications.result} />
          <Check name="notif_expiry" label="قرب انتهاء الاشتراك" on={s.notifications.expiry} />
          <Check name="notif_exam_soon" label="قرب موعد الامتحان" on={s.notifications.exam_soon} />
        </section>
      </ActionForm>
    </DashShell>
  );
}
