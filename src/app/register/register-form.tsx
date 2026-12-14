"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { studentSignUpSchema, type StudentSignUpInput } from "@/lib/validations/auth";
import { signUpAction } from "@/app/actions/auth";

const input = "w-full rounded-lg border border-border bg-transparent p-3";

export default function RegisterForm({ grades, emailRequired }: { grades: { id: string; name: string }[]; emailRequired: boolean }) {
  const { register, handleSubmit, formState: { errors } } = useForm<StudentSignUpInput>({
    resolver: zodResolver(studentSignUpSchema) as never,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const onSubmit = (v: StudentSignUpInput) =>
    start(async () => {
      setError(null);
      const r = await signUpAction(v); // يتحقق الخادم من جديد ثم يحوّل للوحة الطالب
      if (r?.error) setError(r.error);
    });

  const err = (k: keyof StudentSignUpInput) => errors[k] && <p className="mt-1 text-sm text-red-600">{String(errors[k]?.message)}</p>;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 rounded-2xl border border-border bg-surface p-6" noValidate>
      <div><input {...register("fullName")} placeholder="الاسم الكامل" className={input} />{err("fullName")}</div>
      <div><input {...register("phone")} placeholder="رقم الهاتف (01XXXXXXXXX)" inputMode="tel" className={input} />{err("phone")}</div>
      <div><input {...register("email")} placeholder={emailRequired ? "البريد الإلكتروني" : "البريد الإلكتروني (اختياري)"} type="email" required={emailRequired} className={input} />{err("email")}</div>
      <div><input {...register("governorate")} placeholder="المحافظة" className={input} />{err("governorate")}</div>
      <div>
        <select {...register("gradeId")} className={input} defaultValue="">
          <option value="" disabled>اختر الصف الدراسي</option>
          {grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>{err("gradeId")}
      </div>
      <div><input {...register("password")} type="password" placeholder="كلمة المرور" className={input} autoComplete="new-password" />{err("password")}</div>
      <div><input {...register("confirmPassword")} type="password" placeholder="تأكيد كلمة المرور" className={input} autoComplete="new-password" />{err("confirmPassword")}</div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register("acceptTerms")} /> أوافق على الشروط والأحكام</label>
      {err("acceptTerms")}
      {error && <p role="alert" className="text-red-600">{error}</p>}
      <button disabled={pending} className="w-full rounded-lg bg-brand p-3 font-bold text-white disabled:opacity-60">{pending ? "جارٍ الإنشاء..." : "إنشاء الحساب"}</button>
      <p className="text-sm">لديك حساب؟ <Link href="/login" className="font-bold text-brand">تسجيل الدخول</Link></p>
    </form>
  );
}
