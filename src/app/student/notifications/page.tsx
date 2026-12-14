import DashShell from "@/components/dash-shell";
import NotificationsList from "@/components/notifications-list";
import { requireRole } from "@/lib/auth";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "الإشعارات" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole(["student"]);
  return <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}><NotificationsList userId={me.id} /></DashShell>;
}
