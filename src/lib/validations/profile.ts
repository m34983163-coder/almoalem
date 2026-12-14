import { z } from "zod";

export const profileSchema = z.object({
  fullName: z.string().trim().min(3, "الاسم قصير جدًا").max(80, "الاسم طويل جدًا"),
  governorate: z.string().trim().min(2, "المحافظة مطلوبة").max(40).optional(),
  gradeId: z.string().uuid("الصف غير صحيح").optional(),
  bio: z.string().trim().max(600, "النبذة أطول من 600 حرف").optional(),
});

export const passwordSchema = z.object({
  password: z.string().min(8, "كلمة المرور 8 أحرف على الأقل").max(72),
  confirm: z.string(),
}).refine((d) => d.password === d.confirm, { message: "كلمتا المرور غير متطابقتين", path: ["confirm"] });
