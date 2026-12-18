-- مصريين في السويد: إخفاء حساب عن الجميع (الأدمن الرئيسي وحده يشوفه)
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في Supabase SQL Editor
-- (مشروع coojxzucfzvtciripkss، الدخول بـGitHub كـSvuru).
-- الحساب المخفي محظور فعلياً (ما يكتبش أي حاجة، بسياسات account_is_active
-- الموجودة) ومخفي تماماً عن الأعضاء ومساعدين الأدمن: لا بروفايله ولا
-- منشوراته وتعليقاته ورسايله وخدماته وإعلاناته. الأدمن الرئيسي وحده
-- يشوفه ويقدر يلغي الإخفاء ويرجّع الحساب نشط.

alter table public.profiles add column if not exists account_status text not null default 'active';
alter table public.profiles drop constraint if exists profiles_account_status_check;
alter table public.profiles add constraint profiles_account_status_check
  check (account_status in ('active','frozen','banned','closed','hidden'));

create or replace function public.is_main_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
create or replace function public.is_hidden_account(member_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select account_status from public.profiles where id = member_id), 'active') = 'hidden';
$$;
revoke all on function public.is_main_admin() from anon;
revoke all on function public.is_main_admin() from public;
revoke all on function public.is_hidden_account(uuid) from anon;
revoke all on function public.is_hidden_account(uuid) from public;
grant execute on function public.is_main_admin() to authenticated;
grant execute on function public.is_hidden_account(uuid) to authenticated;

-- حالة الحساب تتغير بيد الأدمن الرئيسي وحده (إخفاء وإلغاء إخفاء)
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
drop policy if exists profiles_update_main_admin on public.profiles;
create policy profiles_update_main_admin on public.profiles for update to authenticated
  using (public.is_main_admin()) with check (public.is_main_admin());

-- بروفايل المخفي ما يتقراش من الجدول مباشرة إلا للأدمن الرئيسي أو صاحبه
alter table public.profiles enable row level security;
drop policy if exists profiles_hidden_guard on public.profiles;
create policy profiles_hidden_guard on public.profiles as restrictive for select to authenticated
  using (account_status <> 'hidden' or public.is_main_admin() or id = auth.uid());

-- محتوى المخفي ما يتقراش لأي حد غير الأدمن الرئيسي (سياسات مقيدة
-- فوق السياسات الحالية، وبتتطبق بس على الجداول والأعمدة الموجودة فعلاً)
do $$
declare
  spec record;
  col text;
begin
  for spec in
    select * from (values
      ('posts', array['author_id','owner_id','user_id','created_by']),
      ('comments', array['author_id','owner_id','user_id','created_by']),
      ('chat_messages', array['author_id','sender_id','user_id','owner_id']),
      ('direct_messages', array['sender_id','author_id','user_id']),
      ('service_listings', array['owner_id','author_id','user_id','created_by']),
      ('member_photos', array['owner_id','user_id','author_id']),
      ('match_profiles', array['owner_id','user_id']),
      ('families', array['owner_id','created_by','user_id']),
      ('family_members', array['member_id','user_id']),
      ('group_members', array['member_id','user_id']),
      ('reactions', array['user_id','member_id','author_id']),
      ('rsvps', array['user_id','member_id']),
      ('notifications', array['actor_id','from_id','sender_id'])
    ) as t(tbl, cols)
  loop
    if to_regclass('public.' || spec.tbl) is null then continue; end if;
    select c into col from unnest(spec.cols) as c
      where exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = spec.tbl
                      and column_name = c)
      limit 1;
    if col is null then continue; end if;
    execute format('alter table public.%I enable row level security', spec.tbl);
    execute format('drop policy if exists %I on public.%I', spec.tbl || '_hidden_guard', spec.tbl);
    execute format(
      'create policy %I on public.%I as restrictive for select to authenticated '
      || 'using (public.is_main_admin() or not public.is_hidden_account(%I))',
      spec.tbl || '_hidden_guard', spec.tbl, col);
  end loop;
end $$;

-- العرض العام للبروفايلات: المخفي يظهر للأدمن الرئيسي وحده
alter table public.profiles add column if not exists show_address boolean not null default false;
alter table public.profiles add column if not exists show_phone boolean not null default false;
alter table public.profiles add column if not exists show_whatsapp boolean not null default false;
alter table public.profile_private add column if not exists address text not null default '';
alter table public.profile_private add column if not exists phone text not null default '';
alter table public.profile_private add column if not exists whatsapp text not null default '';
drop view if exists public.public_profiles;
create view public.public_profiles as
select p.id, p.display_name, p.photo_url, p.age, p.height_cm, p.city,
       p.origin_city, p.job, p.bio, p.created_at, p.is_admin, p.is_moderator,
       p.account_status, p.show_address, p.show_phone, p.show_whatsapp,
       case when p.show_address then nullif(pr.address, '') else null end as address,
       case when p.show_phone then nullif(pr.phone, '') else null end as phone,
       case when p.show_whatsapp then nullif(pr.whatsapp, '') else null end as whatsapp
from public.profiles p
left join public.profile_private pr on pr.id = p.id
where p.account_status <> 'hidden' or public.is_main_admin();
revoke all on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;

-- إعلانات الارتباط العامة: إعلان المخفي ما يظهرش لغير الأدمن الرئيسي،
-- حتى لو الإعلان بدون هوية (بنربط بجدول الإعلانات نفسه للتحقق)
do $$
declare
  def text;
begin
  if to_regclass('public.public_match_ads') is not null
     and to_regclass('public.match_profiles') is not null
     and exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'match_profiles'
                   and column_name = 'owner_id') then
    def := pg_get_viewdef('public.public_match_ads'::regclass, true);
    if def not like '%is_hidden_account%' then
      execute 'drop view public.public_match_ads';
      execute format(
        'create view public.public_match_ads as select v.* from (%s) v '
        || 'join public.match_profiles m on m.id = v.id '
        || 'where public.is_main_admin() or not public.is_hidden_account(m.owner_id)',
        rtrim(def, E' ;\n'));
      execute 'revoke all on public.public_match_ads from anon';
      execute 'grant select on public.public_match_ads to authenticated';
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';
