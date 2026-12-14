import { NextResponse } from "next/server";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { QuestionData } from "@/lib/validations/question";

/** تصدير بنك أسئلة المستخدم (المدرس: أسئلته، المدير: الكل) بنفس صيغة الاستيراد. */
export async function GET() {
  const me = await getSessionProfile();
  if (!me || !me.is_active || me.role === "student") return NextResponse.json({ error: "غير مسموح" }, { status: 403 });
  const db = await createClient();
  const { data: qs, error } = await db.from("questions").select("id,type,body,image_url,difficulty,marks").is("exam_id", null).is("deleted_at", null).order("created_at").limit(5000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const ids = (qs ?? []).map((q) => q.id);
  const [opts, keys] = ids.length
    ? await Promise.all([db.from("question_options").select("id,question_id,text,sort_order").in("question_id", ids).order("sort_order"), db.from("question_keys").select("*").in("question_id", ids)])
    : [{ data: [] as any[] }, { data: [] as any[] }];

  const out: QuestionData[] = (qs ?? []).map((q) => {
    const o = (opts.data ?? []).filter((x) => x.question_id === q.id);
    const k = (keys.data ?? []).find((x) => x.question_id === q.id);
    const item: QuestionData = { type: q.type, body: q.body, marks: Number(q.marks), difficulty: q.difficulty };
    if (q.image_url) item.imageUrl = q.image_url;
    if (k?.explanation) item.explanation = k.explanation;
    if (q.type === "mcq") { item.options = o.map((x) => x.text); item.correctIndex = Math.max(0, o.findIndex((x) => x.id === k?.correct_option_id)); }
    if (q.type === "true_false") item.correctBool = !!k?.correct_bool;
    if (q.type === "short_answer") item.correctText = k?.correct_text ?? [];
    return item;
  });
  return new NextResponse(JSON.stringify(out, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="question-bank.json"', "Cache-Control": "no-store" } });
}
