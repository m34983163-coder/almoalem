-- الإشعارات التلقائية، الإعلانات، الدعم الفني، التقارير. قابل لإعادة التنفيذ.

-- ===== إعدادات الإشعارات (تُضبط من platform_settings.notifications) =====
create or replace function notif_enabled(kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> kind)::boolean from platform_settings where key = 'notifications'), true)
$$;

create or replace function notify_course_students(p_course uuid, p_title text, p_body text, p_link text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into notifications (user_id, title, body, link)
  select e.student_id, p_title, p_body, p_link
  from enrollments e join profiles p on p.id = e.student_id
  where e.course_id = p_course and e.is_active and p.is_active and (e.expires_at is null or e.expires_at > now());
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function notify_course_students(uuid, text, text, text), notif_enabled(text) from public, anon, authenticated;

-- ===== مشغّلات: محاضرة جديدة / امتحان منشور / نتيجة =====
create or replace function trg_notify_lesson() returns trigger
language plpgsql security definer set search_path = public as $$
declare c courses%rowtype;
begin
  if not notif_enabled('lesson') then return new; end if;
  select * into c from courses where id = new.course_id;
  if c.is_published and c.deleted_at is null then
    perform notify_course_students(c.id, 'محاضرة جديدة', new.title || ' — ' || c.title, '/student/courses/' || c.id || '?lesson=' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists trg_lesson_notify on lessons;
create trigger trg_lesson_notify after insert on lessons for each row execute function trg_notify_lesson();

create or replace function trg_notify_exam() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not notif_enabled('exam') then return new; end if;
  if new.is_published and new.deleted_at is null and (tg_op = 'INSERT' or not old.is_published) then
    perform notify_course_students(new.course_id, 'امتحان جديد', new.title, '/student/exams');
  end if;
  return new;
end $$;
drop trigger if exists trg_exam_notify on exams;
create trigger trg_exam_notify after insert or update of is_published on exams for each row execute function trg_notify_exam();

create or replace function trg_notify_result() returns trigger
language plpgsql security definer set search_path = public as $$
declare e exams%rowtype;
begin
  if not notif_enabled('result') then return new; end if;
  if new.needs_manual_grading then return new; end if;
  if tg_op = 'UPDATE' and not old.needs_manual_grading then return new; end if;
  select * into e from exams where id = new.exam_id;
  if e.show_result then
    insert into notifications (user_id, title, body, link)
    values (new.student_id, 'تم نشر نتيجتك', e.title || ': ' || new.score || ' / ' || new.total, '/student/results');
  end if;
  return new;
end $$;
drop trigger if exists trg_result_notify on exam_results;
create trigger trg_result_notify after insert or update on exam_results for each row execute function trg_notify_result();

-- ===== تنبيهات مجدولة: قرب انتهاء الاشتراك وقرب موعد الامتحان (بلا تكرار) =====
create or replace function run_scheduled_notifications() returns int
language plpgsql security definer set search_path = public as $$
declare n1 int := 0; n2 int := 0;
begin
  if auth.uid() is not null and not is_admin() then raise exception 'للمديرين فقط'; end if;
  if notif_enabled('expiry') then
    insert into notifications (user_id, title, body, link)
    select e.student_id, 'اقتراب انتهاء الاشتراك', c.title || ' — ينتهي ' || to_char(e.expires_at at time zone 'Africa/Cairo', 'YYYY-MM-DD'), '/student/courses/' || c.id
    from enrollments e join courses c on c.id = e.course_id join profiles p on p.id = e.student_id
    where e.is_active and p.is_active and e.expires_at > now() and e.expires_at <= now() + interval '3 days'
      and not exists (select 1 from notifications x where x.user_id = e.student_id and x.title = 'اقتراب انتهاء الاشتراك'
                      and x.link = '/student/courses/' || c.id and x.created_at > now() - interval '7 days');
    get diagnostics n1 = row_count;
  end if;
  if notif_enabled('exam_soon') then
    insert into notifications (user_id, title, body, link)
    select e2.student_id, 'اقتراب موعد امتحان', x.title, '/student/exams?e=' || x.id
    from exams x
    join enrollments e2 on e2.course_id = x.course_id and e2.is_active and (e2.expires_at is null or e2.expires_at > now())
    join profiles p on p.id = e2.student_id and p.is_active
    where x.is_published and x.deleted_at is null and x.starts_at > now() and x.starts_at <= now() + interval '24 hours'
      and not exists (select 1 from notifications y where y.user_id = e2.student_id and y.title = 'اقتراب موعد امتحان' and y.link = '/student/exams?e=' || x.id);
    get diagnostics n2 = row_count;
  end if;
  return n1 + n2;
end $$;
revoke all on function run_scheduled_notifications() from public, anon;
grant execute on function run_scheduled_notifications() to authenticated;

-- ===== الإعلانات: تُرسل كإشعارات للفئة المستهدفة =====
create or replace function send_announcement(p_title text, p_body text, p_course uuid default null, p_grade uuid default null, p_subject uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare aid uuid; n int; role_ app_role := auth_role();
begin
  if role_ is null or role_ = 'student' then raise exception 'غير مسموح'; end if;
  if length(trim(coalesce(p_title,''))) = 0 or length(p_title) > 150 then raise exception 'عنوان الإعلان غير صحيح'; end if;
  if length(trim(coalesce(p_body,''))) = 0 or length(p_body) > 2000 then raise exception 'نص الإعلان غير صحيح'; end if;
  if (p_course is not null)::int + (p_grade is not null)::int + (p_subject is not null)::int > 1 then raise exception 'اختر نطاقًا واحدًا للإعلان'; end if;
  if role_ = 'teacher' and (p_course is null or not owns_course(p_course)) then raise exception 'المدرس يرسل لطلاب كورساته فقط'; end if;

  insert into announcements (author_id, title, body, course_id, grade_id, subject_id)
  values (auth.uid(), p_title, p_body, p_course, p_grade, p_subject) returning id into aid;

  insert into notifications (user_id, title, body, link)
  select distinct t.uid, p_title, p_body, '/student/notifications' from (
    select e.student_id uid from enrollments e where p_course is not null and e.course_id = p_course and e.is_active and (e.expires_at is null or e.expires_at > now())
    union select s.profile_id from students s where p_grade is not null and s.grade_id = p_grade
    union select s.profile_id from students s join grade_subjects gs on gs.grade_id = s.grade_id where p_subject is not null and gs.subject_id = p_subject
    union select s.profile_id from students s where p_course is null and p_grade is null and p_subject is null
  ) t join profiles p on p.id = t.uid and p.is_active and p.role = 'student';
  get diagnostics n = row_count;
  perform log_audit('announcement_sent', 'announcements', aid::text, jsonb_build_object('recipients', n));
  return n;
end $$;
revoke all on function send_announcement(text, text, uuid, uuid, uuid) from public, anon;
grant execute on function send_announcement(text, text, uuid, uuid, uuid) to authenticated;

-- ===== الدعم الفني =====
drop policy if exists tmsg_insert on support_messages;
create policy tmsg_insert on support_messages for insert to authenticated with check (
  sender_id = auth.uid() and exists (
    select 1 from support_tickets t where t.id = ticket_id and t.status <> 'closed' and (t.user_id = auth.uid() or is_admin())));

create or replace function trg_support_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare t support_tickets%rowtype;
begin
  select * into t from support_tickets where id = new.ticket_id;
  if new.sender_id = t.user_id then
    update support_tickets set status = 'open' where id = t.id;
    insert into notifications (user_id, title, body, link)
    select p.id, 'رسالة دعم جديدة', t.subject, '/admin/support?t=' || t.id from profiles p where p.role in ('admin','super_admin') and p.is_active;
  else
    update support_tickets set status = 'answered' where id = t.id;
    insert into notifications (user_id, title, body, link)
    values (t.user_id, 'ردّت الإدارة على طلبك', t.subject, case (select role from profiles where id = t.user_id) when 'teacher' then '/teacher/support?t=' else '/student/support?t=' end || t.id);
  end if;
  return new;
end $$;
drop trigger if exists trg_support_msg on support_messages;
create trigger trg_support_msg after insert on support_messages for each row execute function trg_support_message();

-- ===== التقارير (للمديرين فقط) =====
create or replace function admin_report() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not is_admin() then raise exception 'للمديرين فقط'; end if;
  select jsonb_build_object(
    'totals', jsonb_build_object(
      'students', (select count(*) from profiles where role = 'student'),
      'teachers', (select count(*) from profiles where role = 'teacher'),
      'courses', (select count(*) from courses where deleted_at is null),
      'lessons', (select count(*) from lessons where deleted_at is null),
      'exams', (select count(*) from exams where deleted_at is null),
      'active_enrollments', (select count(*) from enrollments where is_active and (expires_at is null or expires_at > now())),
      'new_students_30d', (select count(*) from profiles where role = 'student' and created_at > now() - interval '30 days'),
      'revenue_total', coalesce((select sum(amount) from payments where status = 'succeeded'), 0),
      'revenue_30d', coalesce((select sum(amount) from payments where status = 'succeeded' and created_at > now() - interval '30 days'), 0)),
    'registrations', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'count', c) order by d) from (
        select (created_at at time zone 'Africa/Cairo')::date d, count(*) c from profiles where role = 'student' and created_at > now() - interval '30 days' group by 1) x), '[]'),
    'revenue_by_month', coalesce((select jsonb_agg(jsonb_build_object('month', m, 'amount', a) order by m) from (
        select to_char(created_at at time zone 'Africa/Cairo', 'YYYY-MM') m, sum(amount) a from payments where status = 'succeeded' and created_at > now() - interval '6 months' group by 1) x), '[]'),
    'top_courses', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'students', c) order by c desc) from (
        select co.title, count(*) c from enrollments e join courses co on co.id = e.course_id where e.is_active group by co.id, co.title order by c desc limit 10) x), '[]'),
    'exams', coalesce((select jsonb_agg(jsonb_build_object('title', title, 'attempts', a, 'avg_pct', avg_pct, 'pass_rate', pr)) from (
        select ex.title, count(r.attempt_id) a,
               round(avg(case when r.total > 0 then r.score / r.total * 100 end), 1) avg_pct,
               round(100.0 * count(*) filter (where r.passed) / nullif(count(r.attempt_id), 0), 1) pr
        from exams ex left join exam_results r on r.exam_id = ex.id and not r.needs_manual_grading
        where ex.deleted_at is null group by ex.id, ex.title order by ex.created_at desc limit 20) x), '[]'),
    'grades', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'students', c)) from (
        select g.name, count(s.profile_id) c from grades g left join students s on s.grade_id = g.id where g.deleted_at is null group by g.id, g.name order by g.sort_order) x), '[]')
  ) into r;
  return r;
end $$;
revoke all on function admin_report() from public, anon;
grant execute on function admin_report() to authenticated;
