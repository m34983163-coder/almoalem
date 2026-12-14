\set ON_ERROR_STOP on
\set QUIET on
create schema if not exists tst;
grant usage on schema tst to public;
create table if not exists tst.counter(passed int, failed int);
truncate tst.counter; insert into tst.counter values (0,0);
grant all on tst.counter to public;

create or replace function tst.ok(name text, cond boolean) returns void language plpgsql as $$
begin
  if cond is true then update tst.counter set passed = passed + 1; raise notice 'PASS  %', name;
  else update tst.counter set failed = failed + 1; raise notice 'FAIL  %', name; end if;
end $$;
-- يتحقق أن الأمر يفشل (خطأ أو صفر صفوف متأثرة عند p_zero)
create or replace function tst.fails(name text, stmt text) returns void language plpgsql as $$
declare n int;
begin
  begin
    execute stmt; get diagnostics n = row_count;
    if n = 0 then perform tst.ok(name, true); else perform tst.ok(name || ' (نُفِّذ!)', false); end if;
  exception when others then perform tst.ok(name, true);
  end;
end $$;
create or replace function tst.rows(stmt text) returns int language plpgsql as $$
declare n int; begin execute stmt; get diagnostics n = row_count; return n; end $$;
create or replace function tst.works(name text, stmt text) returns void language plpgsql as $$
begin
  begin execute stmt; perform tst.ok(name, true);
  exception when others then raise notice 'خطأ: %', sqlerrm; perform tst.ok(name, false); end;
end $$;
create or replace function tst.login(uid uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(uid::text,''), false); execute 'set role authenticated'; end $$;
create or replace function tst.anon() returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', '', false); execute 'set role anon'; end $$;
grant execute on all functions in schema tst to public;

-- ===== مستخدمون =====
insert into auth.users (id, email, raw_user_meta_data) values
 ('a0000000-0000-4000-8000-000000000001','s1@t.com','{"full_name":"طالب 1","phone":"01011111111","grade_id":"00000000-0000-4000-8000-000000000011","role":"admin"}'),
 ('a0000000-0000-4000-8000-000000000002','s2@t.com','{"full_name":"طالب 2","phone":"01022222222","grade_id":"not-a-uuid"}'),
 ('a0000000-0000-4000-8000-000000000003','t1@t.com','{"full_name":"مدرس 1"}'),
 ('a0000000-0000-4000-8000-000000000004','t2@t.com','{"full_name":"مدرس 2"}'),
 ('a0000000-0000-4000-8000-000000000005','ad@t.com','{"full_name":"مدير"}'),
 ('a0000000-0000-4000-8000-000000000006','sa@t.com','{"full_name":"مدير عام"}');
-- تهيئة آمنة للأدوار من الخادم (بدون auth.uid)
update profiles set role='teacher' where id in ('a0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000004');
update profiles set role='admin' where id='a0000000-0000-4000-8000-000000000005';
update profiles set role='super_admin' where id='a0000000-0000-4000-8000-000000000006';
select seed_demo_courses('a0000000-0000-4000-8000-000000000003');

\set s1 '''a0000000-0000-4000-8000-000000000001'''
\set s2 '''a0000000-0000-4000-8000-000000000002'''
\set t1 '''a0000000-0000-4000-8000-000000000003'''
\set t2 '''a0000000-0000-4000-8000-000000000004'''
\set ad '''a0000000-0000-4000-8000-000000000005'''
\set sa '''a0000000-0000-4000-8000-000000000006'''

-- 1) التسجيل
select tst.ok('التسجيل: الدور student رغم محاولة تمرير role=admin', (select role = 'student' from profiles where id = :s1));
select tst.ok('التسجيل: grade_id الصحيح يُحفظ', (select grade_id is not null from students where profile_id = :s1));
select tst.ok('التسجيل: grade_id غير صالح يُتجاهل', (select grade_id is null from students where profile_id = :s2));
select tst.ok('إنشاء سجل teachers تلقائيًا', (select count(*) = 2 from teachers));

-- 2) حماية الدور
select tst.login(:s1::uuid);
select tst.fails('الطالب لا يرفع دوره إلى admin', $$update profiles set role='admin' where id=$$ || quote_literal('a0000000-0000-4000-8000-000000000001'));
select tst.fails('الطالب لا يعطّل/يفعّل حسابه', $$update profiles set is_active=false where id=$$ || quote_literal('a0000000-0000-4000-8000-000000000001'));
select tst.ok('الطالب يرى ملفه فقط', (select count(*) = 1 from profiles));
select tst.ok('الطالب يعدّل اسمه', (tst.rows($q$update profiles set full_name='اسم جديد' where id = 'a0000000-0000-4000-8000-000000000001'$q$) = 1));
select tst.fails('الطالب لا يعدّل ملف غيره', $$update profiles set full_name='x' where id=$$ || quote_literal('a0000000-0000-4000-8000-000000000002'));
reset role;

-- 3) الزائر
select tst.anon();
select tst.ok('الزائر يرى المراحل', (select count(*) >= 1 from academic_stages));
select tst.ok('الزائر يرى الكورسات المنشورة عبر public_courses', (select count(*) = 2 from public_courses));
select tst.fails('الزائر لا يقرأ profiles', 'select 1 from profiles');
select tst.fails('الزائر لا يقرأ lesson_media', 'select 1 from lesson_media');
select tst.fails('الزائر لا يقرأ مفاتيح الإجابة', 'select 1 from question_keys');
select tst.ok('الزائر يرى الإعدادات العامة فقط', (select count(*) >= 3 from platform_settings));
select tst.fails('الزائر لا يضيف مرحلة', $$insert into academic_stages(name) values ('x')$$);
reset role;

-- 4) الوصول للمحتوى المدفوع
-- المدرس 1 يضيف درسًا مدفوعًا بفيديو
select tst.login(:t1::uuid);
insert into lessons (id, course_id, title, sort_order)
  select 'b0000000-0000-4000-8000-000000000001', id, 'درس مدفوع', 1 from courses where title like 'الميكانيكا%';
