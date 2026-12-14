-- بنك الأسئلة: سحب أسئلة عشوائية من البنك إلى امتحان حسب توزيع الصعوبة. قابل لإعادة التنفيذ.
-- الأسئلة تُنسخ (مع الخيارات ومفتاح الإجابة) فلا يتأثر الامتحان بتعديل البنك لاحقًا.

create or replace function add_random_bank_questions(p_exam uuid, p_subject uuid, p_easy int, p_medium int, p_hard int) returns int
language plpgsql security definer set search_path = public as $$
declare
  e exams%rowtype; d int; want int; got int; total int := 0; src record; new_q uuid; o record; new_o uuid; correct_new uuid;
begin
  select * into e from exams where id = p_exam and deleted_at is null;
  if not found then raise exception 'الامتحان غير موجود'; end if;
  if not (is_admin() or owns_course(e.course_id)) then raise exception 'غير مسموح'; end if;
  if least(p_easy, p_medium, p_hard) < 0 then raise exception 'العدد غير صحيح'; end if;
  if exists (select 1 from exam_attempts where exam_id = p_exam) then raise exception 'لا يمكن تعديل أسئلة امتحان بدأ الطلاب حله'; end if;

  for d in 1..3 loop
    want := case d when 1 then p_easy when 2 then p_medium else p_hard end;
    continue when want = 0;
    select count(*) into got from questions q
      where q.exam_id is null and q.deleted_at is null and q.difficulty = d
        and (p_subject is null or q.subject_id = p_subject)
        and (is_admin() or q.owner_id = auth.uid());
    if got < want then
      raise exception 'البنك يحتوي % سؤالًا فقط من مستوى الصعوبة % والمطلوب %', got, d, want;
    end if;
    for src in
      select q.* from questions q
      where q.exam_id is null and q.deleted_at is null and q.difficulty = d
        and (p_subject is null or q.subject_id = p_subject)
        and (is_admin() or q.owner_id = auth.uid())
      order by random() limit want
    loop
      insert into questions (owner_id, exam_id, subject_id, lesson_id, type, body, image_url, difficulty, marks, sort_order)
      values (src.owner_id, p_exam, src.subject_id, src.lesson_id, src.type, src.body, src.image_url, src.difficulty, src.marks, total + 1)
      returning id into new_q;
      correct_new := null;
      for o in select * from question_options where question_id = src.id order by sort_order loop
        insert into question_options (question_id, text, sort_order) values (new_q, o.text, o.sort_order) returning id into new_o;
        if exists (select 1 from question_keys k where k.question_id = src.id and k.correct_option_id = o.id) then correct_new := new_o; end if;
      end loop;
      insert into question_keys (question_id, correct_option_id, correct_bool, correct_text, explanation)
      select new_q, correct_new, k.correct_bool, k.correct_text, k.explanation from question_keys k where k.question_id = src.id;
      total := total + 1;
    end loop;
  end loop;
  perform log_audit('random_exam_questions', 'exams', p_exam::text, jsonb_build_object('added', total));
  return total;
end $$;
revoke all on function add_random_bank_questions(uuid, uuid, int, int, int) from public, anon;
grant execute on function add_random_bank_questions(uuid, uuid, int, int, int) to authenticated;

-- منع تعديل أسئلة امتحان بدأ الطلاب حله (يحمي عدالة الدرجات)
create or replace function guard_question_edit() returns trigger
language plpgsql security definer set search_path = public as $$
declare eid uuid := coalesce(old.exam_id, new.exam_id);
begin
  if eid is not null and exists (select 1 from exam_attempts where exam_id = eid) then
    if tg_op = 'UPDATE' and new.deleted_at is not null and old.deleted_at is null then
      raise exception 'لا يمكن حذف سؤال من امتحان بدأ الطلاب حله';
    end if;
    if tg_op = 'DELETE' then raise exception 'لا يمكن حذف سؤال من امتحان بدأ الطلاب حله'; end if;
    if tg_op = 'UPDATE' and (new.marks is distinct from old.marks or new.type is distinct from old.type) then
      raise exception 'لا يمكن تغيير درجة أو نوع سؤال في امتحان بدأ الطلاب حله';
    end if;
    if tg_op = 'INSERT' then raise exception 'لا يمكن إضافة أسئلة لامتحان بدأ الطلاب حله'; end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists trg_guard_question_edit on questions;
create trigger trg_guard_question_edit before insert or update or delete on questions for each row execute function guard_question_edit();
