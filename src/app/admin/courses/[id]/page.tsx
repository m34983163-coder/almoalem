import DashShell from "@/components/dash-shell";
import CourseContent from "@/components/course-content";
import { requireRole } from "@/lib/auth";
import { ADMIN_NAV } from "@/app/admin/nav";

export const metadata = { title: "محتوى الكورس" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole(["admin", "super_admin"]);
  const { id } = await params;
  return <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}><CourseContent courseId={id} /></DashShell>;
}
