import DashShell from "@/components/dash-shell";
import SupportCenter from "@/components/support-center";
import { requireRole } from "@/lib/auth";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "الدعم الفني" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string; status?: string }> }) {
  const me = await requireRole(["student"]);
  const { t, status } = await searchParams;
  return <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}><SupportCenter base="/student/support" userId={me.id} isAdmin={false} ticketId={t} statusFilter={status} /></DashShell>;
}
