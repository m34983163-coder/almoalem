"use client";

import { useState } from "react";
import ActionForm from "@/components/action-form";
import { sendAnnouncementAction } from "@/app/actions/support";

type Opt = { id: string; name: string };
const input = "w-full rounded-lg border border-border bg-transparent p-2";

/** المدرس: كورساته فقط. المدير: الجميع أو كورس أو صف أو مادة. */
export default function AnnouncementForm({ courses, grades, subjects, isAdmin }: { courses: Opt[]; grades: Opt[]; subjects: Opt[]; isAdmin: boolean }) {
  const [scope, setScope] = useState(isAdmin ? "all" : "course");
  const options = scope === "course" ? courses : scope === "grade" ? grades : scope === "subject" ? subjects : [];
  return (
    <ActionForm action={sendAnnouncementAction} submit="إرسال الإعلان" key={scope}>
      <input name="title" placeholder="عنوان الإعلان" className={input} required maxLength={150} />
      <textarea name="body" placeholder="نص الإعلان" rows={4} className={input} required maxLength={2000} />
      {isAdmin ? (
        <select name="scope" value={scope} onChange={(e) => setScope(e.target.value)} className={input}>
          <option value="all">كل الطلاب</option><option value="course">طلاب كورس</option><option value="grade">طلاب صف</option><option value="subject">طلاب مادة</option>
        </select>
      ) : <input type="hidden" name="scope" value="course" />}
      {scope !== "all" && (
        <select name="targetId" defaultValue="" className={input} required>
          <option value="" disabled>اختر</option>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}
    </ActionForm>
  );
}
