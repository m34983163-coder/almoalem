import DashShell from "@/components/dash-shell";
import AnnouncementsPage from "@/components/announcements-page";
import { requireRole } from "@/lib/auth";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "الإعلانات" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole(["teacher"]);
  return <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}><AnnouncementsPage userId={me.id} isAdmin={false} /></DashShell>;
}
