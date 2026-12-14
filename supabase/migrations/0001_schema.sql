-- المُعَلِّم: المخطط الأساسي. قابل لإعادة التنفيذ (idempotent).
create extension if not exists pgcrypto;

do $$ begin
  create type app_role as enum ('student','teacher','admin','super_admin');
exception when duplicate_object then null; end $$;
do $$ begin
  create type question_type as enum ('mcq','true_false','short_answer','essay');
exception when duplicate_object then null; end $$;
do $$ begin
  create type attempt_status as enum ('in_progress','submitted','graded');
exception when duplicate_object then null; end $$;
do $$ begin
  create type payment_status as enum ('pending','succeeded','failed','refunded');
exception when duplicate_object then null; end $$;
do $$ begin
  create type ticket_status as enum ('open','answered','closed');
exception when duplicate_object then null; end $$;

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ===== الهيكل الدراسي =====
create table if not exists academic_stages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  sort_order int not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists grades (
  id uuid primary key default gen_random_uuid(),
  stage_id uuid not null references academic_stages(id) on delete restrict,
  name text not null check (length(trim(name)) > 0),
  sort_order int not null default 0,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  is_active boolean not null default true,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists grade_subjects (
  grade_id uuid not null references grades(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  primary key (grade_id, subject_id)
);

-- ===== الحسابات =====
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role app_role not null default 'student',
  full_name text not null default '',
  phone text unique,
  email text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists students (
  profile_id uuid primary key references profiles(id) on delete cascade,
  grade_id uuid references grades(id) on delete set null,
  governorate text
);
create table if not exists teachers (
  profile_id uuid primary key references profiles(id) on delete cascade,
  bio text,
  is_featured boolean not null default false
);

-- ===== الكورسات =====
create table if not exists courses (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references profiles(id) on delete restrict,
  stage_id uuid references academic_stages(id) on delete set null,
  grade_id uuid references grades(id) on delete set null,
  subject_id uuid references subjects(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  description text,
  cover_url text,
  is_free boolean not null default false,
  price numeric(10,2) not null default 0 check (price >= 0),
  access_days int check (access_days is null or access_days > 0),
  is_published boolean not null default false,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_free or price > 0)
);
create table if not exists course_sections (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  section_id uuid references course_sections(id) on delete set null,
  title text not null,
  description text,
  duration_seconds int check (duration_seconds is null or duration_seconds >= 0),
  is_free_preview boolean not null default false,
  sort_order int not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- روابط الفيديو والملفات في جدول منفصل حتى لا تُكشف لغير المصرّح لهم
create table if not exists lesson_media (
  lesson_id uuid primary key references lessons(id) on delete cascade,
  video_provider text check (video_provider in ('youtube','vimeo','bunny','url')),
  video_ref text
);
create table if not exists lesson_attachments (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references lessons(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  storage_path text not null,
  is_free boolean not null default false,
  created_at timestamptz not null default now()
);

-- ===== التسجيل والاشتراكات والمدفوعات =====
create table if not exists enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  course_id uuid not null references courses(id) on delete cascade,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  is_active boolean not null default true,
  source text not null default 'free' check (source in ('free','payment','manual')),
  granted_by uuid references profiles(id),
  grant_reason text,
  created_at timestamptz not null default now(),
  unique (student_id, course_id),
  check (source <> 'manual' or (granted_by is not null and length(trim(coalesce(grant_reason,''))) > 0))
);
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete restrict,
  course_id uuid references courses(id) on delete set null,
  amount numeric(10,2) not null check (amount >= 0),
  currency text not null default 'EGP',
  provider text,
  provider_ref text,
  status payment_status not null default 'pending',
  verified_at timestamptz,
  verified_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  unique (provider, provider_ref)
);
create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  enrollment_id uuid references enrollments(id) on delete cascade,
  payment_id uuid references payments(id) on delete set null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  status text not null default 'active' check (status in ('active','paused','expired')),
  created_at timestamptz not null default now()
);

-- ===== الامتحانات =====
create table if not exists exams (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  duration_minutes int not null check (duration_minutes > 0),
  total_marks numeric(7,2) not null default 0,
  pass_marks numeric(7,2) not null default 0 check (pass_marks >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  max_attempts int not null default 1 check (max_attempts > 0),
  show_result boolean not null default true,
  show_answers boolean not null default false,
  is_published boolean not null default false,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete restrict,
  exam_id uuid references exams(id) on delete cascade,
  subject_id uuid references subjects(id) on delete set null,
  lesson_id uuid references lessons(id) on delete set null,
  type question_type not null,
  body text not null,
  image_url text,
  difficulty smallint not null default 2 check (difficulty between 1 and 3),
  marks numeric(6,2) not null default 1 check (marks > 0),
  sort_order int not null default 0,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references questions(id) on delete cascade,
  text text not null,
  sort_order int not null default 0
);
-- مفتاح الإجابة منفصل: لا يقرؤه الطلاب أبدًا
create table if not exists question_keys (
  question_id uuid primary key references questions(id) on delete cascade,
  correct_option_id uuid references question_options(id) on delete set null,
  correct_bool boolean,
  correct_text text[],
  explanation text
);
create table if not exists exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references exams(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  attempt_no int not null,
  status attempt_status not null default 'in_progress',
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  unique (exam_id, student_id, attempt_no)
);
create table if not exists student_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references exam_attempts(id) on delete cascade,
  question_id uuid not null references questions(id) on delete cascade,
  option_id uuid references question_options(id) on delete set null,
  bool_answer boolean,
  text_answer text,
  is_correct boolean,
  awarded_marks numeric(6,2),
  unique (attempt_id, question_id)
);
create table if not exists exam_results (
  attempt_id uuid primary key references exam_attempts(id) on delete cascade,
  exam_id uuid not null references exams(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  score numeric(7,2) not null,
  total numeric(7,2) not null,
  passed boolean not null,
  needs_manual_grading boolean not null default false,
  created_at timestamptz not null default now()
);

-- ===== التقدم والإشعارات والدعم والإعدادات =====
create table if not exists lesson_progress (
  student_id uuid not null references profiles(id) on delete cascade,
  lesson_id uuid not null references lessons(id) on delete cascade,
  last_position_seconds int not null default 0 check (last_position_seconds >= 0),
  watched_seconds int not null default 0 check (watched_seconds >= 0),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);
create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text not null,
  course_id uuid references courses(id) on delete cascade,
  grade_id uuid references grades(id) on delete cascade,
  subject_id uuid references subjects(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  body text,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  subject text not null,
  status ticket_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists support_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references support_tickets(id) on delete cascade,
  sender_id uuid not null references profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create table if not exists platform_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);
create table if not exists audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references profiles(id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- فهارس
create index if not exists idx_grades_stage on grades(stage_id);
create index if not exists idx_courses_teacher on courses(teacher_id);
create index if not exists idx_courses_grade on courses(grade_id);
create index if not exists idx_courses_published on courses(is_published) where deleted_at is null;
create index if not exists idx_lessons_course on lessons(course_id, sort_order);
create index if not exists idx_enroll_student on enrollments(student_id);
create index if not exists idx_exams_course on exams(course_id);
create index if not exists idx_questions_exam on questions(exam_id);
create index if not exists idx_attempts_student on exam_attempts(student_id, exam_id);
create index if not exists idx_notif_user on notifications(user_id, is_read);
create index if not exists idx_tickets_user on support_tickets(user_id);
create index if not exists idx_audit_created on audit_logs(created_at desc);

-- updated_at
do $$ declare t text; begin
  foreach t in array array['academic_stages','grades','subjects','profiles','courses','lessons','exams','support_tickets'] loop
    execute format('drop trigger if exists trg_%1$s_updated on %1$s', t);
    execute format('create trigger trg_%1$s_updated before update on %1$s for each row execute function set_updated_at()', t);
  end loop;
end $$;
