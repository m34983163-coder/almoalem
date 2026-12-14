import DashShell from "@/components/dash-shell";
import QuestionBank from "@/components/question-bank";
import { requireRole } from "@/lib/auth";
import { ADMIN_NAV } from "@/app/admin/nav";

export const metadata = { title: "بنك الأسئلة" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; difficulty?: string; subject?: string; page?: string }> }) {
  const me = await requireRole(["admin", "super_admin"]);
  return <DashShell title="لوحة الإدارة" name={me.full_name} items={ADMIN_NAV}><QuestionBank search={await searchParams} /></DashShell>;
}
