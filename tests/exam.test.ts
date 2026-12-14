import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuestionForm, questionDataSchema, importSchema } from "../src/lib/validations/question";
import { examSchema, cairoLocalToISO, randomSchema } from "../src/lib/validations/exam";

const u = "6f1c1d2e-9b7a-4a52-8a2a-3f1b7d6a9c10";

test("سؤال اختيار من متعدد من النموذج (يتجاوز الخانات الفارغة)", () => {
  const r = parseQuestionForm({ type: "mcq", body: "ما ناتج 2+2؟", marks: "2", difficulty: "1", opt1: "3", opt2: "", opt3: "4", opt4: "5", correctOption: "3" });
  assert.equal(r.success, true);
  if (r.success) { assert.deepEqual(r.data.options, ["3", "4", "5"]); assert.equal(r.data.correctIndex, 1); assert.equal(r.data.marks, 2); }
});
test("MCQ: بلا إجابة صحيحة أو بخيار واحد أو إجابة على خانة فارغة مرفوض", () => {
  assert.equal(parseQuestionForm({ type: "mcq", body: "سؤال", marks: "1", opt1: "أ", opt2: "ب" }).success, false);
  assert.equal(parseQuestionForm({ type: "mcq", body: "سؤال", marks: "1", opt1: "أ", correctOption: "1" }).success, false);
  assert.equal(parseQuestionForm({ type: "mcq", body: "سؤال", marks: "1", opt1: "أ", opt2: "", opt3: "ب", correctOption: "2" }).success, false);
  assert.equal(parseQuestionForm({ type: "mcq", body: "سؤال", marks: "1", opt1: "أ", opt2: "أ", correctOption: "1" }).success, false);
});
test("صح/خطأ وإجابة قصيرة ومقالي", () => {
  assert.equal(parseQuestionForm({ type: "true_false", body: "عبارة", marks: "1", correctBool: "false" }).success, true);
  assert.equal(parseQuestionForm({ type: "true_false", body: "عبارة", marks: "1" }).success, false);
  const s = parseQuestionForm({ type: "short_answer", body: "عاصمة مصر؟", marks: "1", shortAnswers: "القاهرة\nCairo، قاهرة" });
  assert.equal(s.success, true); if (s.success) assert.deepEqual(s.data.correctText, ["القاهرة", "Cairo", "قاهرة"]);
  assert.equal(parseQuestionForm({ type: "short_answer", body: "سؤال", marks: "1", shortAnswers: " " }).success, false);
  assert.equal(parseQuestionForm({ type: "essay", body: "اشرح ...", marks: "5" }).success, true);
});
test("درجة صفر/سالبة، صورة http، ونوع غير معروف مرفوضة", () => {
  assert.equal(parseQuestionForm({ type: "essay", body: "سؤال", marks: "0" }).success, false);
  assert.equal(parseQuestionForm({ type: "essay", body: "سؤال", marks: "-1" }).success, false);
  assert.equal(parseQuestionForm({ type: "essay", body: "سؤال", marks: "1", imageUrl: "http://x.com/a.png" }).success, false);
  assert.equal(parseQuestionForm({ type: "code", body: "سؤال", marks: "1" }).success, false);
});
test("الاستيراد: يرفض حقولًا غير معروفة ويقبل الشكل المعياري", () => {
  assert.equal(importSchema.safeParse([{ type: "true_false", body: "عبارة", marks: 1, correctBool: true }]).success, true);
  assert.equal(importSchema.safeParse([{ type: "essay", body: "سؤال", marks: 1, owner_id: "x" }]).success, false);
  assert.equal(importSchema.safeParse([]).success, false);
  assert.equal(questionDataSchema.safeParse({ type: "mcq", body: "سؤال", marks: 1, options: ["أ", "ب"], correctIndex: 5 }).success, false);
});

test("تحويل توقيت القاهرة (شتاء +2، صيف +3)", () => {
  assert.equal(cairoLocalToISO("2026-01-15T10:00"), "2026-01-15T08:00:00.000Z");
  assert.equal(cairoLocalToISO("2026-07-15T10:00"), "2026-07-15T07:00:00.000Z");
  assert.equal(cairoLocalToISO("garbage"), null);
});
test("امتحان: تحقق من المدخلات", () => {
  const base = { courseId: u, title: "امتحان الوحدة", durationMinutes: "30", passMarks: "5", maxAttempts: "2" };
  assert.equal(examSchema.safeParse(base).success, true);
  assert.equal(examSchema.safeParse({ ...base, durationMinutes: "0" }).success, false);
  assert.equal(examSchema.safeParse({ ...base, passMarks: "-1" }).success, false);
  assert.equal(examSchema.safeParse({ ...base, startsAt: "2026-02-02T10:00", endsAt: "2026-02-01T10:00" }).success, false);
  assert.equal(examSchema.safeParse({ ...base, startsAt: "2026-02-01T10:00", endsAt: "2026-02-02T10:00" }).success, true);
});
test("امتحان عشوائي: يلزم عدد أسئلة", () => {
  assert.equal(randomSchema.safeParse({ examId: u, easy: "0", medium: "0", hard: "0" }).success, false);
  assert.equal(randomSchema.safeParse({ examId: u, easy: "2", medium: "3" }).success, true);
});
