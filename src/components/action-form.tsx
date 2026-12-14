"use client";

import { useActionState } from "react";

export type FormState = { ok?: string; error?: string } | null;

/** نموذج عام: يعرض أخطاء ونجاح الإجراء على الخادم ويعطّل الزر أثناء الحفظ. */
export default function ActionForm({ action, submit, className, danger, children }: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  submit: string; className?: string; danger?: boolean; children?: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className={className ?? "space-y-3"}>
      {children}
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p className="text-sm text-green-700">{state.ok}</p>}
      <button disabled={pending} className={`rounded-lg px-4 py-2 font-bold text-white disabled:opacity-60 ${danger ? "bg-red-600" : "bg-brand"}`}>
        {pending ? "..." : submit}
      </button>
    </form>
  );
}
