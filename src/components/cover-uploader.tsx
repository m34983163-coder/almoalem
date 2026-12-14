"use client";

import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { prepareCoverUpload } from "@/app/actions/courses";

/** اختيار صورة الغلاف ورفعها فورًا؛ الرابط الناتج يُرسل مع النموذج في الحقل coverUrl. */
export default function CoverUploader({ current }: { current?: string | null }) {
  const [url, setUrl] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true); setErr("");
    try {
      const prep = await prepareCoverUpload(file.type, file.size);
      if (prep.error || !prep.path || !prep.token || !prep.url) return setErr(prep.error ?? "تعذّر الرفع");
      const { error } = await createClient().storage.from("course-covers").uploadToSignedUrl(prep.path, prep.token, file, { contentType: file.type });
      if (error) return setErr("فشل الرفع: " + error.message);
      setUrl(prep.url);
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-bold">صورة الكورس</p>
      <input type="hidden" name="coverUrl" value={url} />
      <label className="flex h-40 cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-background text-muted">
        {url /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={url} alt="غلاف الكورس" className="h-full w-full object-cover" />
          : <span className="flex flex-col items-center gap-1 text-sm"><ImagePlus /> {busy ? "جارٍ الرفع..." : "اضغط لاختيار صورة"}</span>}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPick} disabled={busy} />
      </label>
      {url && <p className="text-xs text-muted">{busy ? "جارٍ الرفع..." : "اضغط على الصورة لتغييرها. لا تنس حفظ الكورس."}</p>}
      {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
    </div>
  );
}
