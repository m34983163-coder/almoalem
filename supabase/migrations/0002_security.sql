-- المُعَلِّم: الدوال الأمنية، المشغّلات، وسياسات RLS. قابل لإعادة التنفيذ.

-- ===== دوال مساعدة (security definer لتفادي التكرار اللانهائي في RLS) =====
create or replace function auth_role() returns app_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and is_active
$$;
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth_role() in ('admin','super_admin'), false)
$$;
create or replace function is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth_role() = 'super_admin', false)
$$;
create or replace function owns_course(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from courses c where c.id = cid and c.teacher_id = auth.uid()) and auth_role() = 'teacher'
$$;
create or replace function has_course_access(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and auth_role() is not null and (
    is_admin() or owns_course(cid)
    or exists (
      select 1 from courses c
      where c.id = cid and c.is_published and c.deleted_at is null
        and (c.is_free or exists (
          select 1 from enrollments e
          where e.course_id = c.id and e.student_id = auth.uid() and e.is_active
            and (e.expires_at is null or e.expires_at > now())))
    )
  )
$$;
create or replace function course_visible(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from courses c where c.id = cid and c.deleted_at is null
    and (c.is_published or c.teacher_id = auth.uid() or is_admin()))
$$;
create or replace function exam_course(eid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select course_id from exams where id = eid
$$;
create or replace function my_grade() returns uuid
language sql stable security definer set search_path = public as $$
  select grade_id from students where profile_id = auth.uid()
$$;

-- ===== إنشاء الملف الشخصي عند التسجيل: الدور دائمًا student =====
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare g uuid; meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into profiles (id, role, full_name, phone, email)
  values (new.id, 'student', coalesce(meta->>'full_name',''), nullif(meta->>'phone',''), new.email);
  begin g := (meta->>'grade_id')::uuid; exception when others then g := null; end;
  if g is not null and not exists (select 1 from grades where id = g and is_active and deleted_at is null) then g := null; end if;
  insert into students (profile_id, grade_id, governorate) values (new.id, g, nullif(meta->>'governorate',''));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ===== منع تغيير الدور/التفعيل إلا من مدير =====
create or replace function guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;            -- service_role / تهيئة الخادم
  if (new.role is distinct from old.role) or (new.is_active is distinct from old.is_active) then
    if not is_admin() then raise exception 'غير مسموح بتغيير الدور أو حالة الحساب'; end if;
    if (new.role in ('admin','super_admin') or old.role in ('admin','super_admin')) and not is_super_admin() then
      raise exception 'تعديل المديرين لا يتم إلا بواسطة المدير العام';
    end if;
  end if;
  if new.id <> old.id then raise exception 'لا يمكن تغيير المعرّف'; end if;
  return new;
end $$;
drop trigger if exists trg_guard_profile on profiles;
create trigger trg_guard_profile before update on profiles for each row execute function guard_profile_update();

-- مدرس جديد: عند تحويل الدور إلى teacher يُنشأ سجل teachers
create or replace function sync_teacher_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'teacher' then insert into teachers(profile_id) values (new.id) on conflict do nothing; end if;
  return new;
end $$;
drop trigger if exists trg_sync_teacher on profiles;
create trigger trg_sync_teacher after insert or update of role on profiles for each row execute function sync_teacher_row();

-- إجمالي درجة الامتحان يُحسب تلقائيًا من الأسئلة
create or replace function refresh_exam_total() returns trigger
language plpgsql security definer set search_path = public as $$
declare eid uuid := coalesce(new.exam_id, old.exam_id);
begin
  if eid is not null then
    update exams set total_marks = coalesce((select sum(marks) from questions where exam_id = eid and deleted_at is null),0) where id = eid;
  end if;
  return null;
end $$;
drop trigger if exists trg_refresh_total on questions;
create trigger trg_refresh_total after insert or update or delete on questions for each row execute function refresh_exam_total();

-- ===== عروض عامة محدودة الأعمدة =====
create or replace view public_courses as
  select c.id, c.title, c.description, c.cover_url, c.price, c.is_free, c.stage_id, c.grade_id, c.subject_id,
         p.full_name as teacher_name, s.name as subject_name
  from courses c
  join profiles p on p.id = c.teacher_id
  left join subjects s on s.id = c.subject_id
  where c.is_published and c.deleted_at is null;

create or replace view public_teachers as
  select p.id, p.full_name, p.avatar_url, t.bio, t.is_featured
  from teachers t join profiles p on p.id = t.profile_id where p.is_active;

-- ===== التمييز في الصفحة الرئيسية للمدير فقط =====
create or replace function guard_teacher_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.is_featured is distinct from old.is_featured and not is_admin() then
    raise exception 'تمييز المدرسين للمدير فقط';
  end if;
  if new.profile_id <> old.profile_id then raise exception 'لا يمكن تغيير المعرّف'; end if;
  return new;
end $$;
drop trigger if exists trg_guard_teacher on teachers;
create trigger trg_guard_teacher before update on teachers for each row execute function guard_teacher_update();
