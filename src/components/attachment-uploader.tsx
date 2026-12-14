"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { prepareUpload, registerAttachment } from "@/app/actions/content";

const input = "w-full rounded-lg border border-border bg-transparent p-2";

export default function AttachmentUploader({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const [msg, setMsg] = useState<{ t: "e" | "o"; s: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file") as File | null;
    const title = String(fd.get("title") ?? "");
    if (!file || !file.size) return setMsg({ t: "e", s: "اختر ملف PDF" });
    setBusy(true); setMsg(null);
    try {
      const prep = await prepareUpload(courseId, file.name, file.size, file.type); // يتحقق الخادم من النوع والحجم والصلاحية
      if (prep.error || !prep.path || !prep.token) return setMsg({ t: "e", s: prep.error ?? "تعذّر الرفع" });
      const { error } = await createClient().storage.from("course-files").uploadToSignedUrl(prep.path, prep.token, file, { contentType: "application/pdf" });
      if (error) return setMsg({ t: "e", s: "فشل الرفع: " + error.message });
      const r = await registerAttachment(courseId, lessonId, title || file.name, prep.path, fd.get("isFree") === "on");
      if (r?.error) return setMsg({ t: "e", s: r.error });
      setMsg({ t: "o", s: "تم رفع الملف" });
      form.reset();
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={onSubmit} className="mt-2 space-y-2 rounded-xl border border-dashed border-border p-3">
      <p className="text-sm font-bold">رفع ملف PDF</p>
      <input name="title" placeholder="عنوان الملف" className={input} />
      <input name="file" type="file" accept="application/pdf" className={input} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFree" /> ملف مجاني لغير المشتركين</label>
      {msg && <p role="alert" className={msg.t === "e" ? "text-sm text-red-600" : "text-sm text-green-700"}>{msg.s}</p>}
      <button disabled={busy} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{busy ? "جارٍ الرفع..." : "رفع"}</button>
    </form>
  );
}
