import { test } from "node:test";
import assert from "node:assert/strict";
import { profileSchema, passwordSchema } from "../src/lib/validations/profile";

test("الملف الشخصي: اسم صحيح", () => assert.ok(profileSchema.safeParse({ fullName: "أحمد محمد" }).success));
test("الملف الشخصي: اسم قصير مرفوض", () => assert.ok(!profileSchema.safeParse({ fullName: "ا" }).success));
test("الملف الشخصي: نبذة طويلة مرفوضة", () => assert.ok(!profileSchema.safeParse({ fullName: "أحمد محمد", bio: "ب".repeat(601) }).success));
test("الملف الشخصي: صف غير UUID مرفوض", () => assert.ok(!profileSchema.safeParse({ fullName: "أحمد محمد", gradeId: "x" }).success));
test("كلمة المرور: قصيرة مرفوضة", () => assert.ok(!passwordSchema.safeParse({ password: "123", confirm: "123" }).success));
test("كلمة المرور: غير متطابقة مرفوضة", () => assert.ok(!passwordSchema.safeParse({ password: "12345678", confirm: "12345679" }).success));
test("كلمة المرور: صحيحة", () => assert.ok(passwordSchema.safeParse({ password: "12345678", confirm: "12345678" }).success));