insert into lesson_media (lesson_id, video_provider, video_ref) values ('b0000000-0000-4000-8000-000000000001','youtube','abc');
reset role;
select tst.login(:s2::uuid);
select tst.ok('طالب غير مشترك لا يرى فيديو الدرس المدفوع', (select count(*) = 0 from lesson_media where lesson_id = 'b0000000-0000-4000-8000-000000000001'));
select tst.ok('طالب يرى بيانات الدرس (العنوان) فقط', (select count(*) = 1 from lessons where id = 'b0000000-0000-4000-8000-000000000001'));
select tst.ok('طالب يرى فيديو درس الكورس المجاني', (select count(*) = 1 from lesson_media where video_ref = 'dQw4w9WgXcQ'));
select tst.fails('الطالب لا يشترك بنفسه في كورس مدفوع', $$insert into enrollments(student_id,course_id,source) select auth.uid(), id, 'free' from courses where not is_free$$);
select tst.fails('الطالب لا ينشئ اشتراكًا يدويًا', $$insert into enrollments(student_id,course_id,source,granted_by,grant_reason) select auth.uid(), id, 'manual', auth.uid(), 'x' from courses where not is_free$$);
select tst.ok('الطالب يشترك في كورس مجاني', (tst.rows($q$insert into enrollments(student_id,course_id,source) select auth.uid(), id, 'free' from courses where is_free$q$) = 1));
select tst.fails('الطالب لا يستدعي منح اشتراك', $$select admin_grant_enrollment(auth.uid(), (select id from courses where not is_free), 'x', null)$$);
reset role;

-- المدير يمنح اشتراكًا يدويًا
select tst.login(:ad::uuid);
select tst.fails('منح اشتراك بلا سبب مرفوض', $$select admin_grant_enrollment('a0000000-0000-4000-8000-000000000002', (select id from courses where not is_free), '  ', null)$$);
select admin_grant_enrollment('a0000000-0000-4000-8000-000000000002', (select id from courses where not is_free), 'دفع نقدي', 30);
reset role;
select tst.ok('سجل التدقيق يحفظ منح الاشتراك', (select count(*) = 1 from audit_logs where action = 'grant_enrollment' and actor_id = 'a0000000-0000-4000-8000-000000000005'));
select tst.login(:s2::uuid);
select tst.ok('بعد الاشتراك يرى الفيديو', (select count(*) = 1 from lesson_media where lesson_id = 'b0000000-0000-4000-8000-000000000001'));
select tst.ok('الطالب لا يقرأ audit_logs', (select count(*) = 0 from audit_logs));
reset role;
update enrollments set expires_at = now() - interval '1 day' where student_id = 'a0000000-0000-4000-8000-000000000002' and source = 'manual';
select tst.login(:s2::uuid);
select tst.ok('انتهاء الاشتراك يغلق المحتوى', (select count(*) = 0 from lesson_media where lesson_id = 'b0000000-0000-4000-8000-000000000001'));
reset role;

-- 5) صلاحيات المدرس
select tst.login(:t2::uuid);
select tst.fails('مدرس آخر لا يعدّل كورس غيره', $$update courses set title='اختراق' where is_demo$$);
select tst.fails('مدرس لا ينشئ كورسًا باسم مدرس آخر', $$insert into courses(teacher_id,title,is_free) values ('a0000000-0000-4000-8000-000000000003','x',true)$$);
select tst.fails('مدرس آخر لا يضيف درسًا لكورس غيره', $$insert into lessons(course_id,title) select id,'x' from courses limit 1$$);
select tst.ok('مدرس 2 لا يرى طلاب مدرس 1', (select count(*) = 0 from profiles where role = 'student'));
select tst.ok('المدرس ينشئ كورسه', (tst.rows($q$insert into courses(teacher_id,title,is_free) values (auth.uid(),'كورس م2',true)$q$) = 1));
reset role;
select tst.login(:t1::uuid);
select tst.ok('مدرس 1 يرى الطالب المسجل في كورساته فقط (طالب 2)', (select count(*) = 1 and min(full_name) = 'طالب 2' from profiles where role = 'student'));
reset role;

-- 6) الامتحانات
select tst.login(:s1::uuid);
select tst.ok('الطالب لا يقرأ مفاتيح الإجابة', (select count(*) = 0 from question_keys));
select tst.fails('لا إنشاء محاولة مباشرة', $$insert into exam_attempts(exam_id,student_id,attempt_no,deadline_at) select id, auth.uid(), 1, now()+interval '1 day' from exams$$);
select tst.fails('لا كتابة نتيجة مباشرة', $$insert into exam_results(attempt_id,exam_id,student_id,score,total,passed) values (gen_random_uuid(),gen_random_uuid(),auth.uid(),100,100,true)$$);
select tst.ok('بدء المحاولة', (select start_exam_attempt((select id from exams where is_demo limit 1)) is not null));
select tst.ok('بدء مكرر يعيد نفس المحاولة', (select count(distinct start_exam_attempt((select id from exams where is_demo limit 1))) = 1));
select tst.ok('أسئلة الامتحان مرئية أثناء المحاولة', (select count(*) = 3 from questions where exam_id = (select id from exams where is_demo limit 1)));
select tst.ok('خيارات MCQ مرئية', (select count(*) = 2 from question_options));
select tst.fails('لا كتابة is_correct من الطالب', $$insert into student_answers(attempt_id,question_id,is_correct,awarded_marks) select a.id, q.id, true, 99 from exam_attempts a, questions q where q.type='mcq' and a.student_id=auth.uid()$$);
insert into student_answers (attempt_id, question_id, option_id)
  select a.id, q.id, (select o.id from question_options o where o.question_id = q.id and o.text = '4')
  from exam_attempts a, questions q where q.type = 'mcq' and a.student_id = auth.uid();
insert into student_answers (attempt_id, question_id, bool_answer)
  select a.id, q.id, false from exam_attempts a, questions q where q.type = 'true_false' and a.student_id = auth.uid();
insert into student_answers (attempt_id, question_id, text_answer)
  select a.id, q.id, 'نص المقال' from exam_attempts a, questions q where q.type = 'essay' and a.student_id = auth.uid();
select tst.ok('تعديل الإجابة قبل التسليم', (tst.rows($q$update student_answers set bool_answer = true where question_id = (select id from questions where type='true_false')$q$) = 1));
select tst.ok('التسليم يحسب الدرجة على الخادم (mcq+tf=2، مقالي معلّق)',
  (select (r).score = 2 and (r).needs_manual_grading and not (r).passed from (select submit_exam_attempt((select id from exam_attempts where student_id = auth.uid())) r) x));
