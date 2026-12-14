import { test } from "node:test";
import assert from "node:assert/strict";
import { lessonSchema, progressSchema, safeFileName } from "../src/lib/validations/lesson";

const u = "6f1c1d2e-9b7a-4a52-8a2a-3f1b7d6a9c10";

test("درس صحيح بفيديو YouTube", () => {
  const r = lessonSchema.safeParse({ courseId: u, title: "مقدمة", videoUrl: "https://youtu.be/dQw4w9WgXcQ", isFreePreview: "on", sectionId: "" });
  assert.equal(r.success, true);
  if (r.success) { assert.equal(r.data.isFreePreview, true); assert.equal(r.data.sectionId, undefined); }
});
test("درس بلا فيديو مسموح، ورابط سيئ مرفوض", () => {
  assert.equal(lessonSchema.safeParse({ courseId: u, title: "نص فقط", videoUrl: "" }).success, true);
  assert.equal(lessonSchema.safeParse({ courseId: u, title: "x", videoUrl: "http://youtu.be/dQw4w9WgXcQ" }).success, false);
  assert.equal(lessonSchema.safeParse({ courseId: u, title: "درس", videoUrl: "https://evil.com/x" }).success, false);
});
test("التقدم: حدود القيم", () => {
  assert.equal(progressSchema.safeParse({ lessonId: u, position: 30, watched: 30, completed: false }).success, true);
  assert.equal(progressSchema.safeParse({ lessonId: u, position: -1, watched: 0, completed: false }).success, false);
  assert.equal(progressSchema.safeParse({ lessonId: u, position: 1.5, watched: 0, completed: false }).success, false);
  assert.equal(progressSchema.safeParse({ lessonId: "x", position: 1, watched: 0, completed: true }).success, false);
});
test("اسم الملف الآمن", () => {
  assert.equal(safeFileName("../../etc/passwd.pdf"), "etc-passwd.pdf");
  assert.equal(safeFileName("مذكرة الجبر.pdf"), "مذكرة-الجبر.pdf");
  assert.equal(safeFileName("???.pdf"), "file.pdf");
});
