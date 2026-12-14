"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { signInAction, resetPasswordAction } from "@/app/actions/auth";

type F = { identifier: string; password: string; remember: boolean };

export default function LoginPage() {
  const { register, handleSubmit, getValues } = useForm<F>();
  const [msg, setMsg] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [pending, start] = useTransition();

  const onSubmit = (v: F) =>
    start(async () => {
      setMsg(null);
      const r = await signInAction(v); // عند النجاح يحوّل الخادم المستخدم لصفحته
      if (r?.error) setMsg({ type: "error", text: r.error });
    });

  const forgot = () =>
    start(async () => {
      const id = getValues("identifier") ?? "";
      if (!id.includes("@")) return setMsg({ type: "error", text: "أدخل بريدك الإلكتروني في الخانة الأولى ثم اضغط نسيت كلمة المرور" });
      await resetPasswordAction(id);
      setMsg({ type: "ok", text: "إن كان البريد مسجّلًا فستصلك رسالة لاستعادة كلمة المرور." });
    });

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <h1 className="mb-6 text-3xl font-extrabold">تسجيل الدخول</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 rounded-2xl border border-border bg-surface p-6">
        <input {...register("identifier", { required: true })} placeholder="رقم الهاتف أو البريد الإلكتروني" className="w-full rounded-lg border border-border bg-transparent p-3" autoComplete="username" />
        <input {...register("password", { required: true })} type="password" placeholder="كلمة المرور" className="w-full rounded-lg border border-border bg-transparent p-3" autoComplete="current-password" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register("remember")} /> تذكرني</label>
        {msg && <p role="alert" className={msg.type === "error" ? "text-red-600" : "text-green-700"}>{msg.text}</p>}
        <button disabled={pending} className="w-full rounded-lg bg-brand p-3 font-bold text-white disabled:opacity-60">{pending ? "جارٍ الدخول..." : "دخول"}</button>
        <button type="button" onClick={forgot} className="text-sm text-brand">نسيت كلمة المرور؟</button>
      </form>
      <p className="mt-4 text-sm">ليس لديك حساب؟ <Link href="/register" className="font-bold text-brand">إنشاء حساب</Link></p>
    </main>
  );
}
