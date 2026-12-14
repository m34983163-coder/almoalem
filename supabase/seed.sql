-- بيانات تجريبية (is_demo = true) تُميَّز عن بيانات المستخدمين الحقيقية.
-- لا حسابات ولا كلمات مرور هنا. أنشئ مدرسًا من لوحة الإدارة ثم شغّل:
--   select seed_demo_courses('<teacher_profile_id>');
-- لحذف التجريبي بالكامل: select purge_demo_data();

insert into academic_stages (id, name, sort_order, is_demo) values
  ('00000000-0000-4000-8000-000000000001', 'البكالوريا (تجريبي)', 1, true)
on conflict (id) do nothing;
insert into grades (id, stage_id, name, sort_order, is_demo) values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'الأولى بكالوريا (تجريبي)', 1, true),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', 'الثانية بكالوريا (تجريبي)', 2, true)
on conflict (id) do nothing;
insert into subjects (id, name, is_demo) values
  ('00000000-0000-4000-8000-000000000021', 'الرياضيات (تجريبي)', true),
  ('00000000-0000-4000-8000-000000000022', 'الفيزياء (تجريبي)', true),
  ('00000000-0000-4000-8000-000000000023', 'اللغة العربية (تجريبي)', true)
on conflict (id) do nothing;
insert into grade_subjects (grade_id, subject_id)
select g.id, s.id from grades g, subjects s where g.is_demo and s.is_demo
on conflict do nothing;

insert into platform_settings (key, value, is_public) values
  ('site_name', '"المُعَلِّم"', true),
  ('site_tagline', '"تعلّم بذكاء، وتقدّم بثقة."', true),
  ('contact', '{"email":"","phone":"","whatsapp":""}', true),
  ('registration', '{"email_required":false,"open":true}', true)
on conflict (key) do nothing;

create or replace function seed_demo_courses(p_teacher uuid) returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid; sid uuid; l1 uuid; eid uuid; q1 uuid; q2 uuid; q3 uuid; o1 uuid; o2 uuid;
begin
  if auth.uid() is not null and not is_admin() then raise exception 'للمديرين فقط'; end if;
  if not exists (select 1 from profiles where id = p_teacher and role = 'teacher') then
    raise exception 'المعرّف ليس مدرسًا';
  end if;
  insert into courses (teacher_id, stage_id, grade_id, subject_id, title, description, is_free, price, is_published, is_demo)
  values (p_teacher, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000011',
          '00000000-0000-4000-8000-000000000021', 'أساسيات الجبر (تجريبي)', 'كورس تجريبي مجاني', true, 0, true, true)
  returning id into cid;
  insert into courses (teacher_id, stage_id, grade_id, subject_id, title, description, is_free, price, access_days, is_published, is_demo)
  values (p_teacher, '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000011',
          '00000000-0000-4000-8000-000000000022', 'الميكانيكا (تجريبي)', 'كورس تجريبي مدفوع', false, 300, 180, true, true);
  insert into course_sections (course_id, title, sort_order) values (cid, 'الوحدة الأولى', 1) returning id into sid;
  insert into lessons (course_id, section_id, title, is_free_preview, sort_order) values (cid, sid, 'مقدمة', true, 1) returning id into l1;
  insert into lessons (course_id, section_id, title, sort_order) values (cid, sid, 'المعادلات', 2);
  insert into lesson_media (lesson_id, video_provider, video_ref) values (l1, 'youtube', 'dQw4w9WgXcQ');
  insert into exams (course_id, title, duration_minutes, pass_marks, max_attempts, show_result, is_published, is_demo)
  values (cid, 'اختبار الوحدة الأولى (تجريبي)', 20, 2, 2, true, true, true) returning id into eid;
  insert into questions (owner_id, exam_id, type, body, marks, is_demo) values (p_teacher, eid, 'mcq', 'ما ناتج 2 + 2؟', 1, true) returning id into q1;
  insert into question_options (question_id, text, sort_order) values (q1, '3', 1) returning id into o1;
  insert into question_options (question_id, text, sort_order) values (q1, '4', 2) returning id into o2;
  insert into question_keys (question_id, correct_option_id, explanation) values (q1, o2, 'مجموع العددين 4');
  insert into questions (owner_id, exam_id, type, body, marks, is_demo) values (p_teacher, eid, 'true_false', 'العدد 7 عدد أولي.', 1, true) returning id into q2;
  insert into question_keys (question_id, correct_bool) values (q2, true);
  insert into questions (owner_id, exam_id, type, body, marks, is_demo) values (p_teacher, eid, 'essay', 'اشرح خطوات حل معادلة من الدرجة الأولى.', 2, true) returning id into q3;
  insert into question_keys (question_id, explanation) values (q3, 'نموذج إجابة للمدرس');
end $$;
revoke all on function seed_demo_courses(uuid) from public, anon, authenticated;

create or replace function purge_demo_data() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_super_admin() then raise exception 'للمدير العام فقط'; end if;
  delete from exams where is_demo; delete from questions where is_demo; delete from courses where is_demo;
  delete from grades where is_demo; delete from subjects where is_demo; delete from academic_stages where is_demo;
end $$;
revoke all on function purge_demo_data() from public, anon, authenticated;
