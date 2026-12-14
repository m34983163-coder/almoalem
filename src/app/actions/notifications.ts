"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/components/action-form";

const ALL = ["student", "teacher", "admin", "super_admin"] as const;

export async function markReadAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole([...ALL]);
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return { error: "طلب غير صحيح" };
  const { error } = await (await createClient()).from("notifications").update({ is_read: true }).eq("id", id.data).eq("user_id", me.id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return {};
}

export async function markAllReadAction(): Promise<void> {
  const me = await requireRole([...ALL]);
  await (await createClient()).from("notifications").update({ is_read: true }).eq("user_id", me.id).eq("is_read", false);
  revalidatePath("/", "layout");
}

/** تنبيهات قرب انتهاء الاشتراك والامتحانات. تُشغَّل يدويًا من هنا أو بجدولة pg_cron (راجع دليل النشر). */
export async function runScheduledAction(_: FormState): Promise<FormState> {
  await requireRole(["admin", "super_admin"]);
  const { data, error } = await (await createClient()).rpc("run_scheduled_notifications");
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: `تم إرسال ${data} تنبيه` };
}
