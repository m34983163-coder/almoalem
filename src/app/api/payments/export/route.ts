import { NextResponse } from "next/server";
import { getSessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toCsv } from "@/lib/csv";

/** سجل المدفوعات كملف CSV. للمديرين فقط (RLS يحميه أيضًا). */
export async function GET() {
  const me = await getSessionProfile();
  if (!me || !me.is_active || (me.role !== "admin" && me.role !== "super_admin")) return NextResponse.json({ error: "غير مسموح" }, { status: 403 });
  const db = await createClient();
  const { data, error } = await db.from("payments")
    .select("created_at,amount,currency,provider,provider_ref,status,student:profiles!payments_student_id_fkey(full_name,phone),verifier:profiles!payments_verified_by_fkey(full_name),courses(title)")
    .order("created_at", { ascending: false }).limit(5000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = (data ?? []).map((p: any) => [new Date(p.created_at).toISOString(), p.student?.full_name, p.student?.phone, p.courses?.title, p.amount, p.currency, p.provider ?? "", p.status, p.verifier?.full_name ?? ""]);
  return new NextResponse(toCsv(["التاريخ", "الطالب", "الهاتف", "الكورس", "المبلغ", "العملة", "الطريقة", "الحالة", "المستلم"], rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="payments.csv"', "Cache-Control": "no-store" },
  });
}
