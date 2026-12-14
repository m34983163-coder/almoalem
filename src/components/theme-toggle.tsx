"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

/** تبديل الوضع الداكن/الفاتح. الاختيار يُحفظ في المتصفح، والافتراضي حسب إعداد الجهاز. */
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  return (
    <button type="button" aria-label={dark ? "الوضع الفاتح" : "الوضع الداكن"} className="rounded-lg p-2 hover:bg-border/60"
      onClick={() => {
        const next = !dark; setDark(next);
        document.documentElement.classList.toggle("dark", next);
        try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* التخزين غير متاح */ }
      }}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