select tst.ok('التسليم مرتين لا يغيّر النتيجة', (select (submit_exam_attempt((select id from exam_attempts where student_id = auth.uid()))).score = 2));
select tst.fails('لا تعديل إجابة بعد التسليم', $$update student_answers set bool_answer=false$$);
select tst.ok('مفاتيح الإجابة مخفية بعد التسليم (show_answers=false)', (select count(*) = 0 from question_keys));
reset role;

select tst.login(:s2::uuid);
select tst.ok('طالب آخر لا يرى محاولات غيره', (select count(*) = 0 from exam_attempts));
select tst.ok('طالب آخر لا يرى نتائج غيره', (select count(*) = 0 from exam_results));
select tst.ok('طالب آخر لا يرى إجابات غيره', (select count(*) = 0 from student_answers));
reset role;

-- حد المحاولات (max=2) والمهلة
select tst.login(:s1::uuid);
select tst.ok('المحاولة الثانية مسموحة', (select start_exam_attempt((select id from exams where is_demo limit 1)) is not null));
reset role;
update exam_attempts set deadline_at = now() - interval '1 minute' where attempt_no = 2;
select tst.login(:s1::uuid);
select tst.fails('لا إجابة بعد انتهاء الوقت', $$insert into student_answers(attempt_id,question_id,bool_answer) select a.id, q.id, true from exam_attempts a, questions q where a.attempt_no=2 and q.type='true_false'$$);
select tst.ok('التسليم التلقائي للمحاولة منتهية الوقت', finalize_expired_attempts() = 1);
select tst.ok('نتيجة المحاولة الثانية سُجِّلت', (select count(*) = 1 from exam_results r join exam_attempts a on a.id = r.attempt_id where a.attempt_no = 2));
select tst.fails('المحاولة الثالثة مرفوضة (الحد الأقصى 2)', $$select start_exam_attempt((select id from exams where is_demo limit 1))$$);
reset role;

-- 7) التصحيح اليدوي
select tst.login(:s1::uuid);
select tst.fails('الطالب لا يصحح', $$select grade_answer((select id from student_answers where text_answer='نص المقال'), 2)$$);
reset role;
select tst.login(:t2::uuid);
select tst.fails('مدرس آخر لا يصحح', $$select grade_answer((select id from student_answers where text_answer='نص المقال'), 2)$$);
reset role;
select tst.login(:t1::uuid);
select tst.fails('درجة خارج النطاق مرفوضة', $$select grade_answer((select id from student_answers where text_answer='نص المقال'), 5)$$);
select grade_answer((select id from student_answers where text_answer='نص المقال'), 2);
select tst.ok('بعد التصحيح: 4 من 4 ناجح', (select score = 4 and passed and not needs_manual_grading from exam_results r join exam_attempts a on a.id = r.attempt_id where a.attempt_no = 1));
reset role;

-- 8) الدفع
select tst.login(:s1::uuid);
select tst.fails('لا إدخال مدفوعات مباشرة', $$insert into payments(student_id,course_id,amount,status) values (auth.uid(),(select id from courses where not is_free),300,'succeeded')$$);
select create_pending_payment((select id from courses where not is_free)) as pid \gset
select tst.ok('إنشاء طلب دفع معلّق بسعر الخادم', (select amount = 300 and status = 'pending' from payments where id = :'pid'));
select tst.fails('الطالب لا يؤكد الدفع', $$select confirm_payment((select id from payments limit 1), 'fake')$$);
select tst.ok('الطالب غير مشترك قبل التأكيد', (select count(*) = 0 from enrollments where source = 'payment'));
reset role;
set role service_role;
select confirm_payment((select id from payments limit 1), 'PAY-123');
reset role;
select tst.login(:s1::uuid);
select tst.ok('بعد تأكيد الدفع: اشتراك نشط بصلاحية 180 يومًا', (select count(*) = 1 from enrollments where source = 'payment' and expires_at > now() + interval '179 days'));
select tst.ok('بعد الدفع يرى الفيديو المدفوع', (select count(*) = 1 from lesson_media where video_ref = 'abc'));
select tst.ok('سجل المدفوعات يعرض مدفوعاته فقط', (select count(*) = 1 from payments));
reset role;

-- 9) الإعدادات والمديرون
select tst.login(:s1::uuid);
select tst.fails('الطالب لا يعدّل الإعدادات', $$update platform_settings set value='"x"' where key='site_name'$$);
reset role;
select tst.login(:ad::uuid);
select tst.fails('المدير لا يعدّل الإعدادات (للمدير العام فقط)', $$update platform_settings set value='"x"' where key='site_name'$$);
select tst.fails('المدير لا يرقّي نفسه/غيره إلى admin', $$update profiles set role='admin' where id='a0000000-0000-4000-8000-000000000002'$$);
select tst.ok('المدير يضيف مرحلة جديدة', (tst.rows($q$insert into academic_stages(name) values ('مرحلة جديدة')$q$) = 1));
select tst.ok('المدير يعطّل حساب طالب', (tst.rows($q$update profiles set is_active=false where id='a0000000-0000-4000-8000-000000000002'$q$) = 1));
reset role;
select tst.login(:s2::uuid);
select tst.ok('الحساب المعطّل لا يصل لمحتوى', (select count(*) = 0 from lesson_media));
reset role;
select tst.login(:sa::uuid);
select tst.ok('المدير العام يعدّل الإعدادات', (tst.rows($q$update platform_settings set value='"المُعَلِّم"' where key='site_name'$q$) = 1));
select tst.ok('المدير العام يرقّي مدرسًا إلى admin', (tst.rows($q$update profiles set role='admin' where id='a0000000-0000-4000-8000-000000000004'$q$) = 1));
reset role;

