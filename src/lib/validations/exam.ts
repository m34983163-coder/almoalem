import { z } from "zod";

const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const empty = (v: unknown) => (v === "" || v === null ? undefined : v);

/** يحوّل "2026-03-01T10:00" (بتوقيت القاهرة) إلى ISO بالتوقيت العالمي مع مراعاة التوقيت الصيفي. */
export function cairoLocalToISO(local: string): string | null {
  const m = local.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return null;
  const asUTC = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const offsetAt = (t: number) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(t));
    const g = (k: string) => Number(parts.find((p) => p.type === k)!.value);
    return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - t;
  };
  let t = asUTC - offsetAt(asUTC);
  t = asUTC - offsetAt(t);
  return new Date(t).toISOString();
}

const when = z.preprocess(empty, z.string().optional()).refine((v) => !v || cairoLocalToISO(v) !== null, "تاريخ غير صحيح");

export const examSchema = z
  .object({
    id: z.preprocess(empty, z.string().uuid().optional()),
    courseId: z.string().uuid("اختر الكورس"),
    title: z.string().trim().min(3, "اسم الامتحان مطلوب").max(150),
    durationMinutes: z.coerce.number().int().min(1, "المدة بالدقائق مطلوبة").max(600),
    passMarks: z.coerce.number().min(0, "درجة النجاح غير صحيحة").max(10000),
    maxAttempts: z.coerce.number().int().min(1).max(20).default(1),
    startsAt: when,
    endsAt: when,
    showResult: bool,
    showAnswers: bool,
    isPublished: bool,
  })
  .refine((e) => !e.startsAt || !e.endsAt || cairoLocalToISO(e.endsAt)! > cairoLocalToISO(e.startsAt)!, { path: ["endsAt"], message: "نهاية الامتحان يجب أن تكون بعد بدايته" });
export type ExamInput = z.infer<typeof examSchema>;

export const randomSchema = z.object({
  examId: z.string().uuid(),
  subjectId: z.preprocess(empty, z.string().uuid().optional()),
  easy: z.coerce.number().int().min(0).max(200).default(0),
  medium: z.coerce.number().int().min(0).max(200).default(0),
  hard: z.coerce.number().int().min(0).max(200).default(0),
}).refine((r) => r.easy + r.medium + r.hard > 0, { message: "حدد عدد الأسئلة" });

export const answerSchema = z.object({
  attemptId: z.string().uuid(),
  questionId: z.string().uuid(),
  optionId: z.string().uuid().optional(),
  boolAnswer: z.boolean().optional(),
  textAnswer: z.string().max(10000).optional(),
});
