import DashShell from "@/components/dash-shell";
import ActionForm from "@/components/action-form";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toggleUserAction, changeRoleAction, createTeacherAction, toggleFeaturedAction } from "@/app/actions/admin";
import { ADMIN_NAV } from "../nav";

export const metadata = { title: "المستخدمون" };
export const dynamic = "force-dynamic";
const input = "w-full rounded-lg border border-border bg-transparent p-2";
const ROLE: Record<string, string> = { student: "طالب", teacher: "مدرس", admin: "مدير", super_admin: "مدير عام" };

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; page?: string }> }) {
  const me = await requireRole(["admin", "super_admin"]);
  const { q, role, page: pg } = await searchParams;
  const page = Math.max(1, Number(pg) || 1), PAGE = 25;
  const db = await createClient();
  const clean = (q ?? "").replace(/[%_,()]/g, "");
  let query = db.from("profiles").select("id,full_name,phone,email,role,is_active,created_at", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (clean) query = query.or(`full_name.ilike.%${clean}%,phone.ilike.%${clean}%`);
  if (role && role in ROLE) query = query.eq("role", role);
  const { data, count } = await query;
  const { data: feat } = await db.from("teachers").select("profile_id,is_featured");
  const featured = new Set((feat ?? []).filter((t) => t.is_featured).map((t) => t.profile_id));
  const isSuper = me.role === "super_admin";
  const total = count ?? 0;

  return (
    <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}>
      <div className="space-y-6">
        <section className="max-w-xl rounded-2xl border border-border bg-surface p-5">
          <h2 className="mb-3 font-extrabold">إنشاء حساب مدرس</h2>
          <ActionForm action={createTeacherAction} submit="إنشاء المدرس">
            <input name="fullName" placeholder="الاسم الكامل" className={input} required />
            <input name="phone" placeholder="رقم الهاتف" className={input} required inputMode="tel" />
            <input name="email" type="email" placeholder="البريد الإلكتروني (اختياري)" className={input} />
            <input name="password" type="text" placeholder="كلمة مرور مؤقتة (8 أحرف على الأقل بحروف وأرقام)" className={input} required autoComplete="off" />
          </ActionForm>
        </section>

        <form className="flex flex-wrap gap-2">
          <input name="q" defaultValue={q} placeholder="بحث بالاسم أو الهاتف" className={input + " max-w-xs"} />
          <select name="role" defaultValue={role ?? ""} className={input + " max-w-[10rem]"}><option value="">كل الأدوار</option>{Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <button className="rounded-lg bg-brand px-4 py-2 font-bold text-white">بحث</button>
        </form>

        <section className="space-y-3">
          <h2 className="font-extrabold">المستخدمون ({total})</h2>
          {(data ?? []).map((u) => {
            const protectedAdmin = (u.role === "admin" || u.role === "super_admin") && !isSuper;
            return (
              <details key={u.id} className="rounded-2xl border border-border bg-surface p-4">
                <summary className="cursor-pointer text-sm"><b>{u.full_name || "(بلا اسم)"}</b> · {u.phone ?? u.email} · {ROLE[u.role]} · <span className={u.is_active ? "text-green-700" : "text-red-600"}>{u.is_active ? "نشط" : "معطّل"}</span></summary>
                {u.id === me.id ? <p className="mt-3 text-sm text-muted">هذا حسابك.</p> : protectedAdmin ? <p className="mt-3 text-sm text-muted">حسابات المديرين يديرها المدير العام فقط.</p> : (
                  <div className="mt-3 space-y-3">
                    <ActionForm action={toggleUserAction} submit={u.is_active ? "تعطيل الحساب" : "تفعيل الحساب"} danger={u.is_active} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={u.id} /><input type="hidden" name="active" value={String(!u.is_active)} />
                      <input name="reason" placeholder="السبب" className="rounded-lg border border-border bg-transparent p-2" required />
                    </ActionForm>
                    {u.role === "teacher" && (
                      <ActionForm action={toggleFeaturedAction} submit={featured.has(u.id) ? "إلغاء التمييز" : "تمييز في الصفحة الرئيسية"} className="inline">
                        <input type="hidden" name="id" value={u.id} /><input type="hidden" name="featured" value={String(!featured.has(u.id))} />
                      </ActionForm>
                    )}
                    <ActionForm action={changeRoleAction} submit="تغيير الدور" className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className="rounded-lg border border-border bg-transparent p-2"><option value="student">طالب</option><option value="teacher">مدرس</option>{isSuper && <option value="admin">مدير</option>}</select>
                      <input name="reason" placeholder="السبب" className="rounded-lg border border-border bg-transparent p-2" required />
                    </ActionForm>
                  </div>
                )}
              </details>
            );
          })}
          <div className="flex gap-3 pt-2">
            {page > 1 && <a className="text-brand" href={`?${new URLSearchParams({ ...(q ? { q } : {}), ...(role ? { role } : {}), page: String(page - 1) })}`}>→ السابق</a>}
            {page * PAGE < total && <a className="text-brand" href={`?${new URLSearchParams({ ...(q ? { q } : {}), ...(role ? { role } : {}), page: String(page + 1) })}`}>التالي ←</a>}
          </div>
        </section>
      </div>
    </DashShell>
  );
}
