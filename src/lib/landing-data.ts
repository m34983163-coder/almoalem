import { createPublicClient } from "@/lib/supabase/public";

export type Stage = { id: string; name: string };
export type Subject = { id: string; name: string };
export type CourseCard = { id: string; title: string; cover_url: string | null; price: number; is_free: boolean; teacher_name: string | null; subject_name: string | null };
export type TeacherCard = { id: string; full_name: string; avatar_url: string | null; bio: string | null };

/** كل بيانات الصفحة الرئيسية تأتي من قاعدة البيانات عبر عميل عام (بلا جلسة) ليعمل التخزين المؤقت. */
export async function getLandingData(courseLimit: number) {
  const db = createPublicClient();
  const [stages, subjects, courses, teachers] = await Promise.all([
    db.from("academic_stages").select("id,name").eq("is_active", true).is("deleted_at", null).order("sort_order"),
    db.from("subjects").select("id,name").eq("is_active", true).is("deleted_at", null).order("name").limit(24),
    db.from("public_courses").select("id,title,cover_url,price,is_free,teacher_name,subject_name").limit(courseLimit),
    db.from("public_teachers").select("id,full_name,avatar_url,bio").eq("is_featured", true).limit(8),
  ]);
  return {
    stages: (stages.data ?? []) as Stage[],
    subjects: (subjects.data ?? []) as Subject[],
    courses: (courses.data ?? []) as CourseCard[],
    teachers: (teachers.data ?? []) as TeacherCard[],
    error: [stages, subjects, courses, teachers].find((r) => r.error)?.error?.message ?? null,
  };
}
