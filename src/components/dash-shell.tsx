import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/settings";
import ThemeToggle from "@/components/theme-toggle";
import NavDrawer from "@/components/nav-drawer";

export type NavItem = { href: string; label: string; superOnly?: boolean };

/** إطار اللوحات: شريط علوي خفيف + قائمة منسدلة بثلاث شرطات. يعرض عدّاد الإشعارات ويخفي عناصر المدير العام عن غيره. */
export default async function DashShell({ title, name, items, children }: { title: string; name: string; items: NavItem[]; children: React.ReactNode }) {
  const me = await getSessionProfile();
  const s = await getSettings();
  let unread = 0;
  let phone: string | null = null;
  if (me) {
    const db = await createClient();
    const [{ count }, { data: prof }] = await Promise.all([
      db.from("notifications").select("*", { count: "exact", head: true }).eq("user_id", me.id).eq("is_read", false),
      db.from("profiles").select("phone").eq("id", me.id).maybeSingle(),
    ]);
    unread = count ?? 0;
    phone = prof?.phone ?? null;
  }
  const visible = items
    .filter((i) => !i.superOnly || me?.role === "super_admin")
    .map((i) => ({ href: i.href, label: i.label, badge: i.href.endsWith("/notifications") ? unread : undefined }));
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-1">
            <NavDrawer items={visible} name={name} phone={phone} title={title} />
            <ThemeToggle />
          </div>
          <Link href="/" className="flex items-center gap-2 text-lg font-extrabold">
            {s.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.logo_url} alt="" className="h-7 w-7 object-contain" /> : <GraduationCap className="text-brand" />} {s.site_name}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <p className="mb-5 text-sm text-muted">{title} · أهلًا، <span className="font-bold text-foreground">{name}</span></p>
        {children}
      </main>
    </div>
  );
}
