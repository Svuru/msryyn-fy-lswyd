-- مصريين في السويد: خصوصية العنوان والتليفون والواتساب + اطلاع الأدمن الرئيسي
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في Supabase SQL Editor
-- (مشروع coojxzucfzvtciripkss، الدخول بـGitHub كـSvuru).
-- كل عضو يختار إظهار/إخفاء كل بيان لوحده، والاختيار محفوظ في حسابه.
-- المخفي ما يظهرش للأعضاء ولا مساعدين الأدمن؛ الأدمن الرئيسي وحده
-- (miro@outlook.ie) يقدر يطّلع عليه عند الطوارئ عن طريق الدالة الآمنة دي.

alter table public.profiles add column if not exists show_address boolean not null default false;
alter table public.profiles add column if not exists show_phone boolean not null default false;
alter table public.profiles add column if not exists show_whatsapp boolean not null default false;
alter table public.profile_private add column if not exists address text not null default '';
alter table public.profile_private add column if not exists phone text not null default '';
alter table public.profile_private add column if not exists whatsapp text not null default '';

create or replace function public.is_main_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
revoke all on function public.is_main_admin() from anon;
revoke all on function public.is_main_admin() from public;
grant execute on function public.is_main_admin() to authenticated;

-- البيانات الخاصة نفسها: صاحبها بس من الجدول مباشرة.
alter table public.profile_private enable row level security;
drop policy if exists profile_private_owner on public.profile_private;
create policy profile_private_owner on public.profile_private for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- اطلاع إداري لعضو واحد: الأدمن الرئيسي وحده، حتى لو البيانات مخفية.
create or replace function public.admin_member_private(member_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  result jsonb;
begin
  if not public.is_main_admin() then
    raise exception 'الاطلاع على البيانات الخاصة للأدمن الرئيسي بس';
  end if;
  select jsonb_build_object(
    'address', coalesce(pr.address, ''),
    'phone', coalesce(pr.phone, ''),
    'whatsapp', coalesce(pr.whatsapp, ''),
    'show_address', coalesce(p.show_address, false),
    'show_phone', coalesce(p.show_phone, false),
    'show_whatsapp', coalesce(p.show_whatsapp, false)
  ) into result
  from public.profiles p
  left join public.profile_private pr on pr.id = p.id
  where p.id = member_id;
  return coalesce(result, jsonb_build_object(
    'address', '', 'phone', '', 'whatsapp', '',
    'show_address', false, 'show_phone', false, 'show_whatsapp', false));
end $$;
revoke all on function public.admin_member_private(uuid) from anon;
revoke all on function public.admin_member_private(uuid) from public;
grant execute on function public.admin_member_private(uuid) to authenticated;

-- العرض العام: يرجّع اختيارات الإظهار نفسها (عشان تفضل متعلمة بعد
-- إعادة الفتح)، والبيان نفسه بس لو صاحبه مفعّل إظهاره.
drop view if exists public.public_profiles;
create view public.public_profiles as
select p.id, p.display_name, p.photo_url, p.age, p.height_cm, p.city,
       p.origin_city, p.job, p.bio, p.created_at, p.is_admin, p.is_moderator,
       p.account_status, p.show_address, p.show_phone, p.show_whatsapp,
       case when p.show_address then nullif(pr.address, '') else null end as address,
       case when p.show_phone then nullif(pr.phone, '') else null end as phone,
       case when p.show_whatsapp then nullif(pr.whatsapp, '') else null end as whatsapp
from public.profiles p
left join public.profile_private pr on pr.id = p.id;
revoke all on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;
notify pgrst, 'reload schema';
