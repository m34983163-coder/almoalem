import DashShell from "@/components/dash-shell";
import ActionForm from "@/components/action-form";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addStage, addGrade, addSubject, linkSubject, removeItem } from "@/app/actions/structure";
import { ADMIN_NAV } from "../nav";

export const metadata = { title: "المراحل والصفوف والمواد" };
const input = "w-full rounded-lg border border-border bg-transparent p-2";

function Remove({ kind, id }: { kind: string; id: string }) {
  return (
    <ActionForm action={removeItem} submit="حذف" danger className="inline">
      <input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} />
    </ActionForm>
  );
}

export default async function Structure() {
  const me = await requireRole(["admin", "super_admin"]);
  const db = await createClient();
  const [stages, grades, subjects, links] = await Promise.all([
    db.from("academic_stages").select("id,name").is("deleted_at", null).order("sort_order"),
    db.from("grades").select("id,name,stage_id").is("deleted_at", null).order("sort_order"),
    db.from("subjects").select("id,name").is("deleted_at", null).order("name"),
    db.from("grade_subjects").select("grade_id,subject_id"),
  ]);
  const S = stages.data ?? [], G = grades.data ?? [], SUB = subjects.data ?? [], L = links.data ?? [];

  return (
    <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">المراحل الدراسية</h2>
          <ul className="space-y-2">{S.map((s) => <li key={s.id} className="flex items-center justify-between gap-2">{s.name}<Remove kind="stage" id={s.id} /></li>)}</ul>
          <ActionForm action={addStage} submit="إضافة مرحلة"><input name="name" placeholder="اسم المرحلة" className={input} required /></ActionForm>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">الصفوف الدراسية</h2>
          <ul className="space-y-2">
            {G.map((g) => <li key={g.id} className="flex items-center justify-between gap-2"><span>{g.name} <small className="text-muted">({S.find((s) => s.id === g.stage_id)?.name})</small></span><Remove kind="grade" id={g.id} /></li>)}
          </ul>
          <ActionForm action={addGrade} submit="إضافة صف">
            <select name="stageId" className={input} defaultValue="" required><option value="" disabled>اختر المرحلة</option>{S.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <input name="name" placeholder="اسم الصف" className={input} required />
          </ActionForm>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">المواد الدراسية</h2>
          <ul className="space-y-2">{SUB.map((s) => <li key={s.id} className="flex items-center justify-between gap-2">{s.name}<Remove kind="subject" id={s.id} /></li>)}</ul>
          <ActionForm action={addSubject} submit="إضافة مادة"><input name="name" placeholder="اسم المادة" className={input} required /></ActionForm>
          <hr className="border-border" />
          <h3 className="font-bold">ربط مادة بصف</h3>
          <ActionForm action={linkSubject} submit="ربط">
            <select name="gradeId" className={input} defaultValue="" required><option value="" disabled>الصف</option>{G.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
            <select name="subjectId" className={input} defaultValue="" required><option value="" disabled>المادة</option>{SUB.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </ActionForm>
          <p className="text-xs text-muted">عدد الروابط الحالية: {L.length}</p>
        </section>
      </div>
    </DashShell>
  );
}
