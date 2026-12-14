import DashShell from "@/components/dash-shell";
import CourseContent from "@/components/course-content";
import { requireRole } from "@/lib/auth";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "محتوى الكورس" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole(["teacher"]);
  const { id } = await params;
  return <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}><CourseContent courseId={id} /></DashShell>;
}
