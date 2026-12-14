import DashShell from "@/components/dash-shell";
import ProfilePage from "@/components/profile-page";
import { requireRole } from "@/lib/auth";
import { STUDENT_NAV } from "../nav";

export const metadata = { title: "ملفي الشخصي" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireRole(["student"]);
  return <DashShell title="لوحة الطالب" name={me.full_name} items={STUDENT_NAV}><ProfilePage me={me} /></DashShell>;
}
