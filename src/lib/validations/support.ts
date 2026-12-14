import { z } from "zod";

const empty = (v: unknown) => (v === "" || v === null ? undefined : v);

export const ticketSchema = z.object({
  subject: z.string().trim().min(4, "عنوان الطلب قصير").max(150),
  body: z.string().trim().min(5, "اشرح المشكلة بوضوح").max(3000),
});
export const replySchema = z.object({ ticketId: z.string().uuid(), body: z.string().trim().min(1, "اكتب الرد").max(3000) });
export const closeSchema = z.object({ ticketId: z.string().uuid(), status: z.enum(["open", "answered", "closed"]) });

/** الإعلان يستهدف نطاقًا واحدًا فقط: كورس أو صف أو مادة أو الجميع (للمدير). */
export const announcementSchema = z.object({
  title: z.string().trim().min(3, "عنوان الإعلان مطلوب").max(150),
  body: z.string().trim().min(3, "نص الإعلان مطلوب").max(2000),
  scope: z.enum(["all", "course", "grade", "subject"]),
  targetId: z.preprocess(empty, z.string().uuid().optional()),
}).refine((a) => a.scope === "all" || !!a.targetId, { path: ["targetId"], message: "اختر الجهة المستهدفة" });
