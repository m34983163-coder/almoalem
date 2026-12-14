-- مخزن الملفات الخاص. لا توجد سياسات على storage.objects عمدًا:
-- لا يصل أي عميل للمخزن مباشرة. الرفع والتحميل يتمان فقط بروابط موقّعة قصيرة العمر
-- يصدرها الخادم بعد التحقق من الصلاحية (RLS على lesson_attachments).
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('course-files', 'course-files', false, 52428800, array['application/pdf'])
    on conflict (id) do update set public = false, file_size_limit = 52428800, allowed_mime_types = array['application/pdf'];
  end if;
end $$;
