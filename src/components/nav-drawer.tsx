"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";

export type DrawerItem = { href: string; label: string; badge?: number };

/** زر الثلاث شرطات + قائمة جانبية تُفتح عند الطلب (لا تشغل مساحة من الشاشة). */
export default function NavDrawer({ items, name, phone, title }: { items: DrawerItem[]; name: string; phone?: string | null; title: string }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <button type="button" aria-label="فتح القائمة" aria-expanded={open} onClick={() => setOpen(true)} className="rounded-xl p-2 hover:bg-border/60"><Menu size={26} /></button>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="القائمة">
          <button type="button" aria-label="إغلاق" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 start-0 flex w-[82%] max-w-sm flex-col overflow-y-auto bg-surface p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-extrabold leading-snug">{name}</p>
                {phone && <p dir="ltr" className="text-start text-base font-bold">{phone}</p>}
              </div>
              <button type="button" aria-label="إغلاق القائمة" onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-border/60"><X size={22} /></button>
            </div>
            <p className="mb-2 rounded-xl border border-border px-4 py-3 text-sm text-muted">{title}</p>
            <nav className="flex-1">
              {items.map((i) => {
                const active = path === i.href;
                return (
                  <Link key={i.href} href={i.href} className={`flex items-center justify-between rounded-xl px-3 py-3 text-lg ${active ? "bg-brand/10 font-bold text-brand" : "hover:bg-border/50"}`}>
                    {i.label}
                    {!!i.badge && <span className="rounded-full bg-brand px-2 text-xs font-bold text-white" aria-label={`${i.badge} غير مقروء`}>{i.badge > 99 ? "99+" : i.badge}</span>}
                  </Link>
                );
              })}
            </nav>
            <form action={signOutAction} className="mt-3 border-t border-border pt-3">
              <button className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-lg hover:bg-border/50"><LogOut size={18} /> تسجيل الخروج</button>
            </form>
          </aside>
        </div>
      )}
    </>
  );
}
