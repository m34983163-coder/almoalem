import ActionForm from "@/components/action-form";
import { updateProfileAction, changePasswordAction } from "@/app/actions/profile";
import { createClient } from "@/lib/supabase/server";
import type { SessionProfile } from "@/lib/auth";

const input = "w-full rounded-lg border border-border bg-surface px-3 py-2";

/** نموذج الملف الشخصي المشترك بين الطالب والمدرس والمدير. */
export default async function ProfilePage({ me }: { me: SessionProfile }) {
  const db = await createClient();
  const { data: prof } = await db.from("profiles").select("phone,email").eq("id", me.id).single();
  const student = me.role === "student" ? (await db.from("students").select("grade_id,governorate").eq("profile_id", me.id).single()).data : null;
  const grades = me.role === "student" ? (await db.from("grades").select("id,name").order("sort_order")).data ?? [] : [];
  const teacher = me.role === "teacher" ? (await db.from("teachers").select("bio").eq("profile_id", me.id).single()).data : null;
  return (
    <div className="grid max-w-3xl gap-8">
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-xl font-bold">بياناتي</h2>
        <p className="mb-4 text-sm text-muted">رقم الهاتف: <bdi>{prof?.phone ?? "—"}</bdi> (لتغييره تواصل مع الدعم)</p>
        <ActionForm action={updateProfileAction} submit="حفظ">
          <label className="block"><span className="mb-1 block text-sm">الاسم الكامل</span><input name="fullName" defaultValue={me.full_name} required className={input} /></label>
          {me.role === "student" && (<>
            <label className="block"><span className="mb-1 block text-sm">الصف</span>
              <select name="gradeId" defaultValue={student?.grade_id ?? ""} className={input}>
                <option value="">—</option>{grades.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select></label>
            <label className="block"><span className="mb-1 block text-sm">المحافظة</span><input name="governorate" defaultValue={student?.governorate ?? ""} className={input} /></label>
          </>)}
          {me.role === "teacher" && <label className="block"><span className="mb-1 block text-sm">نبذة عنك (تظهر في الصفحة الرئيسية)</span><textarea name="bio" rows={4} maxLength={600} defaultValue={teacher?.bio ?? ""} className={input} /></label>}
        </ActionForm>
      </section>
      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="mb-4 text-xl font-bold">تغيير كلمة المرور</h2>
        <ActionForm action={changePasswordAction} submit="تغيير">
          <input type="password" name="password" autoComplete="new-password" placeholder="كلمة المرور الجديدة" required minLength={8} className={input} />
          <input type="password" name="confirm" autoComplete="new-password" placeholder="تأكيد كلمة المرور" required minLength={8} className={input} />
        </ActionForm>
      </section>
    </div>
  );
}
