import DashShell from "@/components/dash-shell";
import ExamManager from "@/components/exam-manager";
import { requireRole } from "@/lib/auth";
import { ADMIN_NAV } from "@/app/admin/nav";

export const metadata = { title: "الامتحانات" };

export default async function Page() {
  const me = await requireRole(["admin", "super_admin"]);
  return <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}><ExamManager role="admin" /></DashShell>;
}
