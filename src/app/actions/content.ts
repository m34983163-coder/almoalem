"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole, type SessionProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { lessonSchema, progressSchema, safeFileName, MAX_PDF_BYTES } from "@/lib/validations/lesson";
import { parseVideoUrl } from "@/lib/video";
import type { FormState } from "@/components/action-form";

const STAFF = ["teacher", "admin", "super_admin"] as const;
const BUCKET = "course-files";
const uuid = z.string().uuid();

function refresh(courseId?: string) {
  revalidatePath("/teacher/courses/" + (courseId ?? ""));
  revalidatePath("/admin/courses/" + (courseId ?? ""));
  revalidatePath("/student/courses", "layout");
}

/** المدرس يدير كورساته فقط، والمدير أي كورس. (RLS يفرض ذلك أيضًا في قاعدة البيانات.) */
async function assertCanManage(me: SessionProfile, courseId: string) {
  const db = await createClient();
  const { data } = await db.from("courses").select("id,teacher_id").eq("id", courseId).is("deleted_at", null).maybeSingle();
  if (!data) return false;
  return me.role !== "teacher" || data.teacher_id === me.id;
}

export async function addSection(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole([...STAFF]);
  const courseId = uuid.safeParse(fd.get("courseId")), title = z.string().trim().min(2, "عنوان الوحدة مطلوب").max(120).safeParse(fd.get("title"));
  if (!courseId.success) return { error: "طلب غير صحيح" };
  if (!title.success) return { error: title.error.issues[0].message };
  if (!(await assertCanManage(me, courseId.data))) return { error: "غير مسموح" };
  const db = await createClient();
  const { count } = await db.from("course_sections").select("*", { count: "exact", head: true }).eq("course_id", courseId.data);
  const { error } = await db.from("course_sections").insert({ course_id: courseId.data, title: title.data, sort_order: (count ?? 0) + 1 });
  if (error) return { error: error.message };
  refresh(courseId.data);
  return { ok: "تمت إضافة الوحدة" };
}

export async function saveLesson(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole([...STAFF]);
  const parsed = lessonSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" };
  const l = parsed.data;
  if (!(await assertCanManage(me, l.courseId))) return { error: "غير مسموح" };
  const db = await createClient();

  const row = {
    title: l.title, description: l.description ?? null, section_id: l.sectionId ?? null,
    duration_seconds: l.durationMinutes != null ? l.durationMinutes * 60 : null, is_free_preview: l.isFreePreview,
  };
  let lessonId = l.id;
  if (lessonId) {
    const { data, error } = await db.from("lessons").update(row).eq("id", lessonId).eq("course_id", l.courseId).select("id");
    if (error) return { error: error.message };
    if (!data?.length) return { error: "غير مسموح بتعديل هذا الدرس" };
  } else {
    const { count } = await db.from("lessons").select("*", { count: "exact", head: true }).eq("course_id", l.courseId);
    const { data, error } = await db.from("lessons").insert({ ...row, course_id: l.courseId, sort_order: (count ?? 0) + 1 }).select("id").single();
    if (error) return { error: error.message };
    lessonId = data.id;
  }

  if (l.videoUrl) {
    const v = parseVideoUrl(l.videoUrl)!; // تم التحقق في Zod
    const { error } = await db.from("lesson_media").upsert({ lesson_id: lessonId, video_provider: v.provider, video_ref: v.ref });
    if (error) return { error: error.message };
  } else if (l.id) {
    await db.from("lesson_media").delete().eq("lesson_id", lessonId!);
  }
  refresh(l.courseId);
  return { ok: l.id ? "تم حفظ الدرس" : "تمت إضافة الدرس" };
}

