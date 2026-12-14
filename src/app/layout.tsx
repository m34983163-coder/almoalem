import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import { getSettings } from "@/lib/settings";
import "./globals.css";

const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  return {
    ...(base ? { metadataBase: new URL(base) } : {}),
    title: { default: `${s.site_name} | ${s.site_tagline}`, template: `%s | ${s.site_name}` },
    description: s.description,
    openGraph: { title: s.site_name, description: s.site_tagline, locale: "ar_EG", type: "website", ...(s.logo_url ? { images: [s.logo_url] } : {}) },
  };
}

// يضبط الوضع قبل أول رسم لتفادي الوميض. النص ثابت ولا يحتوي أي مدخلات مستخدم.
const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { colors } = await getSettings(); // الألوان مُتحقَّق منها كـ #RRGGBB فلا حقن ممكن
  const css = `:root{--navy:${colors.navy};--brand:${colors.brand};--gold:${colors.gold}}`;
  return (
    <html lang="ar" dir="rtl" className={cairo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
