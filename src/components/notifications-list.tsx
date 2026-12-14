import Link from "next/link";
import ActionForm from "@/components/action-form";
import { createClient } from "@/lib/supabase/server";
import { markReadAction, markAllReadAction, runScheduledAction } from "@/app/actions/notifications";

export default async function NotificationsList({ userId, canRunScheduled }: { userId: string; canRunScheduled?: boolean }) {
  const db = await createClient();
  const { data } = await db.from("notifications").select("id,title,body,link,is_read,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
  const list = data ?? [];
  const unread = list.filter((n) => !n.is_read).length;
  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted">{unread} غير مقروء من آخر {list.length}</p>
        {unread > 0 && <form action={markAllReadAction}><button className="rounded-lg border border-border px-3 py-1 text-sm font-bold">تعليم الكل كمقروء</button></form>}
      </div>
      {canRunScheduled && (
        <ActionForm action={runScheduledAction as never} submit="إرسال تنبيهات الانتهاء والامتحانات القريبة" className="rounded-xl border border-dashed border-border p-3" />
      )}
      {list.length === 0 && <p className="text-muted">لا إشعارات.</p>}
      {list.map((n) => (
        <article key={n.id} className={`rounded-2xl border p-4 ${n.is_read ? "border-border bg-surface" : "border-brand bg-surface"}`}>
          <div className="flex items-start justify-between gap-3">
            <div><h2 className="font-bold">{n.title}</h2>{n.body && <p className="mt-1 whitespace-pre-wrap text-sm">{n.body}</p>}
              <p className="mt-1 text-xs text-muted">{new Date(n.created_at).toLocaleString("ar-EG", { timeZone: "Africa/Cairo" })}</p></div>
            {!n.is_read && <ActionForm action={markReadAction} submit="مقروء" className="shrink-0"><input type="hidden" name="id" value={n.id} /></ActionForm>}
          </div>
          {n.link?.startsWith("/") && <Link href={n.link} className="mt-2 inline-block text-sm font-bold text-brand">فتح ←</Link>}
        </article>
      ))}
    </div>
  );
}