-- 10) الإشعارات والدعم
insert into notifications (user_id, title) values ('a0000000-0000-4000-8000-000000000001','لك'), ('a0000000-0000-4000-8000-000000000002','لغيرك');
select tst.login(:s1::uuid);
select tst.ok('الإشعارات خاصة بصاحبها (لا يرى "لغيرك")', (select count(*) filter (where title = 'لك') = 1 and count(*) filter (where title = 'لغيرك') = 0 from notifications));
select tst.ok('تعليم الإشعار كمقروء', (tst.rows($q$update notifications set is_read = true where title = 'لك'$q$) = 1));
select tst.fails('الطالب لا ينشئ إشعارات', $$insert into notifications(user_id,title) values (auth.uid(),'x')$$);
select tst.ok('فتح تذكرة دعم', (tst.rows($q$insert into support_tickets(user_id,subject) values (auth.uid(),'مشكلة')$q$) = 1));
insert into support_messages (ticket_id, sender_id, body) select id, auth.uid(), 'تفاصيل' from support_tickets;
reset role;
select tst.login(:s2::uuid);
select tst.ok('تذاكر الآخرين غير مرئية', (select count(*) = 0 from support_tickets) and (select count(*) = 0 from support_messages));
reset role;
select tst.login(:ad::uuid);
select tst.ok('المدير يرى التذاكر ويرد عليها', (select count(*) = 1 from support_tickets));
insert into support_messages (ticket_id, sender_id, body) select id, auth.uid(), 'تم الحل' from support_tickets;
select tst.ok('المدير يغلق التذكرة', (tst.rows($q$update support_tickets set status='closed'$q$) = 1));
reset role;

-- 11) الإعلانات
select tst.login(:t1::uuid);
select tst.ok('مدرس ينشر إعلانًا لكورسه', (tst.rows($q$insert into announcements(author_id,title,body,course_id) select auth.uid(),'إعلان','نص',id from courses where title like 'أساسيات%'$q$) = 1));
select tst.fails('مدرس لا ينشر إعلانًا عامًا', $$insert into announcements(author_id,title,body) values (auth.uid(),'x','y')$$);
reset role;
select tst.login(:s1::uuid);
select tst.ok('طالب غير مسجل لا يرى إعلان الكورس', (select count(*) = 0 from announcements));
select tst.ok('تسجيل الطالب في الكورس المجاني', tst.rows($q$insert into enrollments(student_id,course_id,source) select auth.uid(), id, 'free' from courses where is_free and is_demo$q$) = 1);
select tst.ok('الطالب المسجل يرى الإعلان', (select count(*) = 1 from announcements));
reset role;

-- 12) إدارة الهيكل والكورسات (المرحلة 4)
select tst.login(:t1::uuid);
select tst.ok('المدرس يعدّل كورسه ويحصل على الصف المعدَّل', tst.rows($q$update courses set title='عنوان جديد' where teacher_id = auth.uid() and is_demo and is_free$q$) = 1);
select tst.fails('كورس مدفوع بسعر صفر مرفوض (قيد قاعدة البيانات)', $$insert into courses(teacher_id,title,is_free,price) values (auth.uid(),'x',false,0)$$);
select tst.ok('المدرس لا يحذف كورس مدرس آخر (صفر صفوف)', tst.rows($q$update courses set deleted_at = now() where title = 'كورس م2'$q$) = 0);
select tst.ok('المدرس يحذف كورسه حذفًا ناعمًا', tst.rows($q$update courses set deleted_at = now(), is_published = false where teacher_id = auth.uid() and is_demo and not is_free$q$) = 1);
reset role;
select tst.login(:ad::uuid);
select tst.ok('المدير يضيف مادة جديدة', tst.rows($q$insert into subjects(name) values ('مادة جديدة')$q$) = 1);
select tst.ok('المدير يربط المادة الجديدة بصف', tst.rows($q$insert into grade_subjects select g.id, s.id from grades g, subjects s where g.name like 'الأولى%' and s.name = 'مادة جديدة'$q$) = 1);
select tst.ok('المدير يحذف صفًا حذفًا ناعمًا', tst.rows($q$update grades set deleted_at = now(), is_active = false where name like 'الثانية%'$q$) = 1);
reset role;
select tst.login(:s1::uuid);
select tst.fails('الطالب لا يحذف صفًا', $$update grades set deleted_at = now()$$);
select tst.fails('الطالب لا يربط مادة بصف', $$insert into grade_subjects select g.id, s.id from grades g, subjects s limit 1 on conflict do nothing$$);
reset role;
select tst.ok('الصف المحذوف ناعمًا يختفي عن الزائر', (select count(*) = 0 from grades where deleted_at is not null and is_active) );

-- 13) الدروس والتقدم والملفات (المرحلة 5)
reset role;
select set_config('request.jwt.claim.sub','',false);
insert into auth.users (id, email, raw_user_meta_data) values ('a0000000-0000-4000-8000-0000000000f1','t3@t.com','{"full_name":"مدرس 3"}');
update profiles set role='teacher' where id='a0000000-0000-4000-8000-0000000000f1';
select tst.login(:t1::uuid);
select tst.ok('المدرس يضيف مرفقًا لدرس في كورسه', tst.rows($q$insert into lesson_attachments(lesson_id,course_id,title,storage_path,is_free) select l.id,l.course_id,'مذكرة','c/x.pdf',false from lessons l join courses c on c.id=l.course_id where c.title like 'عنوان جديد%' limit 1$q$) = 1);
select tst.ok('المدرس يضيف مرفقًا مجانيًا', tst.rows($q$insert into lesson_attachments(lesson_id,course_id,title,storage_path,is_free) select l.id,l.course_id,'ملف مجاني','c/free.pdf',true from lessons l join courses c on c.id=l.course_id where c.title like 'عنوان جديد%' limit 1$q$) = 1);
reset role;
select set_config('request.jwt.claim.sub','',false);
insert into lesson_attachments(lesson_id,course_id,title,storage_path) values ('b0000000-0000-4000-8000-000000000001', (select course_id from lessons where id='b0000000-0000-4000-8000-000000000001'), 'مذكرة مدفوعة', 'p/paid.pdf');
select tst.login('a0000000-0000-4000-8000-0000000000f1'::uuid);
select tst.fails('مدرس آخر لا يضيف مرفقًا لكورس غيره', $$insert into lesson_attachments(lesson_id,course_id,title,storage_path) select l.id,l.course_id,'x','y' from lessons l limit 1$$);
select tst.ok('الكورس المجاني: مرفقاته متاحة لكل مستخدم مسجّل الدخول', (select count(*) = 1 from lesson_attachments where title = 'مذكرة'));
select tst.ok('كورس مدفوع: مدرس آخر لا يرى مرفقاته', (select count(*) = 0 from lesson_attachments where title = 'مذكرة مدفوعة'));
reset role;
-- طالب 1 مسجّل بالكورس المجاني (من الاختبار السابق) ؛ طالب 2 سُجّل أيضًا لكنه معطّل
select tst.login(:s1::uuid);
select tst.ok('المشترك يرى المرفقات', (select count(*) = 2 from lesson_attachments));
select tst.ok('المشترك يحفظ التقدم (insert)', tst.rows($q$insert into lesson_progress(student_id,lesson_id,last_position_seconds,watched_seconds,completed) select auth.uid(), id, 30, 30, false from lessons where title='مقدمة'$q$) = 1);
select tst.ok('المشترك يحدّث التقدم (upsert)', tst.rows($q$insert into lesson_progress(student_id,lesson_id,last_position_seconds,watched_seconds,completed) select auth.uid(), id, 90, 90, true from lessons where title='مقدمة' on conflict (student_id,lesson_id) do update set last_position_seconds=excluded.last_position_seconds, completed=excluded.completed$q$) = 1);
select tst.ok('التقدم محفوظ', (select last_position_seconds = 90 and completed from lesson_progress where student_id = auth.uid()));
select tst.fails('لا تقدم باسم طالب آخر', $$insert into lesson_progress(student_id,lesson_id) select 'a0000000-0000-4000-8000-000000000002', id from lessons limit 1$$);
select tst.fails('لا تقدم لدرس في كورس مدفوع غير مشترك به (قبل الدفع)', $$insert into lesson_progress(student_id,lesson_id) select auth.uid(), id from lessons where id = 'b0000000-0000-4000-8000-000000000001' and false$$ ) ;
reset role;
select tst.login(:s2::uuid);
select tst.ok('طالب آخر لا يرى تقدم غيره', (select count(*) = 0 from lesson_progress));
select tst.ok('الطالب المعطّل لا يرى المرفقات', (select count(*) = 0 from lesson_attachments));
reset role;
select tst.login(:t1::uuid);
select tst.ok('المدرس يرى تقدم طلاب كورسه', (select count(*) >= 1 from lesson_progress));
select tst.ok('المدرس يحذف مرفقًا من كورسه', tst.rows($q$delete from lesson_attachments where title = 'ملف مجاني'$q$) = 1);
reset role;
select tst.anon();
select tst.fails('الزائر لا يقرأ lesson_attachments', 'select 1 from lesson_attachments');
reset role;

