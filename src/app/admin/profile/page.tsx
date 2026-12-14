import DashShell from "@/components/dash-shell";
import ProfilePage from "@/components/profile-page";
import { requireRole } from "@/lib/auth";
import { ADMIN_NAV } from "@/app/admin/nav";

export const metadata = { title: "ملفي الشخصي" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole(["admin", "super_admin"]);
  return <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}><ProfilePage me={me} /></DashShell>;
}
