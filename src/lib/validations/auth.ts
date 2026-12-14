import { z } from "zod";

/** رقم هاتف مصري: 01XXXXXXXXX (يقبل الأرقام العربية والمسافات و+2 ويطبّعها) */
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeEgyptPhone(input: string): string {
  let s = input
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[\s\-()]/g, "");
  if (s.startsWith("+20")) s = "0" + s.slice(3);
  else if (s.startsWith("0020")) s = "0" + s.slice(4);
  else if (s.startsWith("20") && s.length === 12) s = "0" + s.slice(2);
  return s;
}

export const phoneSchema = z
  .string({ required_error: "رقم الهاتف مطلوب" })
  .transform(normalizeEgyptPhone)
  .refine((v) => /^01[0125][0-9]{8}$/.test(v), "رقم الهاتف غير صحيح");

export const passwordSchema = z
  .string({ required_error: "كلمة المرور مطلوبة" })
  .min(8, "كلمة المرور يجب ألا تقل عن 8 أحرف")
  .max(72, "كلمة المرور طويلة جدًا")
  .refine((v) => /[A-Za-z؀-ۿ]/.test(v) && /[0-9٠-٩]/.test(v), "يجب أن تحتوي على حروف وأرقام");

export const studentSignUpSchema = z
  .object({
    fullName: z.string().trim().min(3, "الاسم الكامل مطلوب").max(100),
    phone: phoneSchema,
    email: z.string().trim().email("بريد إلكتروني غير صحيح").optional().or(z.literal("").transform(() => undefined)),
    governorate: z.string().trim().min(2, "المحافظة مطلوبة"),
    gradeId: z.string().uuid("الصف الدراسي مطلوب"),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: "يجب الموافقة على الشروط" }) }),
  })
  .strict() // أي حقل غير معروف (مثل role) يُرفض
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "كلمتا المرور غير متطابقتين",
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "أدخل رقم الهاتف أو البريد الإلكتروني"),
  password: z.string().min(1, "كلمة المرور مطلوبة"),
  remember: z.boolean().optional(),
});

export type StudentSignUpInput = z.infer<typeof studentSignUpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

/** يحوّل المعرّف (هاتف/بريد) إلى نوعه. الهاتف يُحوَّل لبريد داخلي في Supabase Auth. */
export function classifyIdentifier(identifier: string): { kind: "email" | "phone"; value: string } {
  const v = identifier.trim();
  if (v.includes("@")) return { kind: "email", value: v.toLowerCase() };
  return { kind: "phone", value: normalizeEgyptPhone(v) };
}