export async function deleteLesson(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { data, error } = await db.from("lessons").update({ deleted_at: new Date().toISOString() }).eq("id", id.data).select("course_id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "غير مسموح" };
  refresh(data[0].course_id);
  return { ok: "تم حذف الدرس" };
}

/** إعادة الترتيب: يبدّل الدرس مع جاره ثم يعيد ترقيم الدروس بالتسلسل. */
export async function moveLesson(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const id = uuid.safeParse(fd.get("id")), dir = fd.get("dir") === "up" ? -1 : 1;
  if (!id.success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { data: cur } = await db.from("lessons").select("course_id").eq("id", id.data).maybeSingle();
  if (!cur) return { error: "غير مسموح" };
  const { data: list } = await db.from("lessons").select("id").eq("course_id", cur.course_id).is("deleted_at", null).order("sort_order").order("created_at");
  const ids = (list ?? []).map((x) => x.id);
  const i = ids.indexOf(id.data), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return {};
  [ids[i], ids[j]] = [ids[j], ids[i]];
  for (let k = 0; k < ids.length; k++) {
    const { error } = await db.from("lessons").update({ sort_order: k + 1 }).eq("id", ids[k]);
    if (error) return { error: error.message };
  }
  refresh(cur.course_id);
  return {};
}

// ===== ملفات PDF: رفع مباشر من المتصفح برابط موقّع يصدره الخادم بعد التحقق =====
export async function prepareUpload(courseId: string, fileName: string, size: number, mime: string): Promise<{ error?: string; path?: string; token?: string }> {
  const me = await requireRole([...STAFF]);
  if (!uuid.safeParse(courseId).success) return { error: "طلب غير صحيح" };
  if (mime !== "application/pdf" || !/\.pdf$/i.test(fileName)) return { error: "المسموح به ملفات PDF فقط" };
  if (size <= 0 || size > MAX_PDF_BYTES) return { error: "الحد الأقصى لحجم الملف 50 ميجابايت" };
  if (!(await assertCanManage(me, courseId))) return { error: "غير مسموح" };
  const path = `${courseId}/${randomUUID()}-${safeFileName(fileName)}`;
  const { data, error } = await createAdminClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: "تعذّر تجهيز الرفع. تأكد من تشغيل الترحيل 0004 في Supabase." };
  return { path, token: data.token };
}

export async function registerAttachment(courseId: string, lessonId: string, title: string, path: string, isFree: boolean): Promise<FormState> {
  const me = await requireRole([...STAFF]);
  if (!uuid.safeParse(courseId).success || !uuid.safeParse(lessonId).success) return { error: "طلب غير صحيح" };
  if (!path.startsWith(courseId + "/") || path.includes("..")) return { error: "مسار غير صالح" };
  const t = z.string().trim().min(2).max(150).safeParse(title);
  if (!t.success) return { error: "عنوان الملف مطلوب" };
  if (!(await assertCanManage(me, courseId))) return { error: "غير مسموح" };
  const db = await createClient();
  const { error } = await db.from("lesson_attachments").insert({ course_id: courseId, lesson_id: lessonId, title: t.data, storage_path: path, is_free: isFree });
  if (error) return { error: error.message };
  refresh(courseId);
  return { ok: "تم رفع الملف" };
}

export async function deleteAttachment(_: FormState, fd: FormData): Promise<FormState> {
  await requireRole([...STAFF]);
  const id = uuid.safeParse(fd.get("id"));
  if (!id.success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { data } = await db.from("lesson_attachments").select("course_id,storage_path").eq("id", id.data).maybeSingle();
  const { data: del, error } = await db.from("lesson_attachments").delete().eq("id", id.data).select("id");
  if (error || !del?.length || !data) return { error: "غير مسموح" };
  await createAdminClient().storage.from(BUCKET).remove([data.storage_path]);
  refresh(data.course_id);
  return { ok: "تم حذف الملف" };
}

/** رابط تحميل مؤقت (60 ثانية). الصلاحية تُفحص بقراءة الصف عبر RLS بجلسة المستخدم. */
export async function getAttachmentUrl(attachmentId: string): Promise<{ url?: string; error?: string }> {
  if (!uuid.safeParse(attachmentId).success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { data } = await db.from("lesson_attachments").select("storage_path,title").eq("id", attachmentId).maybeSingle();
  if (!data) return { error: "لا تملك صلاحية هذا الملف" };
  const { data: signed, error } = await createAdminClient().storage.from(BUCKET).createSignedUrl(data.storage_path, 60, { download: false });
  if (error || !signed) return { error: "تعذّر إنشاء الرابط" };
  return { url: signed.signedUrl };
}

// ===== الطالب: التقدم والتسجيل المجاني =====
export async function saveProgress(input: unknown): Promise<{ ok: boolean }> {
  const me = await requireRole(["student"]);
  const p = progressSchema.safeParse(input);
  if (!p.success) return { ok: false };
  const db = await createClient();
  const { data: old } = await db.from("lesson_progress").select("completed").eq("student_id", me.id).eq("lesson_id", p.data.lessonId).maybeSingle();
  // RLS يرفض الحفظ إن لم يكن للطالب حق الوصول للدرس
  const { error } = await db.from("lesson_progress").upsert({
    student_id: me.id, lesson_id: p.data.lessonId, last_position_seconds: p.data.position,
    watched_seconds: p.data.watched, completed: p.data.completed || !!old?.completed, updated_at: new Date().toISOString(),
  });
  return { ok: !error };
}

export async function enrollFree(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireRole(["student"]);
  const id = uuid.safeParse(fd.get("courseId"));
  if (!id.success) return { error: "طلب غير صحيح" };
  const db = await createClient();
  const { error } = await db.from("enrollments").insert({ student_id: me.id, course_id: id.data, source: "free" });
  if (error && error.code !== "23505") return { error: "هذا الكورس غير مجاني. تواصل مع الإدارة لتفعيله." };
  revalidatePath("/student/courses");
  redirect(`/student/courses/${id.data}`); // يدخل الطالب الكورس مباشرة بعد التسجيل (أو إن كان مسجلًا من قبل)
}
