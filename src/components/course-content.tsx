import ActionForm from "@/components/action-form";
import AttachmentUploader from "@/components/attachment-uploader";
import { createClient } from "@/lib/supabase/server";
import { addSection, saveLesson, deleteLesson, moveLesson, deleteAttachment } from "@/app/actions/content";
import { toVideoUrl, type Provider } from "@/lib/video";

const input = "w-full rounded-lg border border-border bg-transparent p-2";

/** إدارة وحدات ودروس وملفات كورس واحد (للمدرس صاحب الكورس أو المدير). */
export default async function CourseContent({ courseId }: { courseId: string }) {
  const db = await createClient();
  const [course, sections, lessons, media, atts] = await Promise.all([
    db.from("courses").select("title").eq("id", courseId).maybeSingle(),
    db.from("course_sections").select("id,title").eq("course_id", courseId).order("sort_order"),
    db.from("lessons").select("id,title,description,section_id,duration_seconds,is_free_preview").eq("course_id", courseId).is("deleted_at", null).order("sort_order"),
    db.from("lesson_media").select("lesson_id,video_provider,video_ref"),
    db.from("lesson_attachments").select("id,lesson_id,title,is_free").eq("course_id", courseId),
  ]);
  if (!course.data) return <p className="text-red-600">الكورس غير موجود أو لا تملك صلاحية إدارته.</p>;
  const S = sections.data ?? [], L = lessons.data ?? [], A = atts.data ?? [];
  const mediaMap = new Map((media.data ?? []).map((m) => [m.lesson_id, m]));

  const LessonForm = ({ l }: { l?: (typeof L)[number] }) => {
    const m = l ? mediaMap.get(l.id) : undefined;
    const url = m?.video_provider ? toVideoUrl({ provider: m.video_provider as Provider, ref: m.video_ref }) : "";
    return (
      <ActionForm action={saveLesson} submit={l ? "حفظ الدرس" : "إضافة الدرس"}>
        <input type="hidden" name="courseId" value={courseId} />
        {l && <input type="hidden" name="id" value={l.id} />}
        <input name="title" defaultValue={l?.title} placeholder="عنوان الدرس" className={input} required />
        <textarea name="description" defaultValue={l?.description ?? ""} placeholder="وصف الدرس" rows={2} className={input} />
        <input name="videoUrl" defaultValue={url} placeholder="رابط الفيديو (YouTube / Vimeo / mp4 مباشر)" className={input} dir="ltr" />
        <div className="grid gap-2 md:grid-cols-2">
          <select name="sectionId" defaultValue={l?.section_id ?? ""} className={input}><option value="">بدون وحدة</option>{S.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select>
          <input name="durationMinutes" type="number" min={0} defaultValue={l?.duration_seconds ? Math.round(l.duration_seconds / 60) : ""} placeholder="المدة بالدقائق" className={input} />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFreePreview" defaultChecked={l?.is_free_preview} /> درس مجاني (معاينة)</label>
      </ActionForm>
    );
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-extrabold">{course.data.title}</h2>

      <section className="max-w-xl rounded-2xl border border-border bg-surface p-5">
        <h3 className="mb-2 font-extrabold">الوحدات ({S.length})</h3>
        <ul className="mb-3 list-disc ps-5 text-sm">{S.map((s) => <li key={s.id}>{s.title}</li>)}</ul>
        <ActionForm action={addSection} submit="إضافة وحدة">
          <input type="hidden" name="courseId" value={courseId} />
          <input name="title" placeholder="عنوان الوحدة" className={input} required />
        </ActionForm>
      </section>

      <section className="max-w-2xl rounded-2xl border border-border bg-surface p-5">
        <h3 className="mb-2 font-extrabold">درس جديد</h3>
        <LessonForm />
      </section>

      <section className="space-y-3">
        <h3 className="font-extrabold">الدروس ({L.length})</h3>
        {L.length === 0 && <p className="text-sm text-muted">لا توجد دروس بعد.</p>}
        {L.map((l, i) => (
          <details key={l.id} className="rounded-2xl border border-border bg-surface p-4">
            <summary className="cursor-pointer font-bold">
              {i + 1}. {l.title} <span className="text-sm font-normal text-muted">{l.is_free_preview ? "· مجاني" : ""} {mediaMap.has(l.id) ? "· فيديو" : "· بلا فيديو"}</span>
            </summary>
            <div className="mt-4 space-y-4">
              <div className="flex gap-2">
                <ActionForm action={moveLesson} submit="↑" className="inline"><input type="hidden" name="id" value={l.id} /><input type="hidden" name="dir" value="up" /></ActionForm>
                <ActionForm action={moveLesson} submit="↓" className="inline"><input type="hidden" name="id" value={l.id} /><input type="hidden" name="dir" value="down" /></ActionForm>
              </div>
              <LessonForm l={l} />
              <div>
                <p className="text-sm font-bold">الملفات</p>
                <ul className="space-y-1 text-sm">
                  {A.filter((a) => a.lesson_id === l.id).map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2">{a.title} {a.is_free ? "(مجاني)" : ""}
                      <ActionForm action={deleteAttachment} submit="حذف" danger className="inline"><input type="hidden" name="id" value={a.id} /></ActionForm>
                    </li>
                  ))}
                </ul>
                <AttachmentUploader courseId={courseId} lessonId={l.id} />
              </div>
              <ActionForm action={deleteLesson} submit="حذف الدرس" danger className="inline"><input type="hidden" name="id" value={l.id} /></ActionForm>
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
