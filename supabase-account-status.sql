-- مصريين في السويد: تجميد/حظر/إغلاق الحسابات المخالفة (الأدمن الرئيسي وحده)
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في Supabase SQL Editor
-- (مشروع coojxzucfzvtciripkss، الدخول بـGitHub كـSvuru).

alter table public.profiles add column if not exists account_status text not null default 'active';
alter table public.profiles drop constraint if exists profiles_account_status_check;
alter table public.profiles add constraint profiles_account_status_check
  check (account_status in ('active','frozen','banned','closed'));

create or replace function public.is_main_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
create or replace function public.account_is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_main_admin()
      or coalesce((select account_status from public.profiles where id = auth.uid()), 'active') = 'active';
$$;
revoke all on function public.is_main_admin() from anon;
revoke all on function public.account_is_active() from anon;
grant execute on function public.is_main_admin() to authenticated;
grant execute on function public.account_is_active() to authenticated;

-- حالة الحساب تتغير بيد ميرو وحده
create or replace function public.protect_account_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'authenticated' and not public.is_main_admin() then
    new.account_status := old.account_status;
  end if;
  return new;
end $$;
drop trigger if exists protect_account_status on public.profiles;
create trigger protect_account_status before update on public.profiles
  for each row execute function public.protect_account_status();

-- ميرو يقدر يعدّل بروفايل أي عضو عشان التجميد/الحظر/الإغلاق وفكّهم
drop policy if exists profiles_update_main_admin on public.profiles;
create policy profiles_update_main_admin on public.profiles for update to authenticated
  using (public.is_main_admin()) with check (public.is_main_admin());

-- المجمد/المحظور/المقفول ما يكتبش أي حاجة (سياسات مقيدة بتتطبق فوق السياسات الحالية)
do $$
declare t text;
begin
  foreach t in array array[
    'posts','comments','reactions','rsvps','chat_messages','direct_messages',
    'service_listings','match_profiles','match_messages','match_interests',
    'match_conversations','match_photos','member_photos','groups','group_members',
    'families','family_members','reports'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('drop policy if exists %I on public.%I', t || '_active_only', t);
      execute format(
        'create policy %I on public.%I as restrictive for all to authenticated '
        || 'using (public.account_is_active()) with check (public.account_is_active())',
        t || '_active_only', t);
    end if;
  end loop;
end $$;

-- حالة الحساب تظهر في البروفايلات العامة (شارة مجمد/محظور + معرفة صاحب الحساب بحالته)
alter table public.profiles add column if not exists show_phone boolean not null default false;
alter table public.profile_private add column if not exists phone text not null default '';
drop view if exists public.public_profiles;
create view public.public_profiles as
select p.id, p.display_name, p.photo_url, p.age, p.height_cm, p.city,
       p.origin_city, p.job, p.bio, p.created_at, p.is_admin, p.is_moderator,
       p.account_status,
       p.show_address, p.show_phone, p.show_whatsapp,
       case when p.show_address then nullif(pr.address, '') else null end as address,
       case when p.show_phone then nullif(pr.phone, '') else null end as phone,
       case when p.show_whatsapp then nullif(pr.whatsapp, '') else null end as whatsapp
from public.profiles p
left join public.profile_private pr on pr.id = p.id;
revoke all on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;
notify pgrst, 'reload schema';