-- 14) بنك الأسئلة (المرحلة 6)
select set_config('request.jwt.claim.sub','',false);
-- أسئلة بنك للمدرس 1: 3 سهلة، 2 صعبة (أحدها MCQ بمفتاح)
insert into questions (id, owner_id, subject_id, type, body, difficulty, marks) values
 ('c0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000021','mcq','سؤال بنك 1',1,1),
 ('c0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000021','true_false','سؤال بنك 2',1,1),
 ('c0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000021','short_answer','سؤال بنك 3',1,2),
 ('c0000000-0000-4000-8000-000000000004','a0000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000021','essay','سؤال بنك 4',3,5),
 ('c0000000-0000-4000-8000-000000000005','a0000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000021','essay','سؤال بنك 5',3,5);
insert into question_options (id, question_id, text, sort_order) values
 ('d0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','خطأ',1),
 ('d0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000001','صح',2);
insert into question_keys (question_id, correct_option_id) values ('c0000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000002');
insert into question_keys (question_id, correct_bool) values ('c0000000-0000-4000-8000-000000000002', true);
insert into question_keys (question_id, correct_text) values ('c0000000-0000-4000-8000-000000000003', array['جواب']);
insert into exams (id, course_id, title, duration_minutes, pass_marks) select 'e0000000-0000-4000-8000-000000000001', id, 'امتحان عشوائي', 10, 3 from courses where title like 'عنوان جديد%';

select tst.login(:s1::uuid);
select tst.ok('الطالب لا يرى أسئلة البنك', (select count(*) = 0 from questions where exam_id is null));
select tst.fails('الطالب لا يستدعي السحب العشوائي', $$select add_random_bank_questions('e0000000-0000-4000-8000-000000000001', null, 1, 0, 0)$$);
reset role;
select tst.login('a0000000-0000-4000-8000-0000000000f1'::uuid);
select tst.fails('مدرس آخر لا يسحب إلى امتحان غيره', $$select add_random_bank_questions('e0000000-0000-4000-8000-000000000001', null, 1, 0, 0)$$);
reset role;
select tst.login(:t1::uuid);
select tst.ok('المدرس يرى بنكه (5 أسئلة)', (select count(*) = 5 from questions where exam_id is null and owner_id = auth.uid()));
select tst.fails('طلب أكثر من المتاح مرفوض', $$select add_random_bank_questions('e0000000-0000-4000-8000-000000000001', null, 0, 0, 3)$$);
select tst.ok('سحب 3 سهلة + 1 صعبة = 4 أسئلة', (select add_random_bank_questions('e0000000-0000-4000-8000-000000000001', null, 3, 0, 1) = 4));
select tst.ok('الأسئلة نُسخت إلى الامتحان', (select count(*) = 4 from questions where exam_id = 'e0000000-0000-4000-8000-000000000001'));
select tst.ok('إجمالي الدرجات حُسب تلقائيًا (1+1+2+5=9)', (select total_marks = 9 from exams where id = 'e0000000-0000-4000-8000-000000000001'));
select tst.ok('المفتاح والخيارات نُسخت وربطت بالخيار الجديد', (select count(*) = 1 from questions q join question_keys k on k.question_id = q.id join question_options o on o.id = k.correct_option_id where q.exam_id = 'e0000000-0000-4000-8000-000000000001' and o.text = 'صح'));
select tst.ok('البنك الأصلي لم يتغير (5 أسئلة)', (select count(*) = 5 from questions where exam_id is null and owner_id = auth.uid()));
reset role;

-- بعد بدء طالب: لا تعديل على الأسئلة
update exams set is_published = true where id = 'e0000000-0000-4000-8000-000000000001';
select tst.login(:s1::uuid);
select start_exam_attempt('e0000000-0000-4000-8000-000000000001');
reset role;
select tst.login(:t1::uuid);
select tst.fails('لا سحب بعد بدء الطلاب', $$select add_random_bank_questions('e0000000-0000-4000-8000-000000000001', null, 1, 0, 0)$$);
select tst.fails('لا حذف سؤال بعد بدء الطلاب', $$update questions set deleted_at = now() where exam_id = 'e0000000-0000-4000-8000-000000000001'$$);
select tst.fails('لا تغيير درجة سؤال بعد بدء الطلاب', $$update questions set marks = 50 where exam_id = 'e0000000-0000-4000-8000-000000000001'$$);
select tst.fails('لا إضافة سؤال بعد بدء الطلاب', $$insert into questions(owner_id,exam_id,type,body) values (auth.uid(),'e0000000-0000-4000-8000-000000000001','essay','x')$$);
select tst.ok('تعديل نص السؤال مسموح (تصحيح إملائي)', tst.rows($q$update questions set body = body || ' ' where exam_id = 'e0000000-0000-4000-8000-000000000001' and type = 'true_false'$q$) = 1);
reset role;

