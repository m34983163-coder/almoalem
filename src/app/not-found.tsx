import Link from "next/link";

export const metadata = { title: "الصفحة غير موجودة" };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-6xl font-extrabold text-brand">404</p>
      <h1 className="text-2xl font-bold">الصفحة غير موجودة</h1>
      <p className="text-muted">قد يكون الرابط خاطئًا أو أن المحتوى لم يعد متاحًا.</p>
      <Link href="/" className="rounded-xl bg-brand px-6 py-3 font-bold text-white">العودة للرئيسية</Link>
    </main>
  );
}
