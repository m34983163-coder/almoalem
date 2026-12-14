"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { examSchema, randomSchema, cairoLocalToISO } from "@/lib/validations/exam";
import { parseQuestionForm, importSchema, type QuestionData } from "@/lib/validations/question";
import type { FormState } from "@/components/action-form";

const STAFF = ["teacher", "admin", "super_admin"] as const;
const uuid = z.string().uuid();
type DB = Awaited<ReturnType<typeof createClient>>;

const refresh = () => { revalidatePath("/teacher/exams", "layout"); revalidatePath("/admin/exams", "layout"); revalidatePath("/student/exams", "layout"); };

export async function saveExam(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const parsed = examSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const e = parsed.data;
  const db = await createClient();

  if (e.isPublished) {
    // لا نشر لامتحان بلا أسئلة أو درجة نجاحه أكبر من مجموع درجاته
    if (!e.id) return { error: "أنشئ الامتحان أولًا وأضف أسئلته ثم انشره" };
    const { data: ex } = await db.from("exams").select("total_marks").eq("id", e.id).maybeSingle();
    const { count } = await db.from("questions").select("*", { count: "exact", head: true }).eq("exam_id", e.id).is("deleted_at", null);
    if (!count) return { error: "أضف سؤالًا واحدًا على الأقل قبل النشر" };
    if (e.passMarks > Number(ex?.total_marks ?? 0)) return { error: `درجة النجاح (${e.passMarks}) أكبر من مجموع الدرجات (${ex?.total_marks})` };
  }

  const row = {
    title: e.title, duration_minutes: e.durationMinutes, pass_marks: e.passMarks, max_attempts: e.maxAttempts,
    starts_at: e.startsAt ? cairoLocalToISO(e.startsAt) : null, ends_at: e.endsAt ? cairoLocalToISO(e.endsAt) : null,
    show_result: e.showResult, show_answers: e.showAnswers, is_published: e.isPublished,
  };
  if (e.id) {
    const { data, error } = await db.from("exams").update(row).eq("id", e.id).select("id");
    if (error) return { error: error.message };
    if (!data?.length) return { error: "غير مسموح بتعديل هذا الامتحان" };
  } else {
    const { error } = await db.from("exams").insert({ ...row, course_id: e.courseId });
    if (error) return { error: "تعذّر الإنشاء (هل الكورس لك؟): " + error.message };
  }
  refresh();
  return { ok: e.id ? "تم حفظ الامتحان" : "تم إنشاء الامتحان. أضف أسئلته ثم انشره." };
}

export async function deleteExam(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { count } = await db.from("exam_attempts").select("*", { count: "exact", head: true }).eq("exam_id", id.data);
  if (count) return { error: "بدأ طلاب حل هذا الامتحان. أوقف نشره بدلًا من حذفه للحفاظ على النتائج." };
  const { data, error } = await db.from("exams").update({ deleted_at: new Date().toISOString(), is_published: false }).eq("id", id.data).select("id");
  if (error || !data?.length) return { error: "غير مسموح" };
  refresh();
  return { ok: "تم حذف الامتحان" };
}

/** يضيف سؤالًا (مع خياراته ومفتاحه). لو examId فارغ يذهب إلى بنك الأسئلة. */
async function insertQuestion(db: DB, ownerId: string, q: QuestionData, examId: string | null, subjectId: string | null, sort: number) {
  const { data: row, error } = await db.from("questions").insert({
    owner_id: ownerId, exam_id: examId, subject_id: subjectId, type: q.type, body: q.body, image_url: q.imageUrl ?? null,
    difficulty: q.difficulty, marks: q.marks, sort_order: sort,
  }).select("id").single();
  if (error) return error.message;
  const qid = row.id as string;
  const fail = async (msg: string) => { await db.from("questions").delete().eq("id", qid); return msg; };

  let correctOption: string | null = null;
  if (q.type === "mcq") {
    const { data: opts, error: oe } = await db.from("question_options").insert(q.options!.map((text, i) => ({ question_id: qid, text, sort_order: i + 1 }))).select("id,sort_order");
    if (oe) return fail(oe.message);
    correctOption = opts!.find((o) => o.sort_order === q.correctIndex! + 1)?.id ?? null;
  }
  const { error: ke } = await db.from("question_keys").insert({
    question_id: qid, correct_option_id: correctOption, correct_bool: q.type === "true_false" ? q.correctBool : null,
    correct_text: q.type === "short_answer" ? q.correctText : null, explanation: q.explanation ?? null,
  });
  return ke ? fail(ke.message) : null;
}

