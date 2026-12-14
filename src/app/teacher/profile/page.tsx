import DashShell from "@/components/dash-shell";
import ProfilePage from "@/components/profile-page";
import { requireRole } from "@/lib/auth";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "ملفي الشخصي" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole(["teacher"]);
  return <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}><ProfilePage me={me} /></DashShell>;
}
