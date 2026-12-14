import DashShell from "@/components/dash-shell";
import CourseManager from "@/components/course-manager";
import { requireRole } from "@/lib/auth";
import { ADMIN_NAV } from "../nav";

export const metadata = { title: "إدارة الكورسات" };

export default async function AdminCourses() {
  const me = await requireRole(["admin", "super_admin"]);
  return (
    <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}>
      <CourseManager role="admin" userId={me.id} />
    </DashShell>
  );
}
