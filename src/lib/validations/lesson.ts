import { z } from "zod";
import { parseVideoUrl } from "@/lib/video";

const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const empty = (v: unknown) => (v === "" || v === null ? undefined : v);

export const lessonSchema = z.object({
  id: z.preprocess(empty, z.string().uuid().optional()),
  courseId: z.string().uuid(),
  sectionId: z.preprocess(empty, z.string().uuid().optional()),
  title: z.string().trim().min(2, "عنوان الدرس مطلوب").max(150),
  description: z.string().trim().max(3000).optional().transform((v) => v || undefined),
  videoUrl: z.preprocess(empty, z.string().trim().optional()).refine((v) => !v || parseVideoUrl(v) !== null, "رابط الفيديو غير مدعوم. استخدم YouTube أو Vimeo أو رابط mp4 مباشر بـ https"),
  durationMinutes: z.preprocess(empty, z.coerce.number().int().min(0).max(1000).optional()),
  isFreePreview: bool,
});
export type LessonInput = z.infer<typeof lessonSchema>;

export const progressSchema = z.object({
  lessonId: z.string().uuid(),
  position: z.number().int().min(0).max(86400),
  watched: z.number().int().min(0).max(86400 * 10),
  completed: z.boolean(),
});

export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export function safeFileName(name: string): string {
  const base = name.replace(/\.pdf$/i, "").replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  return `${base}.pdf`;
}
