import Link from "next/link";
import { GraduationCap, LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import ThemeToggle from "@/components/theme-toggle";

export type NavItem = { href: string; label: string; superOnly?: boolean };

/** إطار مشترك للوحات. يعرض عدّاد الإشعارات غير المقروءة ويخفي عناصر المدير العام عن غيره. */
export default async function DashShell({ title, name, items, children }: { title: string; name: string; items: NavItem[]; children: React.ReactNode }) {
  const me = await getSessionProfile();
  let unread = 0;
  if (me) {
    const db = await createClient();
    const { count } = await db.from("notifications").select("*", { count: "exact", head: true }).eq("user_id", me.id).eq("is_read", false);
    unread = count ?? 0;
  }
  const visible = items.filter((i) => !i.superOnly || me?.role === "super_admin");
  return (
    <div className="min-h-screen md:grid md:grid-cols-[250px_1fr]">
      <aside className="bg-navy p-5 text-white">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-xl font-extrabold"><GraduationCap className="text-gold" /> المُعَلِّم</Link>
          <ThemeToggle />
        </div>
        <p className="mb-4 text-sm text-white/70">{title}</p>
        <nav className="space-y-1">
          {visible.map((i) => (
            <Link key={i.href} href={i.href} className="flex items-center justify-between rounded-lg px-3 py-2 hover:bg-white/10">
              {i.label}
              {i.href.endsWith("/notifications") && unread > 0 && <span className="rounded-full bg-gold px-2 text-xs font-bold text-navy" aria-label={`${unread} غير مقروء`}>{unread > 99 ? "99+" : unread}</span>}
            </Link>
          ))}
        </nav>
        <form action={signOutAction} className="mt-6"><button className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/10"><LogOut size={16} /> تسجيل الخروج</button></form>
      </aside>
      <main className="p-5 md:p-8"><h1 className="mb-6 text-2xl font-extrabold">أهلًا، {name}</h1>{children}</main>
    </div>
  );
}
