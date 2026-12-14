-- المُعَلِّم: RLS + دوال الامتحانات والدفع. قابل لإعادة التنفيذ.

-- حذف كل السياسات القديمة ثم إعادة إنشائها
do $$ declare r record; begin
  for r in select schemaname, tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

do $$ declare t text; begin
  foreach t in array array['academic_stages','grades','subjects','grade_subjects','profiles','students','teachers',
    'courses','course_sections','lessons','lesson_media','lesson_attachments','enrollments','payments','subscriptions',
    'exams','questions','question_options','question_keys','exam_attempts','student_answers','exam_results',
    'lesson_progress','announcements','notifications','support_tickets','support_messages','platform_settings','audit_logs'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- ===== الهيكل الدراسي: قراءة عامة، كتابة للمدير =====
create policy stages_read on academic_stages for select using ((is_active and deleted_at is null) or is_admin());
create policy stages_write on academic_stages for all using (is_admin()) with check (is_admin());
create policy grades_read on grades for select using ((is_active and deleted_at is null) or is_admin());
create policy grades_write on grades for all using (is_admin()) with check (is_admin());
create policy subjects_read on subjects for select using ((is_active and deleted_at is null) or is_admin());
create policy subjects_write on subjects for all using (is_admin()) with check (is_admin());
create policy gs_read on grade_subjects for select using (true);
create policy gs_write on grade_subjects for all using (is_admin()) with check (is_admin());

-- ===== الحسابات =====
create policy profiles_self on profiles for select to authenticated using (id = auth.uid());
create policy profiles_admin on profiles for select to authenticated using (is_admin());
create policy profiles_teacher_sees_students on profiles for select to authenticated using (
  auth_role() = 'teacher' and exists (
    select 1 from enrollments e join courses c on c.id = e.course_id
    where e.student_id = profiles.id and c.teacher_id = auth.uid()));
create policy profiles_update_self on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on profiles for update to authenticated using (is_admin()) with check (is_admin());

create policy students_self on students for select to authenticated using (profile_id = auth.uid() or is_admin());
create policy students_teacher on students for select to authenticated using (
  auth_role() = 'teacher' and exists (
    select 1 from enrollments e join courses c on c.id = e.course_id
    where e.student_id = students.profile_id and c.teacher_id = auth.uid()));
create policy students_update_self on students for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy students_admin on students for all to authenticated using (is_admin()) with check (is_admin());

create policy teachers_read on teachers for select using (true);
create policy teachers_update_self on teachers for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy teachers_admin on teachers for all to authenticated using (is_admin()) with check (is_admin());

-- ===== الكورسات والدروس =====
create policy courses_read on courses for select to authenticated using (
  (is_published and deleted_at is null) or teacher_id = auth.uid() or is_admin());
create policy courses_insert on courses for insert to authenticated with check (
  (auth_role() = 'teacher' and teacher_id = auth.uid()) or is_admin());
create policy courses_update on courses for update to authenticated using (owns_course(id) or is_admin())
  with check ((auth_role() = 'teacher' and teacher_id = auth.uid()) or is_admin());
create policy courses_delete on courses for delete to authenticated using (owns_course(id) or is_admin());

create policy sections_read on course_sections for select to authenticated using (course_visible(course_id));
create policy sections_write on course_sections for all to authenticated using (owns_course(course_id) or is_admin())
  with check (owns_course(course_id) or is_admin());

create policy lessons_read on lessons for select to authenticated using ((deleted_at is null and course_visible(course_id)) or owns_course(course_id) or is_admin());
create policy lessons_write on lessons for all to authenticated using (owns_course(course_id) or is_admin())
  with check (owns_course(course_id) or is_admin());

create policy media_read on lesson_media for select to authenticated using (
  exists (select 1 from lessons l where l.id = lesson_media.lesson_id and (
    has_course_access(l.course_id)
    or (l.is_free_preview and course_visible(l.course_id) and auth_role() is not null))));
create policy media_write on lesson_media for all to authenticated using (
  exists (select 1 from lessons l where l.id = lesson_media.lesson_id and (owns_course(l.course_id) or is_admin())))
  with check (exists (select 1 from lessons l where l.id = lesson_media.lesson_id and (owns_course(l.course_id) or is_admin())));

create policy attach_read on lesson_attachments for select to authenticated using (
  has_course_access(course_id) or (is_free and course_visible(course_id) and auth_role() is not null));
create policy attach_write on lesson_attachments for all to authenticated using (owns_course(course_id) or is_admin())
  with check (owns_course(course_id) or is_admin());

-- ===== التسجيل والمدفوعات =====
create policy enroll_read on enrollments for select to authenticated using (student_id = auth.uid() or owns_course(course_id) or is_admin());
create policy enroll_free_self on enrollments for insert to authenticated with check (
  student_id = auth.uid() and source = 'free' and granted_by is null and auth_role() = 'student'
  and exists (select 1 from courses c where c.id = course_id and c.is_free and c.is_published and c.deleted_at is null));
create policy enroll_admin on enrollments for all to authenticated using (is_admin()) with check (is_admin());

create policy pay_read on payments for select to authenticated using (student_id = auth.uid() or is_admin());
create policy sub_read on subscriptions for select to authenticated using (student_id = auth.uid() or is_admin());
create policy sub_admin on subscriptions for all to authenticated using (is_admin()) with check (is_admin());

-- ===== الامتحانات =====
create policy exams_read on exams for select to authenticated using (
  (deleted_at is null and is_published and has_course_access(course_id)) or owns_course(course_id) or is_admin());
create policy exams_write on exams for all to authenticated using (owns_course(course_id) or is_admin())
  with check (owns_course(course_id) or is_admin());

create policy questions_read on questions for select to authenticated using (
  owner_id = auth.uid() or is_admin() or owns_course(exam_course(exam_id))
  or exists (select 1 from exam_attempts a where a.exam_id = questions.exam_id and a.student_id = auth.uid()));
create policy questions_write on questions for all to authenticated using (
  is_admin() or (auth_role() = 'teacher' and owner_id = auth.uid()))
  with check (is_admin() or (auth_role() = 'teacher' and owner_id = auth.uid()
    and (exam_id is null or owns_course(exam_course(exam_id)))));

create policy options_read on question_options for select to authenticated using (
  exists (select 1 from questions q where q.id = question_options.question_id));
create policy options_write on question_options for all to authenticated using (
  exists (select 1 from questions q where q.id = question_options.question_id and (is_admin() or q.owner_id = auth.uid())))
  with check (exists (select 1 from questions q where q.id = question_options.question_id and (is_admin() or q.owner_id = auth.uid())));

-- مفتاح الإجابة: المالك/المدير، أو الطالب بعد التسليم إذا سمح الامتحان بإظهار الإجابات
create policy keys_read on question_keys for select to authenticated using (
  exists (select 1 from questions q where q.id = question_keys.question_id and (is_admin() or q.owner_id = auth.uid()))
  or exists (select 1 from questions q join exams e on e.id = q.exam_id
             join exam_attempts a on a.exam_id = e.id
             where q.id = question_keys.question_id and e.show_answers
               and a.student_id = auth.uid() and a.status <> 'in_progress'));
create policy keys_write on question_keys for all to authenticated using (
  exists (select 1 from questions q where q.id = question_keys.question_id and (is_admin() or q.owner_id = auth.uid())))
  with check (exists (select 1 from questions q where q.id = question_keys.question_id and (is_admin() or q.owner_id = auth.uid())));

create policy attempts_read on exam_attempts for select to authenticated using (
  student_id = auth.uid() or owns_course(exam_course(exam_id)) or is_admin());

create policy answers_read on student_answers for select to authenticated using (
  exists (select 1 from exam_attempts a where a.id = student_answers.attempt_id and (
    a.student_id = auth.uid() or owns_course(exam_course(a.exam_id)) or is_admin())));
create policy answers_insert on student_answers for insert to authenticated with check (
  exists (select 1 from exam_attempts a where a.id = attempt_id and a.student_id = auth.uid()
          and a.status = 'in_progress' and now() <= a.deadline_at)
  and exists (select 1 from questions q join exam_attempts a on a.exam_id = q.exam_id
              where q.id = question_id and a.id = attempt_id));
create policy answers_update on student_answers for update to authenticated using (
  exists (select 1 from exam_attempts a where a.id = attempt_id and a.student_id = auth.uid()
          and a.status = 'in_progress' and now() <= a.deadline_at))
  with check (exists (select 1 from exam_attempts a where a.id = attempt_id and a.student_id = auth.uid()
          and a.status = 'in_progress' and now() <= a.deadline_at));

create policy results_read on exam_results for select to authenticated using (
  (student_id = auth.uid() and exists (select 1 from exams e where e.id = exam_id and e.show_result))
  or owns_course(exam_course(exam_id)) or is_admin());

-- ===== التقدم =====
create policy progress_own on lesson_progress for select to authenticated using (
  student_id = auth.uid() or is_admin()
  or exists (select 1 from lessons l where l.id = lesson_id and owns_course(l.course_id)));
create policy progress_insert on lesson_progress for insert to authenticated with check (
  student_id = auth.uid() and exists (select 1 from lessons l where l.id = lesson_id and has_course_access(l.course_id)));
create policy progress_update on lesson_progress for update to authenticated using (student_id = auth.uid())
  with check (student_id = auth.uid());

-- ===== الإعلانات والإشعارات =====
create policy ann_read on announcements for select to authenticated using (
  auth_role() is not null and (author_id = auth.uid() or is_admin()
  or (course_id is null and grade_id is null and subject_id is null)
  or course_id in (select course_id from enrollments where student_id = auth.uid() and is_active)
  or grade_id = my_grade()
  or subject_id in (select subject_id from grade_subjects where grade_id = my_grade())));
create policy ann_insert on announcements for insert to authenticated with check (
  author_id = auth.uid() and (is_admin()
    or (auth_role() = 'teacher' and course_id is not null and owns_course(course_id))));
create policy ann_modify on announcements for update to authenticated using (author_id = auth.uid() or is_admin());
create policy ann_delete on announcements for delete to authenticated using (author_id = auth.uid() or is_admin());

create policy notif_read on notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_admin_insert on notifications for insert to authenticated with check (is_admin());

-- ===== الدعم =====
create policy tickets_read on support_tickets for select to authenticated using (user_id = auth.uid() or is_admin());
create policy tickets_insert on support_tickets for insert to authenticated with check (user_id = auth.uid());
create policy tickets_admin_update on support_tickets for update to authenticated using (is_admin()) with check (is_admin());
create policy tmsg_read on support_messages for select to authenticated using (
  exists (select 1 from support_tickets t where t.id = ticket_id and (t.user_id = auth.uid() or is_admin())));
create policy tmsg_insert on support_messages for insert to authenticated with check (
  sender_id = auth.uid() and exists (select 1 from support_tickets t where t.id = ticket_id and (t.user_id = auth.uid() or is_admin())));

-- ===== الإعدادات والسجل =====
create policy settings_read on platform_settings for select using (is_public or is_admin());
create policy settings_write on platform_settings for all using (is_super_admin()) with check (is_super_admin());
create policy audit_read on audit_logs for select to authenticated using (is_admin());

-- ===== الصلاحيات على مستوى الجدول/العمود =====
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on academic_stages, grades, subjects, grade_subjects, teachers, public_courses, public_teachers, platform_settings to anon;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on academic_stages, grades, subjects, grade_subjects, teachers, courses, course_sections, lessons,
  lesson_media, lesson_attachments, exams, questions, question_options, question_keys, announcements, platform_settings,
  subscriptions to authenticated;
grant insert, update on profiles, students, support_tickets to authenticated;
grant update on enrollments, notifications to authenticated;
grant insert on enrollments, notifications, support_messages to authenticated;
grant delete on enrollments to authenticated;
grant insert, update on lesson_progress to authenticated;
-- الطالب يكتب إجابته فقط، ولا يكتب التصحيح
grant insert (attempt_id, question_id, option_id, bool_answer, text_answer) on student_answers to authenticated;
grant update (option_id, bool_answer, text_answer) on student_answers to authenticated;
-- profiles: لا يعدّل المستخدم الدور مباشرة (يحميه المشغّل أيضًا)
revoke update on profiles from authenticated;
-- الهاتف والبريد مرتبطان ببيانات الدخول في Auth فلا يعدّلهما العميل مباشرةً
grant update (full_name, avatar_url) on profiles to authenticated;
grant update (role, is_active) on profiles to authenticated; -- مقيّد بالمشغّل guard_profile_update للمديرين فقط
revoke all on audit_logs from authenticated; grant select on audit_logs to authenticated;
revoke all on payments from authenticated; grant select on payments to authenticated;

-- ===== دوال الامتحانات (التحقق على الخادم) =====
create or replace function start_exam_attempt(p_exam uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare e exams%rowtype; n int; existing uuid; dl timestamptz; new_id uuid;
begin
  if auth.uid() is null or auth_role() <> 'student' then raise exception 'للطلاب فقط'; end if;
  select * into e from exams where id = p_exam and is_published and deleted_at is null;
  if not found then raise exception 'الامتحان غير موجود'; end if;
  if not has_course_access(e.course_id) then raise exception 'غير مشترك في الكورس'; end if;
  if e.starts_at is not null and now() < e.starts_at then raise exception 'لم يبدأ الامتحان بعد'; end if;
  if e.ends_at is not null and now() > e.ends_at then raise exception 'انتهى وقت الامتحان'; end if;

  select id into existing from exam_attempts
   where exam_id = p_exam and student_id = auth.uid() and status = 'in_progress' and deadline_at > now();
  if existing is not null then return existing; end if;
  -- محاولة منتهية الوقت دون تسليم: تُسلَّم تلقائيًا قبل بدء محاولة جديدة
  for existing in select id from exam_attempts where exam_id = p_exam and student_id = auth.uid()
                    and status = 'in_progress' and deadline_at <= now() loop
    perform submit_exam_attempt(existing);
  end loop;

  select count(*) into n from exam_attempts where exam_id = p_exam and student_id = auth.uid();
  if n >= e.max_attempts then raise exception 'استنفدت عدد المحاولات المسموح بها'; end if;

  dl := now() + make_interval(mins => e.duration_minutes);
  if e.ends_at is not null and e.ends_at < dl then dl := e.ends_at; end if;
  insert into exam_attempts (exam_id, student_id, attempt_no, deadline_at)
  values (p_exam, auth.uid(), n + 1, dl) returning id into new_id;
  return new_id;
end $$;

create or replace function submit_exam_attempt(p_attempt uuid) returns exam_results
language plpgsql security definer set search_path = public as $$
declare a exam_attempts%rowtype; e exams%rowtype; res exam_results%rowtype;
        score numeric := 0; manual boolean := false; r record; ok boolean;
begin
  select * into a from exam_attempts where id = p_attempt;
  if not found or (a.student_id <> auth.uid() and auth.uid() is not null) then raise exception 'المحاولة غير موجودة'; end if;
  select * into res from exam_results where attempt_id = p_attempt;
  if found then return res; end if;
  select * into e from exams where id = a.exam_id;

  for r in
    select q.id qid, q.type, q.marks, k.correct_option_id, k.correct_bool, k.correct_text,
           sa.id aid, sa.option_id, sa.bool_answer, sa.text_answer
    from questions q
    left join question_keys k on k.question_id = q.id
    left join student_answers sa on sa.attempt_id = p_attempt and sa.question_id = q.id
    where q.exam_id = a.exam_id and q.deleted_at is null
  loop
    if r.type = 'essay' then
      manual := true; continue;
    end if;
    ok := case r.type
      when 'mcq' then r.option_id is not null and r.option_id = r.correct_option_id
      when 'true_false' then r.bool_answer is not null and r.bool_answer = r.correct_bool
      when 'short_answer' then r.text_answer is not null and exists (
        select 1 from unnest(coalesce(r.correct_text, '{}')) c where lower(trim(c)) = lower(trim(r.text_answer)))
    end;
    if r.aid is not null then
      update student_answers set is_correct = ok, awarded_marks = case when ok then r.marks else 0 end where id = r.aid;
    end if;
    if ok then score := score + r.marks; end if;
  end loop;

  update exam_attempts set status = case when manual then 'submitted'::attempt_status else 'graded'::attempt_status end,
         submitted_at = now() where id = p_attempt;
  insert into exam_results (attempt_id, exam_id, student_id, score, total, passed, needs_manual_grading)
  values (p_attempt, a.exam_id, a.student_id, score, e.total_marks, score >= e.pass_marks and not manual, manual)
  returning * into res;
  return res;
end $$;

create or replace function grade_answer(p_answer uuid, p_marks numeric) returns void
language plpgsql security definer set search_path = public as $$
declare a exam_attempts%rowtype; q questions%rowtype; sa student_answers%rowtype; e exams%rowtype; pending int; sc numeric;
begin
  select * into sa from student_answers where id = p_answer;
  if not found then raise exception 'الإجابة غير موجودة'; end if;
  select * into a from exam_attempts where id = sa.attempt_id;
  select * into q from questions where id = sa.question_id;
  select * into e from exams where id = a.exam_id;
  if not (is_admin() or owns_course(e.course_id)) then raise exception 'غير مسموح'; end if;
  if q.type <> 'essay' then raise exception 'التصحيح اليدوي للأسئلة المقالية فقط'; end if;
  if p_marks < 0 or p_marks > q.marks then raise exception 'الدرجة خارج النطاق'; end if;
  update student_answers set awarded_marks = p_marks, is_correct = (p_marks = q.marks) where id = p_answer;
  select count(*) into pending from questions qq
    left join student_answers s on s.question_id = qq.id and s.attempt_id = a.id
    where qq.exam_id = e.id and qq.type = 'essay' and qq.deleted_at is null and s.awarded_marks is null;
  select coalesce(sum(awarded_marks),0) into sc from student_answers where attempt_id = a.id;
  if pending = 0 then
    update exam_results set score = sc, passed = sc >= e.pass_marks, needs_manual_grading = false where attempt_id = a.id;
    update exam_attempts set status = 'graded' where id = a.id;
  end if;
  perform log_audit('grade_answer', 'student_answers', p_answer::text, jsonb_build_object('marks', p_marks));
end $$;


-- تسليم المحاولات منتهية الوقت: للمستخدم الحالي (تُستدعى عند فتح الصفحة) وللنظام كله (pg_cron / الخادم)
create or replace function finalize_expired_attempts() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  if auth.uid() is null then raise exception 'يلزم تسجيل الدخول'; end if;
  for r in select id from exam_attempts where student_id = auth.uid() and status = 'in_progress' and deadline_at <= now() loop
    perform submit_exam_attempt(r.id); n := n + 1;
  end loop;
  return n;
end $$;
create or replace function finalize_all_expired_attempts() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from exam_attempts where status = 'in_progress' and deadline_at <= now() loop
    perform submit_exam_attempt(r.id); n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function finalize_expired_attempts(), finalize_all_expired_attempts() from public, anon, authenticated;
grant execute on function finalize_expired_attempts() to authenticated;

-- ===== سجل التدقيق والعمليات الإدارية =====
create or replace function log_audit(p_action text, p_entity text, p_entity_id text, p_details jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into audit_logs (actor_id, action, entity, entity_id, details) values (auth.uid(), p_action, p_entity, p_entity_id, p_details)
$$;
revoke all on function log_audit(text, text, text, jsonb) from public, anon, authenticated;

drop function if exists admin_grant_enrollment(uuid, uuid, text, int);
create or replace function admin_grant_enrollment(p_student uuid, p_course uuid, p_reason text, p_days int default null, p_amount numeric default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare eid uuid;
begin
  if not is_admin() then raise exception 'للمديرين فقط'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'سبب التفعيل مطلوب'; end if;
  insert into enrollments (student_id, course_id, source, granted_by, grant_reason, expires_at, is_active)
  values (p_student, p_course, 'manual', auth.uid(), p_reason, case when p_days is null then null else now() + make_interval(days => p_days) end, true)
  on conflict (student_id, course_id) do update
    set source = 'manual', granted_by = auth.uid(), grant_reason = p_reason, is_active = true,
        expires_at = excluded.expires_at, starts_at = now()
  returning id into eid;
  if p_amount is not null and p_amount < 0 then raise exception 'المبلغ غير صحيح'; end if;
  -- المبلغ المستلم يدويًا يُسجَّل كدفعة موثّقة (من استلمها ومتى) لتظهر في سجل المدفوعات والإيرادات
  if coalesce(p_amount, 0) > 0 then
    insert into payments (student_id, course_id, amount, provider, status, verified_at, verified_by)
    values (p_student, p_course, p_amount, 'manual', 'succeeded', now(), auth.uid());
  end if;
  perform log_audit('grant_enrollment', 'enrollments', eid::text, jsonb_build_object('student', p_student, 'course', p_course, 'reason', p_reason, 'amount', p_amount));
  return eid;
end $$;

-- تأكيد الدفع: يُستدعى من الخادم فقط (service_role) بعد التحقق من بوابة الدفع
create or replace function confirm_payment(p_payment uuid, p_provider_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare p payments%rowtype; c courses%rowtype; eid uuid; ends timestamptz;
begin
  select * into p from payments where id = p_payment for update;
  if not found then raise exception 'عملية الدفع غير موجودة'; end if;
  if p.status = 'succeeded' then return; end if;
  if p.course_id is null then raise exception 'الدفع غير مرتبط بكورس'; end if;
  select * into c from courses where id = p.course_id;
  if p.amount < c.price then raise exception 'المبلغ المدفوع أقل من سعر الكورس'; end if;
  ends := case when c.access_days is null then null else now() + make_interval(days => c.access_days) end;
  update payments set status = 'succeeded', provider_ref = p_provider_ref, verified_at = now() where id = p_payment;
  insert into enrollments (student_id, course_id, source, expires_at)
  values (p.student_id, p.course_id, 'payment', ends)
  on conflict (student_id, course_id) do update set is_active = true, source = 'payment', expires_at = excluded.expires_at, starts_at = now()
  returning id into eid;
  insert into subscriptions (student_id, enrollment_id, payment_id, ends_at) values (p.student_id, eid, p_payment, ends);
  perform log_audit('payment_confirmed', 'payments', p_payment::text, jsonb_build_object('ref', p_provider_ref));
end $$;
revoke all on function confirm_payment(uuid, text) from public, anon, authenticated;

-- إنشاء طلب دفع معلّق (السعر يؤخذ من الخادم لا من العميل)
create or replace function create_pending_payment(p_course uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare c courses%rowtype; pid uuid;
begin
  if auth.uid() is null or auth_role() <> 'student' then raise exception 'للطلاب فقط'; end if;
  select * into c from courses where id = p_course and is_published and deleted_at is null and not is_free;
  if not found then raise exception 'الكورس غير متاح للشراء'; end if;
  insert into payments (student_id, course_id, amount) values (auth.uid(), p_course, c.price) returning id into pid;
  return pid;
end $$;

revoke all on function start_exam_attempt(uuid), submit_exam_attempt(uuid), grade_answer(uuid, numeric),
  admin_grant_enrollment(uuid, uuid, text, int, numeric), create_pending_payment(uuid) from public, anon;
grant execute on function start_exam_attempt(uuid), submit_exam_attempt(uuid), grade_answer(uuid, numeric),
  admin_grant_enrollment(uuid, uuid, text, int, numeric), create_pending_payment(uuid) to authenticated;
grant execute on function auth_role(), is_admin(), is_super_admin(), owns_course(uuid), has_course_access(uuid),
  course_visible(uuid), exam_course(uuid), my_grade() to anon, authenticated;
