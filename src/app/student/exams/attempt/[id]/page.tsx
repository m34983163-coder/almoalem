import { redirect } from "next/navigation";
import DashShell from "@/components/dash-shell";
import AttemptRunner, { type RQuestion, type RAnswer } from "@/components/attempt-runner";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STUDENT_NAV } from "../../../nav";

export const metadata = { title: "حل الامتحان" };
export const dynamic = "force-dynamic";

export default async function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole(["student"]);
  const { id } = await params;
  const db = await createClient();

  const { data: attempt } = await db.from("exam_attempts").select("id,exam_id,status,deadline_at,exams(title)").eq("id", id).eq("student_id", me.id).maybeSingle();
  if (!attempt) redirect("/student/exams");
  if (attempt.status !== "in_progress" || new Date(attempt.deadline_at) <= new Date()) {
    await db.rpc("finalize_expired_attempts"); // تسليم تلقائي لما انتهى وقته
    redirect("/student/results");
  }

  const { data: qs } = await db.from("questions").select("id,type,body,image_url,marks,sort_order").eq("exam_id", attempt.exam_id).is("deleted_at", null).order("sort_order");
  const ids = (qs ?? []).map((q) => q.id);
  const [opts, ans] = await Promise.all([
    ids.length ? db.from("question_options").select("id,question_id,text,sort_order").in("question_id", ids).order("sort_order") : Promise.resolve({ data: [] as any[] }),
    db.from("student_answers").select("question_id,option_id,bool_answer,text_answer").eq("attempt_id", id),
  ]);
  const questions: RQuestion[] = (qs ?? []).map((q) => ({
    id: q.id, type: q.type, body: q.body, image_url: q.image_url, marks: Number(q.marks),
    options: (opts.data ?? []).filter((o) => o.question_id === q.id).map((o) => ({ id: o.id, text: o.text })),
  }));
  const initial: Record<string, RAnswer> = {};
  for (const a of ans.data ?? []) initial[a.question_id] = { optionId: a.option_id ?? undefined, boolAnswer: a.bool_answer ?? undefined, textAnswer: a.text_answer ?? undefined };

  return (
    <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}>
      <AttemptRunner attemptId={id} questions={questions} initial={initial} deadlineAt={attempt.deadline_at} serverNow={new Date().toISOString()} title={(attempt as any).exams?.title ?? "الامتحان"} />
    </DashShell>
  );
}
