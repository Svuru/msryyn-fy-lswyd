-- مصريين في السويد: الأدمن الوحيد miro@outlook.ie
-- هو بس اللي يضيف/يعدّل/يحذف مجموعات. الأعضاء ينشروا ويتفاعلوا وينضموا عادي.
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في SQL Editor.
alter table public.profiles add column if not exists is_admin boolean not null default false;
update public.profiles p set is_admin = true
from auth.users u where u.id = p.id and lower(u.email) = 'miro@outlook.ie';

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
      or coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

-- محدش يقدر يعلّم نفسه أدمن من بروفايله
create or replace function public.protect_is_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_admin is distinct from old.is_admin
     and coalesce(lower(auth.jwt() ->> 'email'), '') <> 'miro@outlook.ie'
     and auth.role() = 'authenticated' then
    new.is_admin := old.is_admin;
  end if;
  return new;
end $$;
drop trigger if exists protect_is_admin on public.profiles;
create trigger protect_is_admin before update on public.profiles
  for each row execute function public.protect_is_admin();

-- حساب الأدمن يبقى أدمن تلقائياً عند إنشاء حسابه
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, is_admin)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'display_name',''),
                   nullif(new.raw_user_meta_data->>'full_name',''),
                   nullif(new.raw_user_meta_data->>'name',''),
                   nullif(split_part(coalesce(new.email,''),'@',1),''),
                   'عضو جديد'),
          lower(coalesce(new.email,'')) = 'miro@outlook.ie')
  on conflict (id) do update set is_admin = excluded.is_admin or public.profiles.is_admin;
  insert into public.profile_private (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- المجموعات: قراءة وانضمام للمسجلين، وإنشاء وتعديل وحذف للأدمن بس
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('groups','group_members') loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;
create policy groups_read on public.groups for select to authenticated using (true);
create policy groups_insert on public.groups for insert to authenticated
  with check (public.is_admin() and created_by = auth.uid());
create policy groups_update on public.groups for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy groups_delete on public.groups for delete to authenticated
  using (public.is_admin());
create policy group_members_read on public.group_members for select to authenticated using (true);
create policy group_members_join on public.group_members for insert to authenticated
  with check (member_id = auth.uid());
create policy group_members_leave on public.group_members for delete to authenticated
  using (member_id = auth.uid() or public.is_admin());

-- شارة الأدمن تظهر في البروفايلات العامة
create or replace view public.public_profiles as
select p.id, p.display_name, p.photo_url, p.age, p.height_cm, p.city,
       p.origin_city, p.job, p.bio, p.created_at, p.is_admin,
       case when p.show_address then pr.address else null end as address,
       case when p.show_whatsapp then pr.whatsapp else null end as whatsapp
from public.profiles p
left join public.profile_private pr on pr.id = p.id;
revoke all on public.public_profiles from anon;
grant select on public.public_profiles to authenticated;
notify pgrst, 'reload schema';
