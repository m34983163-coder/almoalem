import Link from "next/link";
import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_NAV } from "./nav";

export const metadata = { title: "لوحة الإدارة" };
export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const me = await requireRole(["admin", "super_admin"]);
  const db = await createClient();
  const { data, error } = await db.rpc("admin_report"); // يتحقق في قاعدة البيانات أن المستدعي مدير
  const t = (data?.totals ?? {}) as Record<string, number>;
  const stats: [string, string | number][] = [
    ["الطلاب", t.students ?? 0], ["المدرسون", t.teachers ?? 0], ["الكورسات", t.courses ?? 0], ["المحاضرات", t.lessons ?? 0],
    ["الامتحانات", t.exams ?? 0], ["الاشتراكات النشطة", t.active_enrollments ?? 0],
    ["الإيرادات المسجلة", `${Number(t.revenue_total ?? 0).toLocaleString("ar-EG")} ج.م`], ["تسجيلات جديدة (30 يومًا)", t.new_students_30d ?? 0],
  ];
  return (
    <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}>
      {error && <p role="alert" className="mb-4 text-red-600">تعذّر تحميل الإحصاءات: {error.message}. تأكد من تشغيل ملفات الترحيل كلها.</p>}
      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map(([l, v]) => <div key={l} className="rounded-2xl border border-border bg-surface p-5"><p className="text-sm text-muted">{l}</p><p className="text-2xl font-extrabold">{v}</p></div>)}
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/admin/subscriptions" className="rounded-xl bg-brand px-6 py-3 font-bold text-white">فتح كورس لطالب</Link>
        <Link href="/admin/reports" className="rounded-xl border border-border px-6 py-3 font-bold">التقارير والمدفوعات</Link>
      </div>
    </DashShell>
  );
}
