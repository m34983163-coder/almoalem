-- صور أغلفة الكورسات: مخزن عام للقراءة فقط (الصور للعرض في الصفحة الرئيسية).
-- لا توجد سياسات على storage.objects: الرفع يتم فقط بروابط موقّعة يصدرها الخادم بعد التحقق من الصلاحية.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('course-covers', 'course-covers', true, 5242880, array['image/jpeg','image/png','image/webp'])
    on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
  end if;
end $$;
