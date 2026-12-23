-- مصريين في السويد — تفعيل صفحة بلاغات الأدمن وحذف الحساب من جوه البرنامج
-- يتشغّل مرة واحدة في Supabase SQL Editor (مشروع msryyn-fy-lswyd).
-- آمن للتشغيل أكتر من مرة.

-- 1) الأدمن الرئيسي يقدر يقرأ البلاغات ويمسح اللي اتعامل معاه.
--    الأعضاء يفضلوا يقدروا يبعتوا بلاغ بس (reports_insert موجودة أصلاً).
drop policy if exists reports_admin_read on public.reports;
create policy reports_admin_read on public.reports for select to authenticated
  using (exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.is_admin = true));

drop policy if exists reports_admin_delete on public.reports;
create policy reports_admin_delete on public.reports for delete to authenticated
  using (exists (select 1 from public.profiles p
                 where p.id = auth.uid() and p.is_admin = true));

-- 2) حذف الحساب من جوه البرنامج: العضو يمسح حسابه هو بس.
--    مسح مستخدم auth بيمسح بالتسلسل (cascade) البروفايل والمحتوى المرتبط بيه.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
