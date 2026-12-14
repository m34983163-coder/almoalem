import DashShell from "@/components/dash-shell";
import SupportCenter from "@/components/support-center";
import { requireRole } from "@/lib/auth";
import { ADMIN_NAV } from "../nav";

export const metadata = { title: "الدعم الفني" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ t?: string; status?: string }> }) {
  const me = await requireRole(["admin", "super_admin"]);
  const { t, status } = await searchParams;
  return <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}><SupportCenter base="/admin/support" userId={me.id} isAdmin={true} ticketId={t} statusFilter={status} /></DashShell>;
}