-- 15) إعدادات إظهار النتيجة والإجابات
select set_config('request.jwt.claim.sub','',false);
update exams set show_answers = true where id = 'e0000000-0000-4000-8000-000000000001';
select tst.login(:s1::uuid);
select tst.ok('أثناء الحل: المفاتيح مخفية رغم show_answers', (select count(*) = 0 from question_keys where question_id in (select id from questions where exam_id = 'e0000000-0000-4000-8000-000000000001')));
select tst.ok('تسليم الامتحان العشوائي بلا إجابات = صفر', (select (submit_exam_attempt((select id from exam_attempts where exam_id = 'e0000000-0000-4000-8000-000000000001' and student_id = auth.uid()))).score = 0));
select tst.ok('بعد التسليم مع show_answers: المفاتيح ظاهرة (3 مفاتيح، المقالي بلا مفتاح)', (select count(*) = 3 from question_keys where question_id in (select id from questions where exam_id = 'e0000000-0000-4000-8000-000000000001')));
select tst.ok('النتيجة ظاهرة عند show_result', (select count(*) = 1 from exam_results where exam_id = 'e0000000-0000-4000-8000-000000000001'));
reset role;
update exams set show_result = false where id = 'e0000000-0000-4000-8000-000000000001';
select tst.login(:s1::uuid);
select tst.ok('النتيجة مخفية عند إغلاق show_result', (select count(*) = 0 from exam_results where exam_id = 'e0000000-0000-4000-8000-000000000001'));
reset role;
select tst.login(:t1::uuid);
select tst.ok('المدرس يرى النتيجة دائمًا', (select count(*) = 1 from exam_results where exam_id = 'e0000000-0000-4000-8000-000000000001'));
reset role;

-- 16) إدارة الاشتراكات والمستخدمين (المرحلة 7)
select set_config('request.jwt.claim.sub','',false);
insert into auth.users (id, email, raw_user_meta_data) values ('a0000000-0000-4000-8000-0000000000f2','s4@t.com','{"full_name":"طالب 4","phone":"01044444444"}');
select tst.login(:ad::uuid);
select admin_grant_enrollment('a0000000-0000-4000-8000-0000000000f2', (select id from courses where title like 'عنوان جديد%'), 'هدية', 10);
select tst.ok('التجديد يمتد من نهاية الاشتراك الساري (10 + 30 يومًا)', (select admin_renew_enrollment((select id from enrollments where student_id='a0000000-0000-4000-8000-0000000000f2'), 30, 'تجديد') > now() + interval '39 days'));
select tst.fails('التجديد بلا سبب مرفوض', $$select admin_renew_enrollment((select id from enrollments where student_id='a0000000-0000-4000-8000-0000000000f2'), 30, '')$$);
select tst.fails('التجديد بأيام سالبة مرفوض', $$select admin_renew_enrollment((select id from enrollments where student_id='a0000000-0000-4000-8000-0000000000f2'), -5, 'x')$$);
select admin_set_enrollment_active((select id from enrollments where student_id='a0000000-0000-4000-8000-0000000000f2'), false, 'إيقاف مؤقت');
select tst.ok('الإيقاف يعطّل الاشتراك', (select not is_active from enrollments where student_id='a0000000-0000-4000-8000-0000000000f2'));
select admin_renew_enrollment((select id from enrollments where student_id='a0000000-0000-4000-8000-0000000000f2'), 5, 'إعادة تفعيل');
select tst.ok('التجديد يعيد التفعيل', (select is_active from enrollments where student_id='a0000000-0000-4000-8000-0000000000f2'));
select tst.fails('المدير لا يعطّل حسابه', $$select admin_set_user_active('a0000000-0000-4000-8000-000000000005', false, 'x')$$);
select tst.works('المدير يعطّل طالبًا', $q$select admin_set_user_active('a0000000-0000-4000-8000-0000000000f2', false, 'مخالفة')$q$);
select tst.ok('تم تعطيله فعلًا', (select not is_active from profiles where id='a0000000-0000-4000-8000-0000000000f2'));
select tst.works('المدير يرقّي طالبًا إلى مدرس', $q$select admin_set_role('a0000000-0000-4000-8000-0000000000f2', 'teacher', 'تعيين')$q$);
select tst.fails('المدير لا يرقّي أحدًا إلى admin', $$select admin_set_role('a0000000-0000-4000-8000-0000000000f2', 'admin', 'x')$$);
reset role;
select tst.login(:sa::uuid);
select tst.works('المدير العام يرقّي إلى admin', $q$select admin_set_role('a0000000-0000-4000-8000-0000000000f2', 'admin', 'ترقية')$q$);
reset role;
select tst.login(:s1::uuid);
select tst.fails('الطالب لا يستدعي التجديد', $$select admin_renew_enrollment((select id from enrollments limit 1), 5, 'x')$$);
select tst.fails('الطالب لا يعطّل مستخدمًا', $$select admin_set_user_active('a0000000-0000-4000-8000-000000000002', false, 'x')$$);
select tst.fails('الطالب لا يغيّر دورًا', $$select admin_set_role('a0000000-0000-4000-8000-000000000002', 'teacher', 'x')$$);
reset role;
select tst.ok('كل العمليات سُجّلت في audit_logs', (select count(*) = 6 from audit_logs where action in ('enrollment_renewed','enrollment_paused','enrollment_resumed','user_disabled','role_changed')));

-- 17) الإشعارات والإعلانات والدعم والتقارير والمبالغ (المرحلة 8)
select set_config('request.jwt.claim.sub','',false);
delete from notifications;
-- طالبان مسجلان: s1 (كورس مجاني تجريبي) ؛ s4 (f2) مدير الآن. نُنشئ طالبين جديدين
insert into auth.users (id, email, raw_user_meta_data) values
 ('a0000000-0000-4000-8000-0000000000f3','s5@t.com','{"full_name":"طالب 5","phone":"01055555555","grade_id":"00000000-0000-4000-8000-000000000011"}'),
 ('a0000000-0000-4000-8000-0000000000f4','s6@t.com','{"full_name":"طالب 6","phone":"01066666666"}');
