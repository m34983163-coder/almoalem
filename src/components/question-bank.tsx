import ActionForm from "@/components/action-form";
import QuestionForm from "@/components/question-form";
import { createClient } from "@/lib/supabase/server";
import { deleteQuestion, importQuestions } from "@/app/actions/exams";

const input = "rounded-lg border border-border bg-transparent p-2";
const TYPE: Record<string, string> = { mcq: "اختيار", true_false: "صح/خطأ", short_answer: "قصيرة", essay: "مقالي" };
const PAGE = 20;

type Search = { q?: string; difficulty?: string; subject?: string; page?: string };

export default async function QuestionBank({ search }: { search: Search }) {
  const db = await createClient();
  const page = Math.max(1, Number(search.page) || 1);
  let q = db.from("questions").select("id,type,body,marks,difficulty,subjects(name)", { count: "exact" }).is("exam_id", null).is("deleted_at", null).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (search.q) q = q.ilike("body", `%${search.q.replace(/[%_]/g, "")}%`);
  if (["1", "2", "3"].includes(search.difficulty ?? "")) q = q.eq("difficulty", Number(search.difficulty));
  if (/^[0-9a-f-]{36}$/.test(search.subject ?? "")) q = q.eq("subject_id", search.subject!);
  const [list, subjects] = await Promise.all([q, db.from("subjects").select("id,name").is("deleted_at", null).order("name")]);
  const S = subjects.data ?? [];
  const total = list.count ?? 0;
  const diff = ["", "سهل", "متوسط", "صعب"];
  const qs = (p: number) => new URLSearchParams({ ...Object.fromEntries(Object.entries(search).filter(([, v]) => v)), page: String(p) }).toString();

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-surface p-5"><h2 className="mb-3 font-extrabold">سؤال جديد في البنك</h2><QuestionForm subjects={S} /></section>
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-5">
          <h2 className="font-extrabold">استيراد وتصدير</h2>
          <a href="/api/questions/export" className="inline-block rounded-lg bg-navy px-4 py-2 font-bold text-white">تصدير البنك (JSON)</a>
          <ActionForm action={importQuestions} submit="استيراد">
            <input type="file" name="file" accept="application/json,.json" className={input + " w-full"} />
            <select name="subjectId" defaultValue="" className={input + " w-full"}><option value="">بدون مادة</option>{S.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            <p className="text-xs text-muted">الصيغة المقبولة هي نفس صيغة التصدير. الحد الأقصى 500 سؤال.</p>
          </ActionForm>
        </section>
      </div>

      <form className="flex flex-wrap gap-2" action="">
        <input name="q" defaultValue={search.q} placeholder="بحث في نص السؤال" className={input} />
        <select name="difficulty" defaultValue={search.difficulty ?? ""} className={input}><option value="">كل المستويات</option><option value="1">سهل</option><option value="2">متوسط</option><option value="3">صعب</option></select>
        <select name="subject" defaultValue={search.subject ?? ""} className={input}><option value="">كل المواد</option>{S.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <button className="rounded-lg bg-brand px-4 py-2 font-bold text-white">تصفية</button>
      </form>

      <section className="space-y-2">
        <h2 className="font-extrabold">الأسئلة ({total})</h2>
        {(list.data ?? []).length === 0 && <p className="text-sm text-muted">لا توجد أسئلة مطابقة.</p>}
        {(list.data ?? []).map((x: any) => (
          <div key={x.id} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface p-3">
            <p className="text-sm">{x.body} <span className="text-muted">({TYPE[x.type]} · {diff[x.difficulty]} · {x.marks} درجة{x.subjects?.name ? ` · ${x.subjects.name}` : ""})</span></p>
            <ActionForm action={deleteQuestion} submit="حذف" danger className="shrink-0"><input type="hidden" name="id" value={x.id} /></ActionForm>
          </div>
        ))}
        <div className="flex gap-3 pt-2">
          {page > 1 && <a className="text-brand" href={`?${qs(page - 1)}`}>→ السابق</a>}
          {page * PAGE < total && <a className="text-brand" href={`?${qs(page + 1)}`}>التالي ←</a>}
        </div>
      </section>
    </div>
  );
}
