import DashShell from "@/components/dash-shell";
import SupportCenter from "@/components/support-center";
import { requireRole } from "@/lib/auth";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "الدعم الفني" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string; status?: string }> }) {
  const me = await requireRole(["teacher"]);
  const { t, status } = await searchParams;
  return <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}><SupportCenter base="/teacher/support" userId={me.id} isAdmin={false} ticketId={t} statusFilter={status} /></DashShell>;
}
