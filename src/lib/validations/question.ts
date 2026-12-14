import { z } from "zod";

export const QUESTION_TYPES = ["mcq", "true_false", "short_answer", "essay"] as const;

/** الشكل المعياري للسؤال (يُستخدم في النموذج والاستيراد والتصدير). correctIndex يبدأ من 0. */
export const questionDataSchema = z
  .object({
    type: z.enum(QUESTION_TYPES),
    body: z.string().trim().min(3, "نص السؤال مطلوب").max(4000),
    marks: z.coerce.number().gt(0, "الدرجة يجب أن تكون أكبر من صفر").max(100),
    difficulty: z.coerce.number().int().min(1).max(3).default(2),
    imageUrl: z.string().trim().url().refine((u) => u.startsWith("https://"), "رابط الصورة يجب أن يبدأ بـ https").optional(),
    explanation: z.string().trim().max(3000).optional(),
    options: z.array(z.string().trim().min(1).max(500)).max(6).optional(),
    correctIndex: z.number().int().min(0).optional(),
    correctBool: z.boolean().optional(),
    correctText: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
  })
  .strict()
  .superRefine((q, ctx) => {
    const bad = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (q.type === "mcq") {
      if (!q.options || q.options.length < 2) return bad("options", "أدخل خيارين على الأقل");
      if (new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length) return bad("options", "الخيارات يجب ألا تتكرر");
      if (q.correctIndex === undefined || q.correctIndex >= q.options.length) return bad("correctIndex", "حدد الإجابة الصحيحة");
    }
    if (q.type === "true_false" && q.correctBool === undefined) bad("correctBool", "حدد هل العبارة صح أم خطأ");
    if (q.type === "short_answer" && (!q.correctText || q.correctText.length === 0)) bad("correctText", "أدخل إجابة صحيحة واحدة على الأقل");
  });

export type QuestionData = z.infer<typeof questionDataSchema>;

const blank = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** يحوّل حقول النموذج (opt1..opt6 و correctOption من 1) إلى الشكل المعياري ثم يتحقق منه. */
export function parseQuestionForm(raw: Record<string, unknown>) {
  const options = [1, 2, 3, 4, 5, 6].map((i) => blank(raw[`opt${i}`]));
  const kept: string[] = [];
  const map = new Map<number, number>(); // رقم الحقل -> موضع الخيار بعد حذف الفارغ
  options.forEach((o, i) => { if (o) { map.set(i + 1, kept.length); kept.push(o); } });
  const type = raw.type;
  const data: Record<string, unknown> = {
    type, body: raw.body, marks: raw.marks, difficulty: raw.difficulty || 2,
    imageUrl: blank(raw.imageUrl) || undefined, explanation: blank(raw.explanation) || undefined,
  };
  if (type === "mcq") {
    data.options = kept;
    data.correctIndex = map.get(Number(raw.correctOption));
  }
  if (type === "true_false") data.correctBool = raw.correctBool === "true" ? true : raw.correctBool === "false" ? false : undefined;
  if (type === "short_answer") data.correctText = blank(raw.shortAnswers).split(/\r?\n|،|,/).map((s) => s.trim()).filter(Boolean);
  return questionDataSchema.safeParse(data);
}

export const importSchema = z.array(questionDataSchema).min(1, "الملف فارغ").max(500, "الحد الأقصى 500 سؤال في المرة");
