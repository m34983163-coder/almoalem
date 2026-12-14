import { test } from "node:test";
import assert from "node:assert/strict";
import { studentSignUpSchema, loginSchema, normalizeEgyptPhone, classifyIdentifier } from "../src/lib/validations/auth";

const valid = {
  fullName: "محمد ياسر",
  phone: "01012345678",
  email: "",
  governorate: "السويس",
  gradeId: "6f1c1d2e-9b7a-4a52-8a2a-3f1b7d6a9c10",
  password: "Pass1234",
  confirmPassword: "Pass1234",
  acceptTerms: true as const,
};

test("تسجيل طالب صحيح", () => {
  const r = studentSignUpSchema.safeParse(valid);
  assert.equal(r.success, true);
  if (r.success) assert.equal(r.data.email, undefined);
});

test("يرفض حقل role (منع اختيار صلاحية Admin)", () => {
  const r = studentSignUpSchema.safeParse({ ...valid, role: "admin" });
  assert.equal(r.success, false);
});

test("يرفض كلمتي مرور مختلفتين", () => {
  const r = studentSignUpSchema.safeParse({ ...valid, confirmPassword: "Other1234" });
  assert.equal(r.success, false);
});

test("يرفض كلمة مرور ضعيفة", () => {
  assert.equal(studentSignUpSchema.safeParse({ ...valid, password: "abcdefgh", confirmPassword: "abcdefgh" }).success, false);
  assert.equal(studentSignUpSchema.safeParse({ ...valid, password: "12", confirmPassword: "12" }).success, false);
});

test("يرفض عدم الموافقة على الشروط", () => {
  assert.equal(studentSignUpSchema.safeParse({ ...valid, acceptTerms: false }).success, false);
});

test("تطبيع رقم الهاتف", () => {
  assert.equal(normalizeEgyptPhone("+201012345678"), "01012345678");
  assert.equal(normalizeEgyptPhone("٠١٠١٢٣٤٥٦٧٨"), "01012345678");
  assert.equal(normalizeEgyptPhone("010 1234 5678"), "01012345678");
});

test("يرفض هاتفًا غير مصري", () => {
  assert.equal(studentSignUpSchema.safeParse({ ...valid, phone: "0131234567" }).success, false);
  assert.equal(studentSignUpSchema.safeParse({ ...valid, phone: "01312345678" }).success, false);
});

test("تسجيل الدخول وتصنيف المعرّف", () => {
  assert.equal(loginSchema.safeParse({ identifier: "a@b.com", password: "x" }).success, true);
  assert.equal(loginSchema.safeParse({ identifier: "", password: "x" }).success, false);
  assert.deepEqual(classifyIdentifier("A@B.com"), { kind: "email", value: "a@b.com" });
  assert.deepEqual(classifyIdentifier("+201112345678"), { kind: "phone", value: "01112345678" });
});