export async function addQuestion(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole([...STAFF]);
  const q = parseQuestionForm(Object.fromEntries(fd));
  if (!q.success) return { error: q.error.issues[0]?.message ?? "بيانات السؤال غير صحيحة" };
  const examId = uuid.safeParse(fd.get("examId"));
  const subjectId = uuid.safeParse(fd.get("subjectId"));
  const db = await createClient();
  let sort = 0;
  if (examId.success) {
    const { count } = await db.from("questions").select("*", { count: "exact", head: true }).eq("exam_id", examId.data).is("deleted_at", null);
    sort = (count ?? 0) + 1;
  }
  const err = await insertQuestion(db, me.id, q.data, examId.success ? examId.data : null, subjectId.success ? subjectId.data : null, sort);
  if (err) return { error: "تعذّر الحفظ: " + err };
  refresh();
  return { ok: examId.success ? "تمت إضافة السؤال للامتحان" : "تمت إضافة السؤال إلى البنك" };
}

export async function deleteQuestion(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { data, error } = await db.from("questions").update({ deleted_at: new Date().toISOString() }).eq("id", id.data).select("id");
  if (error) return { error: error.message }; // المشغّل يمنع الحذف بعد بدء الطلاب
  if (!data?.length) return { error: "غير مسموح" };
  refresh();
  return { ok: "تم حذف السؤال" };
}

export async function randomFromBank(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const p = randomSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const db = await createClient();
  const { data, error } = await db.rpc("add_random_bank_questions", { p_exam: p.data.examId, p_subject: p.data.subjectId ?? null, p_easy: p.data.easy, p_medium: p.data.medium, p_hard: p.data.hard });
  if (error) return { error: error.message };
  refresh();
  return { ok: `تمت إضافة ${data} سؤال من البنك` };
}

export async function importQuestions(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole([...STAFF]);
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "اختر ملف JSON" };
  if (file.size > 2_000_000) return { error: "الملف كبير جدًا (الحد 2 ميجابايت)" };
  let json: unknown;
  try { json = JSON.parse(await file.text()); } catch { return { error: "الملف ليس JSON صالحًا" }; }
  const parsed = importSchema.safeParse(json);
  if (!parsed.success) { const i = parsed.error.issues[0]; return { error: `خطأ في السؤال رقم ${Number(i.path[0]) + 1}: ${i.message}` }; }
  const subjectId = uuid.safeParse(fd.get("subjectId"));
  const db = await createClient();
  for (const [i, q] of parsed.data.entries()) {
    const err = await insertQuestion(db, me.id, q, null, subjectId.success ? subjectId.data : null, 0);
    if (err) return { error: `توقف الاستيراد عند السؤال ${i + 1}: ${err}. تم استيراد ${i} سؤال قبله.` };
  }
  refresh();
  return { ok: `تم استيراد ${parsed.data.length} سؤال إلى البنك` };
}

export async function gradeEssay(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const id = uuid.safeParse(fd.get("answerId")), marks = z.coerce.number().min(0).safeParse(fd.get("marks"));
  if (!id.success || !marks.success) return { error: "أدخل درجة صحيحة" };
  const db = await createClient();
  const { error } = await db.rpc("grade_answer", { p_answer: id.data, p_marks: marks.data }); // الدالة تتحقق من الصلاحية والنطاق
  if (error) return { error: error.message };
  refresh();
  return { ok: "تم حفظ الدرجة" };
}
