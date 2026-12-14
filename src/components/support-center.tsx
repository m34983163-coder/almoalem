import Link from "next/link";
import ActionForm from "@/components/action-form";
import { createClient } from "@/lib/supabase/server";
import { createTicketAction, replyAction, setTicketStatusAction } from "@/app/actions/support";

const input = "w-full rounded-lg border border-border bg-transparent p-2";
const STATUS: Record<string, string> = { open: "مفتوح", answered: "تم الرد", closed: "مغلق" };
const COLOR: Record<string, string> = { open: "text-amber-600", answered: "text-green-700", closed: "text-muted" };
const when = (d: string) => new Date(d).toLocaleString("ar-EG", { timeZone: "Africa/Cairo" });

/** مركز الدعم: للطالب/المدرس (طلباته) وللمدير (كل الطلبات). التحكم في الوصول بسياسات RLS. */
export default async function SupportCenter({ base, userId, isAdmin, ticketId, statusFilter }: { base: string; userId: string; isAdmin: boolean; ticketId?: string; statusFilter?: string }) {
  const db = await createClient();
  let q = db.from("support_tickets").select("id,subject,status,created_at,updated_at,user:profiles!support_tickets_user_id_fkey(full_name,phone)").order("updated_at", { ascending: false }).limit(50);
  if (isAdmin && statusFilter && statusFilter in STATUS) q = q.eq("status", statusFilter);
  const { data: tickets } = await q;
  const T = (tickets ?? []) as any[];
  const current = T.find((t) => t.id === ticketId);
  const msgs = current ? (await db.from("support_messages").select("id,sender_id,body,created_at").eq("ticket_id", current.id).order("created_at")).data ?? [] : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <aside className="space-y-3">
        {!isAdmin && (
          <details className="rounded-2xl border border-border bg-surface p-4" open={T.length === 0}>
            <summary className="cursor-pointer font-extrabold">طلب دعم جديد</summary>
            <div className="mt-3">
              <ActionForm action={createTicketAction} submit="إرسال">
                <input name="subject" placeholder="عنوان المشكلة أو الاستفسار" className={input} required maxLength={150} />
                <textarea name="body" placeholder="اشرح بالتفصيل" rows={4} className={input} required maxLength={3000} />
              </ActionForm>
            </div>
          </details>
        )}
        {isAdmin && (
          <div className="flex gap-2 text-sm">
            {[["", "الكل"], ["open", "مفتوح"], ["answered", "تم الرد"], ["closed", "مغلق"]].map(([k, l]) => (
              <Link key={k} href={k ? `${base}?status=${k}` : base} className={`rounded-lg px-3 py-1 ${(statusFilter ?? "") === k ? "bg-brand text-white" : "border border-border"}`}>{l}</Link>
            ))}
          </div>
        )}
        <ul className="space-y-2">
          {T.length === 0 && <li className="text-sm text-muted">لا توجد طلبات.</li>}
          {T.map((t) => (
            <li key={t.id}>
              <Link href={`${base}?t=${t.id}${statusFilter ? `&status=${statusFilter}` : ""}`} className={`block rounded-xl border p-3 ${t.id === ticketId ? "border-brand" : "border-border"} bg-surface`}>
                <p className="font-bold">{t.subject}</p>
                <p className="text-xs text-muted">{isAdmin && `${t.user?.full_name ?? ""} · `}<span className={COLOR[t.status]}>{STATUS[t.status]}</span> · {when(t.updated_at)}</p>
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <section>
        {!current ? <p className="text-muted">اختر طلبًا من القائمة لعرض المحادثة.</p> : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">{current.subject} <span className={`text-sm ${COLOR[current.status]}`}>({STATUS[current.status]})</span></h2>
              {isAdmin && (
                <ActionForm action={setTicketStatusAction} submit={current.status === "closed" ? "إعادة فتح" : "إغلاق الطلب"} danger={current.status !== "closed"} className="inline">
                  <input type="hidden" name="ticketId" value={current.id} /><input type="hidden" name="status" value={current.status === "closed" ? "open" : "closed"} />
                </ActionForm>
              )}
            </div>
            <div className="space-y-2">
              {msgs.map((m) => {
                const mine = m.sender_id === userId;
                return (
                  <div key={m.id} className={`max-w-[85%] rounded-2xl p-3 text-sm ${mine ? "bg-brand text-white" : "border border-border bg-surface"}`}>
                    <p className="mb-1 text-xs opacity-80">{mine ? "أنت" : isAdmin ? current.user?.full_name : "فريق الدعم"} · {when(m.created_at)}</p>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                  </div>
                );
              })}
            </div>
            {current.status === "closed" ? <p className="text-sm text-muted">هذا الطلب مغلق.{isAdmin ? "" : " افتح طلبًا جديدًا إن احتجت مساعدة."}</p> : (
              <ActionForm action={replyAction} submit="إرسال الرد" key={msgs.length}>
                <input type="hidden" name="ticketId" value={current.id} />
                <textarea name="body" rows={3} placeholder="اكتب ردك" className={input} required maxLength={3000} />
              </ActionForm>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
