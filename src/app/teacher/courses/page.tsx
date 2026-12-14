import DashShell from "@/components/dash-shell";
import CourseManager from "@/components/course-manager";
import { requireRole } from "@/lib/auth";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "كورساتي" };

export default async function TeacherCourses() {
  const me = await requireRole(["teacher"]);
  return (
    <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}>
      <CourseManager role="teacher" userId={me.id} />
    </DashShell>
  );
}
