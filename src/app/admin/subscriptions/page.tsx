import DashShell from "@/components/dash-shell";
import ActionForm from "@/components/action-form";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { grantBundleAction, renewAction, toggleEnrollmentAction } from "@/app/actions/admin";
import { ADMIN_NAV } from "../nav";

export const metadata = { title: "الاشتراكات" };
export const dynamic = "force-dynamic";
const input = "w-full rounded-lg border border-border bg-transparent p-2";
const SRC: Record<string, string> = { free: "مجاني", payment: "دفع", manual: "يدوي" };
const date = (d: string | null) => (d ? new Date(d).toLocaleDateString("ar-EG", { timeZone: "Africa/Cairo" }) : "بلا نهاية");

export default async function Subscriptions({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requireRole(["admin", "super_admin"]);
  const { q, page: pg } = await searchParams;
  const page = Math.max(1, Number(pg) || 1), PAGE = 25;
  const db = await createClient();

  // البحث برقم الهاتف: نحوّله لمعرّف الطالب أولًا
  let studentFilter: string[] | null = null;
  if (q) {
    const { data } = await db.from("profiles").select("id").eq("role", "student").or(`phone.ilike.%${q.replace(/[%_,()]/g, "")}%,full_name.ilike.%${q.replace(/[%_,()]/g, "")}%`).limit(50);
    studentFilter = (data ?? []).map((x) => x.id);
  }
  let query = db.from("enrollments").select("id,is_active,expires_at,source,grant_reason,created_at,student:profiles!enrollments_student_id_fkey(full_name,phone),granter:profiles!enrollments_granted_by_fkey(full_name),courses(title)", { count: "exact" })
    .order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (studentFilter) query = query.in("student_id", studentFilter.length ? studentFilter : ["00000000-0000-0000-0000-000000000000"]);

  const [list, courses, logs] = await Promise.all([
    query,
    db.from("courses").select("id,title,is_free,price").is("deleted_at", null).eq("is_published", true).order("title"),
    db.from("audit_logs").select("id,action,details,created_at,actor:profiles!audit_logs_actor_id_fkey(full_name)").in("action", ["grant_enrollment", "enrollment_renewed", "enrollment_paused", "enrollment_resumed"]).order("created_at", { ascending: false }).limit(15),
  ]);
  const now = Date.now();
  const total = list.count ?? 0;
  const ACTION: Record<string, string> = { grant_enrollment: "فتح كورس", enrollment_renewed: "تجديد", enrollment_paused: "إيقاف", enrollment_resumed: "استئناف" };

  return (
    <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}>
      <div className="space-y-6">
        <section className="max-w-2xl rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-1 font-extrabold">فتح كورس أو مجموعة كورسات لطالب</h2>
          <p className="mb-3 text-sm text-muted">يُستخدم بعد استلامك الدفع خارج المنصة. اكتب المبلغ المستلم لكل كورس ليظهر في سجل المدفوعات والإيرادات. كل عملية تُسجَّل باسمك وسببها.</p>
          <ActionForm action={grantBundleAction} submit="فتح الكورسات">
            <input name="phone" placeholder="رقم هاتف الطالب" className={input} required inputMode="tel" />
            <fieldset className="max-h-48 space-y-1 overflow-auto rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-bold">الكورسات</legend>
              {(courses.data ?? []).map((c) => <div key={c.id} className="flex items-center gap-2 text-sm"><label className="flex flex-1 items-center gap-2"><input type="checkbox" name="courseIds" value={c.id} />{c.title} <span className="text-muted">({c.is_free ? "مجاني" : `${c.price} ج.م`})</span></label>{!c.is_free && <input name={`amount_${c.id}`} type="number" min={0} step="0.01" placeholder="المبلغ المستلم" className="w-32 rounded-lg border border-border bg-transparent p-1" />}</div>)}
              {(courses.data ?? []).length === 0 && <p className="text-sm text-muted">لا توجد كورسات منشورة.</p>}
            </fieldset>
            <input name="reason" placeholder="سبب التفعيل (مثال: دفع نقدي إيصال 123)" className={input} required />
            <input name="days" type="number" min={1} placeholder="مدة الاشتراك بالأيام (فارغ = بلا نهاية)" className={input} />
          </ActionForm>
        </section>

        <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="بحث بالاسم أو الهاتف" className={input + " max-w-xs"} /><button className="rounded-lg bg-brand px-4 py-2 font-bold text-white">بحث</button></form>

        <section className="space-y-3">
          <h2 className="font-extrabold">الاشتراكات ({total})</h2>
          {(list.data ?? []).length === 0 && <p className="text-sm text-muted">لا اشتراكات.</p>}
          {(list.data ?? []).map((e: any) => {
            const expired = e.expires_at && new Date(e.expires_at).getTime() < now;
            const state = !e.is_active ? "موقوف" : expired ? "منتهٍ" : "نشط";
            return (
              <details key={e.id} className="rounded-2xl border border-border bg-surface p-4">
                <summary className="cursor-pointer text-sm">
                  <b>{e.student?.full_name}</b> ({e.student?.phone}) · {e.courses?.title} · <span className={state === "نشط" ? "text-green-700" : "text-red-600"}>{state}</span> · ينتهي: {date(e.expires_at)} · {SRC[e.source]}
                </summary>
                <div className="mt-3 space-y-3">
                  {e.source === "manual" && <p className="text-sm text-muted">فعّله: {e.granter?.full_name ?? "—"} · السبب: {e.grant_reason}</p>}
                  <ActionForm action={renewAction} submit="تجديد" className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={e.id} />
                    <input name="days" type="number" min={1} placeholder="أيام" className="w-24 rounded-lg border border-border bg-transparent p-2" required />
                    <input name="amount" type="number" min={0} step="0.01" placeholder="المبلغ المستلم (اختياري)" className="w-44 rounded-lg border border-border bg-transparent p-2" />
                    <input name="reason" placeholder="السبب" className="rounded-lg border border-border bg-transparent p-2" required />
                  </ActionForm>
                  <ActionForm action={toggleEnrollmentAction} submit={e.is_active ? "إيقاف الاشتراك" : "استئناف الاشتراك"} danger={e.is_active} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={e.id} /><input type="hidden" name="active" value={String(!e.is_active)} />
                    <input name="reason" placeholder="السبب" className="rounded-lg border border-border bg-transparent p-2" required />
                  </ActionForm>
                </div>
              </details>
            );
          })}
          <div className="flex gap-3 pt-2">
            {page > 1 && <a className="text-brand" href={`?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page - 1) })}`}>→ السابق</a>}
            {page * PAGE < total && <a className="text-brand" href={`?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}>التالي ←</a>}
          </div>
        </section>

        <section>
          <h2 className="mb-2 font-extrabold">آخر عمليات التفعيل</h2>
          <ul className="space-y-1 text-sm">
            {(logs.data ?? []).map((l: any) => <li key={l.id}>{new Date(l.created_at).toLocaleString("ar-EG", { timeZone: "Africa/Cairo" })} · {ACTION[l.action]} · بواسطة {l.actor?.full_name ?? "—"} · {l.details?.reason}</li>)}
          </ul>
        </section>
      </div>
    </DashShell>
  );
}
