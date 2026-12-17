-- مصريين في السويد: عدّاد مساحة التخزين للأدمن الرئيسي بس
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في Supabase SQL Editor
-- (مشروع coojxzucfzvtciripkss، الدخول بـGitHub كـSvuru).
-- الدالة admin_storage_stats بترجع: مساحة الصور/الملفات المستخدمة وعددها،
-- وعدد الأعضاء والبوستات. ما حدش يقدر يقرأها غير الأدمن الرئيسي
-- (miro@outlook.ie)، وباقي الأعضاء والزوار بيترفضوا.

create or replace function public.is_main_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
revoke all on function public.is_main_admin() from anon;
grant execute on function public.is_main_admin() to authenticated;

create or replace function public.admin_storage_stats() returns jsonb
language plpgsql stable security definer set search_path = public, storage as $$
declare
  result jsonb;
begin
  if not public.is_main_admin() then
    raise exception 'عدّاد مساحة التخزين للأدمن الرئيسي بس';
  end if;
  select jsonb_build_object(
    'storage_bytes', coalesce((select sum(coalesce((metadata ->> 'size')::bigint, 0))
                               from storage.objects where bucket_id = 'photos'), 0),
    'storage_files', (select count(*) from storage.objects where bucket_id = 'photos'),
    'members', (select count(*) from public.profiles),
    'posts', (select count(*) from public.posts)
  ) into result;
  return result;
end $$;
revoke all on function public.admin_storage_stats() from anon;
revoke all on function public.admin_storage_stats() from public;
grant execute on function public.admin_storage_stats() to authenticated;
notify pgrst, 'reload schema';
