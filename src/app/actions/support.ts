"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ticketSchema, replySchema, closeSchema, announcementSchema } from "@/lib/validations/support";
import type { FormState } from "@/components/action-form";

const ANY = ["student", "teacher", "admin", "super_admin"] as const;
const STAFF = ["teacher", "admin", "super_admin"] as const;
const refresh = () => { for (const r of ["student", "teacher", "admin"]) revalidatePath(`/${r}/support`); revalidatePath("/", "layout"); };

export async function createTicketAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole([...ANY]);
  const p = ticketSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const db = await createClient();
  const { data: t, error } = await db.from("support_tickets").insert({ user_id: me.id, subject: p.data.subject }).select("id").single();
  if (error) return { error: "تعذّر إرسال الطلب: " + error.message };
  const { error: me2 } = await db.from("support_messages").insert({ ticket_id: t.id, sender_id: me.id, body: p.data.body });
  if (me2) return { error: "تعذّر حفظ نص الطلب: " + me2.message };
  refresh();
  return { ok: "تم إرسال طلبك وسيرد عليك فريق الدعم" };
}

/** الرد من صاحب الطلب أو من الإدارة. RLS يمنع غيرهما، والمشغّل في قاعدة البيانات يحدّث الحالة ويرسل الإشعار. */
export async function replyAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole([...ANY]);
  const p = replySchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const { error } = await (await createClient()).from("support_messages").insert({ ticket_id: p.data.ticketId, sender_id: me.id, body: p.data.body });
  if (error) return { error: "تعذّر الإرسال. قد يكون الطلب مغلقًا." };
  refresh();
  return { ok: "تم إرسال الرد" };
}

export async function setTicketStatusAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole(["admin", "super_admin"]);
  const p = closeSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: "طلب غير صحيح" };
  const { data, error } = await (await createClient()).from("support_tickets").update({ status: p.data.status }).eq("id", p.data.ticketId).select("id");
  if (error || !data?.length) return { error: "غير مسموح" };
  refresh();
  return { ok: p.data.status === "closed" ? "تم إغلاق الطلب" : "تم تحديث الحالة" };
}

export async function sendAnnouncementAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const p = announcementSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const { title, body, scope, targetId } = p.data;
  // الدالة تتحقق: المدرس لكورسه فقط، والمدير لأي نطاق، وتسجّل العملية
  const { data, error } = await (await createClient()).rpc("send_announcement", {
    p_title: title, p_body: body, p_course: scope === "course" ? targetId : null, p_grade: scope === "grade" ? targetId : null, p_subject: scope === "subject" ? targetId : null,
  });
  if (error) return { error: error.message };
  for (const r of ["teacher", "admin"]) revalidatePath(`/${r}/announcements`);
  return { ok: data === 0 ? "تم حفظ الإعلان لكن لا يوجد طلاب في هذا النطاق" : `تم إرسال الإعلان إلى ${data} طالب` };
}
