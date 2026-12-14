import { z } from "zod";
import { phoneSchema, passwordSchema } from "@/lib/validations/auth";

const empty = (v: unknown) => (v === "" || v === null ? undefined : v);
const reason = z.string().trim().min(3, "اكتب السبب (3 أحرف على الأقل)").max(300);

export const createTeacherSchema = z.object({
  fullName: z.string().trim().min(3, "الاسم مطلوب").max(100),
  phone: phoneSchema,
  email: z.preprocess(empty, z.string().trim().email("بريد غير صحيح").optional()),
  password: passwordSchema,
}).strict();

/** فتح عدة كورسات (مجموعة) لطالب برقم هاتفه. courseIds تأتي من checkboxes متعددة. */
const amount = z.preprocess(empty, z.coerce.number().min(0, "المبلغ غير صحيح").max(1_000_000).optional());
export const grantBundleSchema = z.object({
  phone: phoneSchema,
  courseIds: z.array(z.string().uuid()).min(1, "اختر كورسًا واحدًا على الأقل").max(30),
  amounts: z.record(z.string().uuid(), amount).default({}), // المبلغ المستلم لكل كورس (اختياري)
  reason,
  days: z.preprocess(empty, z.coerce.number().int().positive("المدة غير صحيحة").max(3650).optional()),
});

export const renewSchema = z.object({ id: z.string().uuid(), days: z.coerce.number().int().positive("عدد الأيام غير صحيح").max(3650), amount, reason });
export const toggleSchema = z.object({ id: z.string().uuid(), active: z.enum(["true", "false"]).transform((v) => v === "true"), reason });
export const roleSchema = z.object({ id: z.string().uuid(), role: z.enum(["student", "teacher", "admin"]), reason });
