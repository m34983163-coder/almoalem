import DashShell from "@/components/dash-shell";
import ExamManager from "@/components/exam-manager";
import { requireRole } from "@/lib/auth";
import { TEACHER_NAV } from "@/app/admin/nav";

export const metadata = { title: "الامتحانات" };

export default async function Page() {
  const me = await requireRole(["teacher"]);
  return <DashShell title="لوحة المدرس" name={me.full_name} items={TEACHER_NAV}><ExamManager role="teacher" /></DashShell>;
}
