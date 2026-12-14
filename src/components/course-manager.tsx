import Link from "next/link";
import ActionForm from "@/components/action-form";
import CoverUploader from "@/components/cover-uploader";
import { createClient } from "@/lib/supabase/server";
import { saveCourse, deleteCourse } from "@/app/actions/courses";

type Course = {
  id: string; title: string; description: string | null; grade_id: string | null; subject_id: string | null;
  teacher_id: string; cover_url: string | null; is_free: boolean; price: number; access_days: number | null; is_published: boolean;
};
const input = "w-full rounded-lg border border-border bg-transparent p-2";

/** قائمة الكورسات + نموذج الإنشاء والتعديل. المدرس يرى كورساته فقط، والمدير يرى الكل ويختار المدرس. */
export default async function CourseManager({ role, userId }: { role: "teacher" | "admin"; userId: string }) {
  const db = await createClient();
  let q = db.from("courses").select("id,title,description,grade_id,subject_id,teacher_id,cover_url,is_free,price,access_days,is_published").is("deleted_at", null).order("created_at", { ascending: false });
  if (role === "teacher") q = q.eq("teacher_id", userId);
  const [courses, grades] = await Promise.all([
    q,
    db.from("grades").select("id,name").is("deleted_at", null).order("sort_order"),
  ]);
  const G = grades.data ?? [];

  const Form = ({ c }: { c?: Course }) => (
    <ActionForm action={saveCourse} submit={c ? "حفظ التعديلات" : "إنشاء الكورس"}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <CoverUploader current={c?.cover_url} />
      <input name="title" defaultValue={c?.title} placeholder="اسم الكورس" className={input} required />
      <textarea name="description" defaultValue={c?.description ?? ""} placeholder="وصف الكورس" rows={3} className={input} />
      <div>
        <select name="gradeId" defaultValue={c?.grade_id ?? ""} className={input} required><option value="" disabled>الصف</option>{G.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </div>
      <div className="grid gap-2 md:grid-cols-3">
        <input name="price" type="number" min={0} step="0.01" defaultValue={c && !c.is_free ? c.price : ""} placeholder="السعر (ج.م)" className={input} />
        <input name="accessDays" type="number" min={1} defaultValue={c?.access_days ?? ""} placeholder="مدة الاشتراك (أيام)" className={input} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFree" defaultChecked={c?.is_free} /> كورس مجاني</label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublished" defaultChecked={c?.is_published} /> نشر الكورس</label>
    </ActionForm>
  );

  return (
    <div className="space-y-6">
      <section className="max-w-2xl rounded-2xl border border-border bg-surface p-5">
        <h2 className="mb-3 font-extrabold">كورس جديد</h2>
        <Form />
      </section>
      <section className="space-y-3">
        <h2 className="font-extrabold">الكورسات ({courses.data?.length ?? 0})</h2>
        {(courses.data ?? []).length === 0 && <p className="text-sm text-muted">لا توجد كورسات بعد.</p>}
        {((courses.data ?? []) as Course[]).map((c) => (
          <details key={c.id} className="rounded-2xl border border-border bg-surface p-4">
            <summary className="cursor-pointer font-bold">
              {c.title} <span className="text-sm font-normal text-muted">· {c.is_free ? "مجاني" : `${c.price} ج.م`} · {c.is_published ? "منشور" : "مسودة"}</span>
            </summary>
            <div className="mt-4 space-y-4">
              <Link href={`/${role}/courses/${c.id}`} className="inline-block rounded-lg bg-navy px-4 py-2 font-bold text-white">إدارة الدروس والملفات</Link>
              <Form c={c} />
              <ActionForm action={deleteCourse} submit="حذف الكورس" danger className="inline"><input type="hidden" name="id" value={c.id} /></ActionForm>
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
