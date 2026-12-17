-- مصريين في السويد: مساعد أدمن بصلاحيات أقل من الأدمن الرئيسي
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في Supabase SQL Editor
-- (مشروع coojxzucfzvtciripkss، الدخول بـGitHub كـSvuru)، بعد أو مع
-- ملف supabase-admin-delete.sql.
-- ميرو وحده (miro@outlook.ie) يرقّي وينزّل مساعدين الأدمن.
-- المساعد يساعد في حذف/تعديل المحتوى المنشور وإدارة المجموعات، لكن
-- ما يرقّيش ولا ينزّل حد، ولا يمسح أو يعدّل حساب/محتوى الأدمن الرئيسي،
-- ولا يغيّر صلاحياته هو.

alter table public.profiles add column if not exists is_moderator boolean not null default false;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
      or coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or coalesce((select is_moderator from public.profiles where id = auth.uid()), false);
$$;
revoke all on function public.is_admin() from anon;
revoke all on function public.is_moderator() from anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_moderator() to authenticated;

-- الأدوار تتغير بيد ميرو وحده، وحساب الأدمن الرئيسي ما يتعدّلش بيد غيره
create or replace function public.protect_roles() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'authenticated'
     and coalesce(lower(auth.jwt() ->> 'email'), '') <> 'miro@outlook.ie' then
    if new.is_admin is distinct from old.is_admin
       or new.is_moderator is distinct from old.is_moderator then
      new.is_admin := old.is_admin;
      new.is_moderator := old.is_moderator;
    end if;
    if old.is_admin and auth.uid() <> old.id then
      raise exception 'حساب الأدمن الرئيسي ما يتعدّلش بيد غيره';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists protect_roles on public.profiles;
create trigger protect_roles before update on public.profiles
  for each row execute function public.protect_roles();

-- ميرو يقدر يعدّل بروفايل أي عضو عشان الترقية والتنزيل
drop policy if exists profiles_update_main_admin on public.profiles;
create policy profiles_update_main_admin on public.profiles for update to authenticated
  using (coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie')
  with check (coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie');

-- حذف المحتوى المنشور: الأدمن أو مساعده، من غير محتوى الأدمن الرئيسي
drop policy if exists posts_delete_admin on public.posts;
create policy posts_delete_admin on public.posts for delete to authenticated
  using (public.is_moderator()
         and (public.is_admin()
              or author_id not in (select id from public.profiles where is_admin)));
drop policy if exists comments_delete_admin on public.comments;
create policy comments_delete_admin on public.comments for delete to authenticated
  using (public.is_moderator()
         and (public.is_admin()
              or author_id not in (select id from public.profiles where is_admin)));
drop policy if exists services_delete_admin on public.service_listings;
create policy services_delete_admin on public.service_listings for delete to authenticated
  using (public.is_moderator()
         and (public.is_admin()
              or owner_id not in (select id from public.profiles where is_admin)));
drop policy if exists match_delete_admin on public.match_profiles;
create policy match_delete_admin on public.match_profiles for delete to authenticated
  using (public.is_moderator()
         and (public.is_admin()
              or owner_id not in (select id from public.profiles where is_admin)));
drop policy if exists chat_delete_admin on public.chat_messages;
create policy chat_delete_admin on public.chat_messages for delete to authenticated
  using (public.is_moderator()
         and (public.is_admin()
              or sender_id not in (select id from public.profiles where is_admin)));
drop policy if exists families_delete_admin on public.families;
create policy families_delete_admin on public.families for delete to authenticated
  using (public.is_moderator());

-- تعديل البوستات: الأدمن أو مساعده، من غير بوستات الأدمن الرئيسي
drop policy if exists posts_update_admin on public.posts;
create policy posts_update_admin on public.posts for update to authenticated
  using (public.is_moderator()
         and (public.is_admin()
              or author_id not in (select id from public.profiles where is_admin)))
  with check (public.is_moderator()
         and (public.is_admin()
              or author_id not in (select id from public.profiles where is_admin)));

-- إدارة المجموعات: الأدمن أو مساعده
drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups for insert to authenticated
  with check (public.is_moderator() and created_by = auth.uid());
drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups for update to authenticated
  using (public.is_moderator()) with check (public.is_moderator());
drop policy if exists groups_delete on public.groups;
create policy groups_delete on public.groups for delete to authenticated
  using (public.is_moderator());
drop policy if exists group_members_leave on public.group_members;
create policy group_members_leave on public.group_members for delete to authenticated
  using (member_id = auth.uid() or public.is_moderator());

-- شارة مساعد الأدمن تظهر في البروفايلات العامة
alter table public.profiles add column if not exists account_status text not null default 'active';
alter table public.profiles add column if not exists show_phone boolean not null default false;
alter table public.profile_private add column if not exists phone text not null default '';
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
