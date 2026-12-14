import { test } from "node:test";
import assert from "node:assert/strict";
import { createTeacherSchema, grantBundleSchema, renewSchema, toggleSchema, roleSchema } from "../src/lib/validations/admin";

const u = "6f1c1d2e-9b7a-4a52-8a2a-3f1b7d6a9c10";

test("إنشاء مدرس", () => {
  const r = createTeacherSchema.safeParse({ fullName: "أحمد علي", phone: "+201012345678", email: "", password: "Pass1234" });
  assert.equal(r.success, true);
  if (r.success) { assert.equal(r.data.phone, "01012345678"); assert.equal(r.data.email, undefined); }
  assert.equal(createTeacherSchema.safeParse({ fullName: "أحمد علي", phone: "123", password: "Pass1234" }).success, false);
  assert.equal(createTeacherSchema.safeParse({ fullName: "أحمد علي", phone: "01012345678", password: "weak" }).success, false);
  assert.equal(createTeacherSchema.safeParse({ fullName: "أحمد علي", phone: "01012345678", password: "Pass1234", role: "admin" }).success, false);
});
test("فتح مجموعة كورسات", () => {
  assert.equal(grantBundleSchema.safeParse({ phone: "01012345678", courseIds: [u, u], reason: "دفع نقدي", days: "90" }).success, true);
  assert.equal(grantBundleSchema.safeParse({ phone: "01012345678", courseIds: [], reason: "دفع نقدي" }).success, false);
  assert.equal(grantBundleSchema.safeParse({ phone: "01012345678", courseIds: [u], reason: " " }).success, false);
  assert.equal(grantBundleSchema.safeParse({ phone: "01012345678", courseIds: ["x"], reason: "دفع نقدي" }).success, false);
  assert.equal(grantBundleSchema.safeParse({ phone: "01012345678", courseIds: [u], reason: "دفع نقدي", days: "-3" }).success, false);
});
test("تجديد وتعطيل وتغيير دور", () => {
  assert.equal(renewSchema.safeParse({ id: u, days: "30", reason: "تجديد شهر" }).success, true);
  assert.equal(renewSchema.safeParse({ id: u, days: "0", reason: "تجديد شهر" }).success, false);
  const t = toggleSchema.safeParse({ id: u, active: "false", reason: "مخالفة" });
  assert.equal(t.success, true); if (t.success) assert.equal(t.data.active, false);
  assert.equal(roleSchema.safeParse({ id: u, role: "teacher", reason: "تعيين" }).success, true);
  assert.equal(roleSchema.safeParse({ id: u, role: "super_admin", reason: "تعيين" }).success, false);
});
