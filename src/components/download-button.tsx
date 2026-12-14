"use client";

import { useState } from "react";
import { getAttachmentUrl } from "@/app/actions/content";

export default function DownloadButton({ id, title }: { id: string; title: string }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <span>
      <button disabled={busy} onClick={async () => {
        setBusy(true); setErr("");
        const r = await getAttachmentUrl(id); // رابط موقّع يعيش 60 ثانية بعد فحص الصلاحية
        setBusy(false);
        if (r.url) window.open(r.url, "_blank", "noopener"); else setErr(r.error ?? "تعذّر الفتح");
      }} className="text-brand underline disabled:opacity-60">{title}</button>
      {err && <span role="alert" className="ms-2 text-sm text-red-600">{err}</span>}
    </span>
  );
}
