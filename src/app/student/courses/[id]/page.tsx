import Link from "next/link";
import { notFound } from "next/navigation";
import DashShell from "@/components/dash-shell";
import VideoPlayer from "@/components/video-player";
import DownloadButton from "@/components/download-button";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { embedUrl, type Provider } from "@/lib/video";
import ActionForm from "@/components/action-form";
import { enrollFree } from "@/app/actions/content";
import { getSettings } from "@/lib/settings";
import { STUDENT_NAV } from "../../nav";

export const metadata = { title: "الكورس" };

export default async function CoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lesson?: string }> }) {
  const me = await requireRole(["student"]);
  const { id } = await params;
  const { lesson: lessonParam } = await searchParams;
  const db = await createClient();

  const { data: course } = await db.from("courses").select("id,title,description,cover_url,price,is_free").eq("id", id).is("deleted_at", null).maybeSingle();
  if (!course) notFound();
  const { data: enr } = await db.from("enrollments").select("expires_at,is_active").eq("student_id", me.id).eq("course_id", id).maybeSingle();
  const enrolled = !!enr?.is_active && (!enr.expires_at || new Date(enr.expires_at) > new Date());
  const expired = !!enr && !enrolled;
  const wa = (await getSettings()).contact.whatsapp?.replace(/\D/g, "");
  const { data: lessons } = await db.from("lessons").select("id,title,description,is_free_preview").eq("course_id", id).is("deleted_at", null).order("sort_order");
  const L = lessons ?? [];
  const current = L.find((l) => l.id === lessonParam) ?? L[0];
  const idx = current ? L.indexOf(current) : -1;
  const next = idx >= 0 && idx < L.length - 1 ? `/student/courses/${id}?lesson=${L[idx + 1].id}` : null;

  // RLS: الصف يظهر فقط إذا كان الطالب مشتركًا أو الدرس معاينة مجانية
  const [media, progress, atts, allProgress] = current
    ? await Promise.all([
        db.from("lesson_media").select("video_provider,video_ref").eq("lesson_id", current.id).maybeSingle(),
        db.from("lesson_progress").select("last_position_seconds,completed").eq("student_id", me.id).eq("lesson_id", current.id).maybeSingle(),
        db.from("lesson_attachments").select("id,title").eq("lesson_id", current.id),
        db.from("lesson_progress").select("lesson_id").eq("student_id", me.id).eq("completed", true),
      ])
    : [null, null, null, null];
  const done = new Set((allProgress?.data ?? []).map((p) => p.lesson_id));
  const video = media?.data?.video_provider ? { provider: media.data.video_provider as Provider, ref: media.data.video_ref as string } : null;

  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      <div className="mb-6 overflow-hidden rounded-2xl border border-border bg-surface md:flex">
        {course.cover_url /* eslint-disable-next-line @next/next/no-img-element */ && <img src={course.cover_url} alt={course.title} className="aspect-video w-full object-cover md:w-72" />}
        <div className="flex-1 p-5">
          <h2 className="text-2xl font-extrabold leading-snug">{course.title}</h2>
          {course.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">{course.description}</p>}
          <div className="mt-4">
            {enrolled ? <p className="font-bold text-green-700">أنت مشترك في هذا الكورس ✓</p>
              : course.is_free ? (
                <ActionForm action={enrollFree} submit="سجّل في الكورس مجانًا"><input type="hidden" name="courseId" value={course.id} /></ActionForm>
              ) : (
                <div className="space-y-2">
                  <p className="font-bold">{expired ? "انتهى اشتراكك أو أُوقف. تواصل مع الإدارة للتجديد." : `سعر الكورس ${course.price} ج.م. تواصل مع الإدارة لتفعيله بعد الدفع.`}</p>
                  {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="inline-block rounded-lg bg-brand px-6 py-2.5 font-bold text-white">تواصل لتفعيل الكورس</a>}
                  <p className="text-sm text-muted">يمكنك مشاهدة الدروس المجانية المعلّمة بكلمة «مجاني».</p>
                </div>
              )}
          </div>
        </div>
      </div>
      {!current ? <p className="text-muted">لم تُضف دروس لهذا الكورس بعد.</p> : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <section className="space-y-4">
            <h3 className="font-bold">{current.title}</h3>
            {video ? (
              <VideoPlayer key={current.id} lessonId={current.id} provider={video.provider} embed={embedUrl(video)} src={video.provider === "url" ? video.ref : null}
                startAt={progress?.data?.last_position_seconds ?? 0} alreadyCompleted={!!progress?.data?.completed} nextHref={next} />
            ) : (
              <div className="rounded-2xl border border-border bg-surface p-6">
                <p className="font-bold">🔒 هذا الدرس مقفل</p>
                <p className="text-sm text-muted">فعّل اشتراكك في الكورس لمشاهدته، أو جرّب الدروس المعلّمة «مجاني».</p>
              </div>
            )}
            {current.description && <p className="text-sm">{current.description}</p>}
            {(atts?.data ?? []).length > 0 && (
              <div><h4 className="mb-1 font-bold">الملفات</h4><ul className="space-y-1">{atts!.data!.map((a) => <li key={a.id}><DownloadButton id={a.id} title={a.title} /></li>)}</ul></div>
            )}
          </section>
          <aside className="rounded-2xl border border-border bg-surface p-4">
            <h3 className="mb-2 font-extrabold">الدروس</h3>
            <ol className="space-y-1">
              {L.map((l, i) => (
                <li key={l.id}>
                  <Link href={`/student/courses/${id}?lesson=${l.id}`} className={`flex justify-between rounded-lg px-3 py-2 text-sm ${l.id === current.id ? "bg-brand text-white" : "hover:bg-border"}`}>
                    <span>{i + 1}. {l.title}</span><span>{done.has(l.id) ? "✓" : l.is_free_preview ? "مجاني" : !enrolled && !course.is_free ? "🔒" : ""}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      )}
    </DashShell>
  );
}
