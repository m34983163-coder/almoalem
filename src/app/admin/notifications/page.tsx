import DashShell from "@/components/dash-shell";
import NotificationsList from "@/components/notifications-list";
import { requireRole } from "@/lib/auth";
import { ADMIN_NAV } from "../nav";

export const metadata = { title: "الإشعارات" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole(["admin", "super_admin"]);
  return <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}><NotificationsList userId={me.id} canRunScheduled /></DashShell>;
}
