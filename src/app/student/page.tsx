import DashShell from "@/components/dash-shell";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_NAV } from "./nav";

export const metadata = { title: "لوحة الطالب" };

export default async function StudentHome() {
  const me = await requireRole(["student"]);
  const supabase = await createClient(); // RLS: لا يرى الطالب إلا بياناته
  const [enr, results, notes] = await Promise.all([
    supabase.from("enrollments").select("id, expires_at, courses(id,title)").eq("student_id", me.id).eq("is_active", true),
    supabase.from("exam_results").select("score,total,passed,created_at").order("created_at", { ascending: false }).limit(5),
    supabase.from("notifications").select("id,title,is_read").order("created_at", { ascending: false }).limit(5),
  ]);

  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      <section className="grid gap-5 md:grid-cols-3">
        <Card title="كورساتي"><List empty="لا توجد كورسات مسجّل بها" rows={(enr.data ?? []).map((e: any) => e.courses?.title)} /></Card>
        <Card title="آخر النتائج"><List empty="لا نتائج بعد" rows={(results.data ?? []).map((r) => `${r.score} / ${r.total} ${r.passed ? "✓" : ""}`)} /></Card>
        <Card title="الإشعارات"><List empty="لا إشعارات" rows={(notes.data ?? []).map((n) => n.title)} /></Card>
      </section>
    </DashShell>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-2xl border border-border bg-surface p-5"><h2 className="mb-3 font-extrabold">{title}</h2>{children}</div>;
}
function List({ rows, empty }: { rows: (string | undefined)[]; empty: string }) {
  return rows.length === 0 ? <p className="text-sm text-muted">{empty}</p> : <ul className="space-y-1 text-sm">{rows.map((r, i) => <li key={i}>{r}</li>)}</ul>;
}
