import DashShell from "@/components/dash-shell";
import ExamDetail from "@/components/exam-detail";
import { requireRole } from "@/lib/auth";
import { ADMIN_NAV } from "@/app/admin/nav";

export const metadata = { title: "أسئلة الامتحان" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole(["admin", "super_admin"]);
  const { id } = await params;
  return <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}><ExamDetail examId={id} /></DashShell>;
}
