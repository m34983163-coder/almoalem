-- عمليات الإدارة الموثّقة (كلها تُسجَّل في audit_logs). قابل لإعادة التنفيذ.

create or replace function admin_set_enrollment_active(p_enrollment uuid, p_active boolean, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'للمديرين فقط'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'السبب مطلوب'; end if;
  update enrollments set is_active = p_active where id = p_enrollment;
  if not found then raise exception 'الاشتراك غير موجود'; end if;
  perform log_audit(case when p_active then 'enrollment_resumed' else 'enrollment_paused' end, 'enrollments', p_enrollment::text, jsonb_build_object('reason', p_reason));
end $$;

-- التجديد: يمتد من نهاية الاشتراك الحالي إن كان ساريًا، وإلا من الآن
drop function if exists admin_renew_enrollment(uuid, int, text);
create or replace function admin_renew_enrollment(p_enrollment uuid, p_days int, p_reason text, p_amount numeric default null) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare e enrollments%rowtype; new_end timestamptz;
begin
  if not is_admin() then raise exception 'للمديرين فقط'; end if;
  if p_days is null or p_days <= 0 or p_days > 3650 then raise exception 'عدد الأيام غير صحيح'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'السبب مطلوب'; end if;
  select * into e from enrollments where id = p_enrollment for update;
  if not found then raise exception 'الاشتراك غير موجود'; end if;
  new_end := greatest(now(), coalesce(e.expires_at, now())) + make_interval(days => p_days);
  if p_amount is not null and p_amount < 0 then raise exception 'المبلغ غير صحيح'; end if;
  update enrollments set expires_at = new_end, is_active = true where id = p_enrollment;
  if coalesce(p_amount, 0) > 0 then
    insert into payments (student_id, course_id, amount, provider, status, verified_at, verified_by)
    values (e.student_id, e.course_id, p_amount, 'manual', 'succeeded', now(), auth.uid());
  end if;
  perform log_audit('enrollment_renewed', 'enrollments', p_enrollment::text, jsonb_build_object('days', p_days, 'reason', p_reason, 'new_end', new_end, 'amount', p_amount));
  return new_end;
end $$;

create or replace function admin_set_user_active(p_user uuid, p_active boolean, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'للمديرين فقط'; end if;
  if p_user = auth.uid() then raise exception 'لا يمكنك تعطيل حسابك'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'السبب مطلوب'; end if;
  update profiles set is_active = p_active where id = p_user; -- المشغّل guard_profile_update يحمي حسابات المديرين
  if not found then raise exception 'المستخدم غير موجود'; end if;
  perform log_audit(case when p_active then 'user_enabled' else 'user_disabled' end, 'profiles', p_user::text, jsonb_build_object('reason', p_reason));
end $$;

create or replace function admin_set_role(p_user uuid, p_role app_role, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'للمديرين فقط'; end if;
  if p_user = auth.uid() then raise exception 'لا يمكنك تغيير دورك'; end if;
  if length(trim(coalesce(p_reason,''))) = 0 then raise exception 'السبب مطلوب'; end if;
  update profiles set role = p_role where id = p_user; -- المشغّل يشترط المدير العام للأدوار الإدارية
  if not found then raise exception 'المستخدم غير موجود'; end if;
  perform log_audit('role_changed', 'profiles', p_user::text, jsonb_build_object('role', p_role, 'reason', p_reason));
end $$;

revoke all on function admin_set_enrollment_active(uuid, boolean, text), admin_renew_enrollment(uuid, int, text, numeric),
  admin_set_user_active(uuid, boolean, text), admin_set_role(uuid, app_role, text) from public, anon;
grant execute on function admin_set_enrollment_active(uuid, boolean, text), admin_renew_enrollment(uuid, int, text, numeric),
  admin_set_user_active(uuid, boolean, text), admin_set_role(uuid, app_role, text) to authenticated;
