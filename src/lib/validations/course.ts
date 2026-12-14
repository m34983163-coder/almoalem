import { z } from "zod";

const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const emptyToUndef = (v: unknown) => (v === "" || v === null ? undefined : v);

export const courseSchema = z
  .object({
    id: z.preprocess(emptyToUndef, z.string().uuid().optional()),
    title: z.string().trim().min(3, "اسم الكورس مطلوب").max(150),
    description: z.string().trim().max(3000).optional().transform((v) => v || undefined),
    gradeId: z.string().uuid("اختر الصف"),
    subjectId: z.preprocess(emptyToUndef, z.string().uuid("المادة غير صحيحة").optional()),
    teacherId: z.preprocess(emptyToUndef, z.string().uuid().optional()),
    coverUrl: z.preprocess(emptyToUndef, z.string().max(400).optional()),
    isFree: bool,
    price: z.preprocess(emptyToUndef, z.coerce.number().min(0, "السعر غير صحيح").max(1_000_000).optional()),
    accessDays: z.preprocess(emptyToUndef, z.coerce.number().int().positive().max(3650).optional()),
    isPublished: bool,
  })
  .refine((c) => c.isFree || (c.price ?? 0) > 0, { path: ["price"], message: "أدخل سعرًا أكبر من صفر للكورس المدفوع" });

export type CourseInput = z.infer<typeof courseSchema>;

export const nameSchema = z.string().trim().min(2, "الاسم مطلوب").max(100);
