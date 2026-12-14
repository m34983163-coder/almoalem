import DashShell from "@/components/dash-shell";
import NotificationsList from "@/components/notifications-list";
import { requireRole } from "@/lib/auth";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "الإشعارات" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole(["teacher"]);
  return <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}><NotificationsList userId={me.id} /></DashShell>;
}
