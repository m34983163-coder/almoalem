"use client";

/** حدّ أخطاء عام: لا يعرض تفاصيل تقنية للمستخدم. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">حدث خطأ غير متوقع</h1>
      <p className="text-muted">حاول مرة أخرى، وإن استمرت المشكلة تواصل مع الدعم الفني.</p>
      <button onClick={reset} className="rounded-xl bg-brand px-6 py-3 font-bold text-white">إعادة المحاولة</button>
    </main>
  );
}
