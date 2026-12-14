import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_NAV } from "../nav";

export const metadata = { title: "التقارير والمدفوعات" };
export const dynamic = "force-dynamic";

type Report = {
  totals: Record<string, number>;
  registrations: { day: string; count: number }[];
  revenue_by_month: { month: string; amount: number }[];
  top_courses: { title: string; students: number }[];
  exams: { title: string; attempts: number; avg_pct: number | null; pass_rate: number | null }[];
  grades: { name: string; students: number }[];
};
const STATUS: Record<string, string> = { pending: "معلّق", succeeded: "ناجح", failed: "فاشل", refunded: "مسترد" };
const money = (n: number) => `${Number(n).toLocaleString("ar-EG")} ج.م`;

function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-1">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center gap-2 text-sm">
          <span className="w-28 shrink-0 truncate">{r.label}</span>
          <span className="h-3 rounded bg-brand" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 4 : 0 }} />
          <span className="text-muted">{r.value.toLocaleString("ar-EG")}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function Reports() {
  const me = await requireRole(["admin", "super_admin"]);
  const db = await createClient();
  const [rep, pays] = await Promise.all([
    db.rpc("admin_report"),
    db.from("payments").select("id,created_at,amount,provider,status,student:profiles!payments_student_id_fkey(full_name,phone),verifier:profiles!payments_verified_by_fkey(full_name),courses(title)").order("created_at", { ascending: false }).limit(50),
  ]);
  const r = rep.data as Report | null;
  const Card = ({ t, v }: { t: string; v: string | number }) => <div className="rounded-2xl border border-border bg-surface p-5"><p className="text-sm text-muted">{t}</p><p className="text-2xl font-extrabold">{v}</p></div>;

  return (
    <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}>
      {!r ? <p role="alert" className="text-red-600">تعذّر تحميل التقرير: {rep.error?.message}. تأكد من تشغيل الترحيل 0007.</p> : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Card t="الإيرادات المسجلة" v={money(r.totals.revenue_total)} /><Card t="إيرادات آخر 30 يومًا" v={money(r.totals.revenue_30d)} />
            <Card t="تسجيلات جديدة (30 يومًا)" v={r.totals.new_students_30d} /><Card t="اشتراكات نشطة" v={r.totals.active_enrollments} />
            <Card t="الطلاب" v={r.totals.students} /><Card t="المدرسون" v={r.totals.teachers} /><Card t="الكورسات" v={r.totals.courses} /><Card t="الامتحانات" v={r.totals.exams} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-border bg-surface p-5"><h2 className="mb-3 font-extrabold">التسجيلات اليومية (30 يومًا)</h2>{r.registrations.length ? <Bars rows={r.registrations.map((x) => ({ label: x.day, value: x.count }))} /> : <p className="text-sm text-muted">لا تسجيلات.</p>}</section>
            <section className="rounded-2xl border border-border bg-surface p-5"><h2 className="mb-3 font-extrabold">الإيرادات الشهرية</h2>{r.revenue_by_month.length ? <Bars rows={r.revenue_by_month.map((x) => ({ label: x.month, value: Number(x.amount) }))} /> : <p className="text-sm text-muted">لا إيرادات مسجلة.</p>}</section>
            <section className="rounded-2xl border border-border bg-surface p-5"><h2 className="mb-3 font-extrabold">أكثر الكورسات اشتراكًا</h2>{r.top_courses.length ? <Bars rows={r.top_courses.map((x) => ({ label: x.title, value: x.students }))} /> : <p className="text-sm text-muted">لا بيانات.</p>}</section>
            <section className="rounded-2xl border border-border bg-surface p-5"><h2 className="mb-3 font-extrabold">الطلاب لكل صف</h2>{r.grades.length ? <Bars rows={r.grades.map((x) => ({ label: x.name, value: x.students }))} /> : <p className="text-sm text-muted">لا بيانات.</p>}</section>
          </div>
          <section>
            <h2 className="mb-2 font-extrabold">أداء الامتحانات</h2>
            <div className="overflow-x-auto rounded-2xl border border-border bg-surface"><table className="w-full text-sm"><thead><tr className="text-start text-muted"><th className="p-3 text-start">الامتحان</th><th className="p-3 text-start">المحاولات</th><th className="p-3 text-start">متوسط الدرجات</th><th className="p-3 text-start">نسبة النجاح</th></tr></thead>
              <tbody>{r.exams.map((e) => <tr key={e.title} className="border-t border-border"><td className="p-3">{e.title}</td><td className="p-3">{e.attempts}</td><td className="p-3">{e.avg_pct ?? "—"}{e.avg_pct !== null && "%"}</td><td className="p-3">{e.pass_rate ?? "—"}{e.pass_rate !== null && "%"}</td></tr>)}</tbody></table></div>
          </section>
        </div>
      )}
      <section className="mt-8">
        <div className="mb-2 flex items-center justify-between"><h2 className="font-extrabold">سجل المدفوعات (آخر 50)</h2><a href="/api/payments/export" className="rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white">تصدير CSV</a></div>
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface"><table className="w-full text-sm"><thead><tr className="text-muted"><th className="p-3 text-start">التاريخ</th><th className="p-3 text-start">الطالب</th><th className="p-3 text-start">الكورس</th><th className="p-3 text-start">المبلغ</th><th className="p-3 text-start">الطريقة</th><th className="p-3 text-start">الحالة</th><th className="p-3 text-start">المستلم</th></tr></thead>
          <tbody>
            {(pays.data ?? []).map((p: any) => <tr key={p.id} className="border-t border-border"><td className="p-3">{new Date(p.created_at).toLocaleDateString("ar-EG", { timeZone: "Africa/Cairo" })}</td><td className="p-3">{p.student?.full_name} <span className="text-muted">{p.student?.phone}</span></td><td className="p-3">{p.courses?.title}</td><td className="p-3">{money(p.amount)}</td><td className="p-3">{p.provider === "manual" ? "يدوي" : p.provider ?? "—"}</td><td className="p-3">{STATUS[p.status]}</td><td className="p-3">{p.verifier?.full_name ?? "—"}</td></tr>)}
            {(pays.data ?? []).length === 0 && <tr><td colSpan={7} className="p-4 text-center text-muted">لا مدفوعات مسجلة بعد.</td></tr>}
          </tbody></table></div>
      </section>
    </DashShell>
  );
}
