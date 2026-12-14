import { test } from "node:test";
import assert from "node:assert/strict";
import { courseSchema, nameSchema } from "../src/lib/validations/course";

const u = "6f1c1d2e-9b7a-4a52-8a2a-3f1b7d6a9c10";
test("المادة اختيارية والمدرس اختياري", () => assert.ok(courseSchema.safeParse({ title: "جبر", gradeId: u, isFree: "on" }).success));
const base = { title: "جبر", gradeId: u, subjectId: u };

test("كورس مجاني صحيح", () => {
  const r = courseSchema.safeParse({ ...base, isFree: "on", price: "", accessDays: "" });
  assert.equal(r.success, true);
  if (r.success) { assert.equal(r.data.isFree, true); assert.equal(r.data.price, undefined); }
});
test("كورس مدفوع بلا سعر مرفوض", () => {
  assert.equal(courseSchema.safeParse({ ...base, price: "0" }).success, false);
  assert.equal(courseSchema.safeParse({ ...base }).success, false);
});
test("كورس مدفوع بسعر ومدة", () => {
  const r = courseSchema.safeParse({ ...base, price: "250", accessDays: "90", isPublished: "on" });
  assert.equal(r.success, true);
  if (r.success) { assert.equal(r.data.price, 250); assert.equal(r.data.accessDays, 90); assert.equal(r.data.isPublished, true); }
});
test("يرفض سعرًا سالبًا ومعرّفًا غير صالح وعنوانًا قصيرًا", () => {
  assert.equal(courseSchema.safeParse({ ...base, price: "-5" }).success, false);
  assert.equal(courseSchema.safeParse({ ...base, gradeId: "x", isFree: "on" }).success, false);
  assert.equal(courseSchema.safeParse({ ...base, title: "ab", isFree: "on" }).success, false);
});
test("اسم مرحلة/مادة", () => {
  assert.equal(nameSchema.safeParse(" ").success, false);
  assert.equal(nameSchema.safeParse("الرياضيات").success, true);
});