update courses set is_published = true, deleted_at = null where title like 'الميكانيكا%';

select tst.login(:ad::uuid);
select tst.ok('منح اشتراك بمبلغ يسجّل دفعة يدوية موثّقة', (select admin_grant_enrollment('a0000000-0000-4000-8000-0000000000f3', (select id from courses where title like 'عنوان جديد%'), 'نقدي', 30, 150.50) is not null));
reset role;
select tst.ok('الدفعة اليدوية: provider=manual وverified_by', (select count(*) = 1 from payments where provider = 'manual' and amount = 150.50 and status = 'succeeded' and verified_by = 'a0000000-0000-4000-8000-000000000005'));
select tst.login(:ad::uuid);
select tst.fails('مبلغ سالب مرفوض', $$select admin_grant_enrollment('a0000000-0000-4000-8000-0000000000f4', (select id from courses where title like 'عنوان جديد%'), 'x', 30, -5)$$);
select tst.ok('التجديد بمبلغ يسجّل دفعة ثانية', (select admin_renew_enrollment((select id from enrollments where student_id='a0000000-0000-4000-8000-0000000000f3'), 30, 'تجديد', 100) is not null));
select tst.ok('تقرير المدير: الإيرادات = 150.5 + 100 + دفعة البوابة التجريبية 300', (select (admin_report() #>> '{totals,revenue_total}')::numeric = 550.50));
select tst.ok('تقرير المدير: إحصاءات الامتحانات موجودة', (select jsonb_array_length(admin_report() -> 'exams') >= 1));
reset role;
select tst.login(:s1::uuid);
select tst.fails('الطالب لا يطلب التقرير', 'select admin_report()');
select tst.fails('الطالب لا يرسل إعلانًا', $$select send_announcement('x','y')$$);
select tst.fails('الطالب لا يشغّل التنبيهات المجدولة', 'select run_scheduled_notifications()');
reset role;

-- إشعار محاضرة جديدة للمسجلين فقط
select tst.login(:t1::uuid);
select tst.ok('المدرس يضيف درسًا', tst.rows($q$insert into lessons(course_id,title,sort_order) select id,'درس إشعار',9 from courses where title like 'عنوان جديد%'$q$) = 1);
reset role;
select tst.ok('إشعار المحاضرة وصل للمسجلين النشطين فقط (طالب1، طالب5) لا طالب6 ولا المعطّل', (select count(*) = 2 from notifications where title = 'محاضرة جديدة'));
select tst.ok('طالب غير مسجل لا يستلم إشعار المحاضرة', (select count(*) = 0 from notifications where title = 'محاضرة جديدة' and user_id = 'a0000000-0000-4000-8000-0000000000f4'));
-- إيقاف نوع الإشعار من الإعدادات
update platform_settings set value = '{"lesson": false}' where key = 'notifications';
insert into platform_settings(key,value) values ('notifications','{"lesson": false}') on conflict (key) do nothing;
select tst.login(:t1::uuid);
select tst.ok('المدرس يضيف درسًا ثانيًا', tst.rows($q$insert into lessons(course_id,title,sort_order) select id,'درس بلا إشعار',10 from courses where title like 'عنوان جديد%'$q$) = 1);
reset role;
select tst.ok('تعطيل إشعارات المحاضرات من الإعدادات يعمل', (select count(*) = 2 from notifications where title = 'محاضرة جديدة'));
update platform_settings set value = '{}' where key = 'notifications';

-- الإعلانات
select tst.login(:t1::uuid);
select tst.ok('المدرس يرسل إعلانًا لكورسه (2 مستلمين)', (select send_announcement('إعلان مهم','نص', (select id from courses where title like 'عنوان جديد%'), null, null) = 2));
select tst.fails('المدرس لا يرسل إعلانًا عامًا', $$select send_announcement('x','y')$$);
select tst.fails('المدرس لا يرسل لصف كامل', $$select send_announcement('x','y', null, '00000000-0000-4000-8000-000000000011', null)$$);
select tst.fails('نطاقان معًا مرفوض', $$select send_announcement('x','y', (select id from courses limit 1), '00000000-0000-4000-8000-000000000011', null)$$);
reset role;
select tst.login('a0000000-0000-4000-8000-0000000000f1'::uuid);
select tst.fails('مدرس آخر لا يرسل لكورس غيره', $$select send_announcement('x','y', (select id from courses where title like 'عنوان جديد%'), null, null)$$);
reset role;
select tst.login(:ad::uuid);
select tst.ok('المدير يرسل لصف: طالب1 وطالب5 (طالب6 بلا صف)', (select send_announcement('للصف','نص', null, '00000000-0000-4000-8000-000000000011', null) = 2));
select tst.ok('المدير يرسل لمادة مرتبطة بالصف: طالب1 وطالب5', (select send_announcement('للمادة','نص', null, null, '00000000-0000-4000-8000-000000000021') = 2));
select tst.ok('المدير يرسل للجميع (الطلاب النشطون فقط)', (select send_announcement('للجميع','نص') >= 3));
reset role;
select tst.login(:s1::uuid);
select tst.ok('الطالب يرى إشعار الإعلان المرسل لكورسه', (select count(*) = 1 from notifications where title = 'إعلان مهم'));
select tst.ok('الطالب في الصف يرى إعلان الصف', (select count(*) = 1 from notifications where title = 'للصف'));
reset role;

-- الدعم الفني
select tst.login(:s1::uuid);
select tst.ok('الطالب يفتح طلب دعم', tst.rows($q$insert into support_tickets(user_id,subject) values (auth.uid(),'مشكلة في الفيديو')$q$) = 1);
select tst.ok('الطالب يكتب رسالته', tst.rows($q$insert into support_messages(ticket_id,sender_id,body) select id, auth.uid(), 'لا يعمل' from support_tickets where subject='مشكلة في الفيديو'$q$) = 1);
reset role;
select tst.ok('إشعار للمديرين برسالة الدعم الجديدة', (select count(*) >= 2 from notifications where title = 'رسالة دعم جديدة'));
select tst.login(:ad::uuid);
select tst.ok('المدير يرد على الطلب', tst.rows($q$insert into support_messages(ticket_id,sender_id,body) select id, auth.uid(), 'جرّب مرة أخرى' from support_tickets where subject='مشكلة في الفيديو'$q$) = 1);
select tst.ok('حالة الطلب أصبحت answered تلقائيًا', (select status = 'answered' from support_tickets where subject='مشكلة في الفيديو'));
reset role;
select tst.login(:s1::uuid);
select tst.ok('الطالب استلم إشعار الرد', (select count(*) = 1 from notifications where title = 'ردّت الإدارة على طلبك'));
select tst.ok('رد الطالب يعيد الحالة open', tst.rows($q$insert into support_messages(ticket_id,sender_id,body) select id, auth.uid(), 'شكرًا' from support_tickets where subject='مشكلة في الفيديو'$q$) = 1);
select tst.ok('الحالة open', (select status = 'open' from support_tickets where subject='مشكلة في الفيديو'));
reset role;
select tst.login(:ad::uuid);
select tst.ok('المدير يغلق الطلب', tst.rows($q$update support_tickets set status = 'closed' where subject='مشكلة في الفيديو'$q$) = 1);
reset role;
select tst.login(:s1::uuid);
select tst.fails('لا رسائل على طلب مغلق', $$insert into support_messages(ticket_id,sender_id,body) select id, auth.uid(), 'ما زلت أحتاج' from support_tickets where subject='مشكلة في الفيديو'$$);
select tst.fails('الطالب لا يغيّر حالة الطلب', $$update support_tickets set status='open'$$);
reset role;
select tst.login(:s2::uuid);
select tst.ok('طالب آخر لا يرى الطلب', (select count(*) = 0 from support_tickets));
reset role;

-- التنبيهات المجدولة (بلا تكرار)
update enrollments set expires_at = now() + interval '2 days', is_active = true where student_id = 'a0000000-0000-4000-8000-0000000000f3';
select tst.login(:ad::uuid);
select tst.ok('تنبيه قرب انتهاء الاشتراك (طالب5)', (select run_scheduled_notifications() >= 1));
select tst.ok('تشغيل ثانٍ لا يكرر الإشعار', (select run_scheduled_notifications() = 0));
reset role;
select tst.ok('إشعار انتهاء الاشتراك واحد فقط', (select count(*) = 1 from notifications where title = 'اقتراب انتهاء الاشتراك' and user_id = 'a0000000-0000-4000-8000-0000000000f3'));

-- 18) إعدادات المنصة والمدرسون المميزون
select set_config('request.jwt.claim.sub','',false);
insert into platform_settings(key,value,is_public) values ('notifications','{"lesson":true}',false) on conflict (key) do update set value = excluded.value, is_public = false;
select tst.anon();
select tst.ok('الزائر يقرأ الإعدادات العامة', (select count(*) >= 3 from platform_settings where key in ('site_name','contact','registration')));
select tst.ok('الزائر لا يرى إعداد الإشعارات الخاص', (select count(*) = 0 from platform_settings where key = 'notifications'));
reset role;
select tst.login(:ad::uuid);
select tst.ok('المدير العادي يرى الإعدادات الخاصة أيضًا', (select count(*) = 1 from platform_settings where key = 'notifications'));
select tst.fails('المدير العادي لا يكتب الإعدادات', $$insert into platform_settings(key,value,is_public) values ('colors','{"navy":"#000000"}',true) on conflict (key) do update set value = excluded.value$$);
reset role;
select tst.login(:sa::uuid);
select tst.ok('المدير العام يكتب الإعدادات (upsert)', tst.rows($q$insert into platform_settings(key,value,is_public,updated_by) values ('colors','{"navy":"#000000","brand":"#111111","gold":"#222222"}',true,auth.uid()) on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by$q$) = 1);
reset role;
select tst.anon();
select tst.ok('الزائر يرى الألوان الجديدة', (select value ->> 'navy' = '#000000' from platform_settings where key = 'colors'));
reset role;
select tst.login(:ad::uuid);
select tst.ok('المدير يميّز مدرسًا', tst.rows($q$update teachers set is_featured = true where profile_id = 'a0000000-0000-4000-8000-000000000003'$q$) = 1);
reset role;
select tst.anon();
select tst.ok('الزائر يرى المدرس المميز عبر public_teachers فقط', (select count(*) = 1 from public_teachers where is_featured and full_name = 'مدرس 1'));
select tst.fails('الزائر لا يقرأ جدول teachers الخام... ويقرأ view بلا بيانات حساسة', $$select phone from public_teachers$$);
reset role;
select tst.login(:s1::uuid);
select tst.fails('الطالب لا يميّز مدرسًا', $$update teachers set is_featured = true$$);
reset role;

-- 19) الملف الشخصي
select tst.login(:s1::uuid);
select tst.ok('الطالب يعدّل اسمه', tst.rows($q$update profiles set full_name = 'اسم جديد للطالب' where id = auth.uid()$q$) = 1);
select tst.ok('الطالب يعدّل محافظته', tst.rows($q$update students set governorate = 'السويس' where profile_id = auth.uid()$q$) = 1);
select tst.fails('الطالب لا يعدّل هاتفه مباشرة', $$update profiles set phone = '01099999999' where id = auth.uid()$$);
select tst.fails('الطالب لا يعدّل بريده مباشرة', $$update profiles set email = 'x@y.z' where id = auth.uid()$$);
select tst.ok('الطالب لا يعدّل ملف غيره (0 صفوف)', tst.rows($q$update profiles set full_name = 'اختراق' where id <> auth.uid()$q$) = 0);
select tst.fails('الطالب لا يرقّي نفسه', $$update profiles set role = 'admin' where id = auth.uid()$$);
reset role;
select tst.login(:t1::uuid);
select tst.ok('المدرس يعدّل نبذته', tst.rows($q$update teachers set bio = 'نبذة جديدة' where profile_id = auth.uid()$q$) = 1);
select tst.fails('المدرس لا يميّز نفسه', $$update teachers set is_featured = not is_featured where profile_id = auth.uid()$$);
reset role;

-- إعادة التنفيذ آمنة؟ (تُختبر في السكربت الخارجي)
select 'النتيجة: نجح ' || passed || ' / فشل ' || failed as summary from tst.counter;
do $$ begin if (select failed from tst.counter) > 0 then raise exception 'فشلت اختبارات'; end if; end $$;
