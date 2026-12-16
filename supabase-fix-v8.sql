-- ============================================================
-- مصريين في السويد — إصلاح قاعدة البيانات v8 (آمن للتكرار)
-- شغّله مرة واحدة في Supabase SQL Editor لمشروع msryyn-fy-lswyd.
-- بيصلح: مخزن الصور المفقود، أعمدة وviews ناقصة، وسياسات
-- النشر للمسجلين فقط. ما بيمسحش أي بيانات.
-- ============================================================

-- ---------- أعمدة ناقصة ----------
alter table public.profiles add column if not exists photo_url text;
alter table public.profiles add column if not exists age int;
alter table public.profiles add column if not exists height_cm int;
alter table public.profiles add column if not exists origin_city text not null default '';
alter table public.profiles add column if not exists job text not null default '';
alter table public.profiles add column if not exists show_address boolean not null default false;
alter table public.profiles add column if not exists show_whatsapp boolean not null default false;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
alter table public.profiles alter column display_name set default '';
alter table public.profiles alter column city set default '';
alter table public.profiles alter column bio set default '';
-- قيد طول الاسم كان بيوقع إنشاء حسابات اسمها قصير أو فاضي
alter table public.profiles drop constraint if exists profiles_display_name_check;

alter table public.profile_private add column if not exists address text not null default '';
alter table public.profile_private add column if not exists whatsapp text not null default '';

alter table public.posts add column if not exists group_id uuid references public.groups(id) on delete cascade;
alter table public.posts add column if not exists kind text not null default 'news';
alter table public.posts add column if not exists body text not null default '';
alter table public.posts add column if not exists event_at timestamptz;
alter table public.posts add column if not exists place text not null default '';

alter table public.chat_messages add column if not exists kind text not null default 'text';
alter table public.chat_messages add column if not exists body text not null default '';
alter table public.chat_messages add column if not exists media_url text;
alter table public.direct_messages add column if not exists kind text not null default 'text';
alter table public.direct_messages add column if not exists body text not null default '';
alter table public.direct_messages add column if not exists media_url text;
alter table public.direct_messages add column if not exists read_at timestamptz;

alter table public.service_listings add column if not exists listing_type text not null default 'need';
alter table public.service_listings add column if not exists category text not null default 'other';
alter table public.service_listings add column if not exists body text not null default '';
alter table public.service_listings add column if not exists city text not null default '';

alter table public.notifications add column if not exists kind text not null default 'info';
alter table public.notifications add column if not exists body text not null default '';
alter table public.notifications add column if not exists link_type text;
alter table public.notifications add column if not exists link_id uuid;
alter table public.notifications add column if not exists read_at timestamptz;

alter table public.match_profiles add column if not exists anonymous boolean not null default true;
alter table public.match_profiles add column if not exists age int;
alter table public.match_profiles add column if not exists city text not null default '';
alter table public.match_profiles add column if not exists job text not null default '';
alter table public.match_profiles add column if not exists about text not null default '';
alter table public.match_profiles add column if not exists partner_criteria text not null default '';
alter table public.match_profiles add column if not exists phone text not null default '';
alter table public.match_profiles add column if not exists paused boolean not null default false;
alter table public.match_messages add column if not exists kind text not null default 'text';
alter table public.match_messages add column if not exists body text not null default '';
alter table public.match_messages add column if not exists media_url text;

alter table public.families add column if not exists city text not null default '';
alter table public.families add column if not exists description text not null default '';
alter table public.groups add column if not exists description text not null default '';
alter table public.groups add column if not exists icon text not null default '👥';
alter table public.groups add column if not exists created_by uuid references auth.users(id) on delete set null;

-- ---------- views آمنة كانت مفقودة ----------
create or replace view public.public_profiles as
select p.id, p.display_name, p.photo_url, p.age, p.height_cm, p.city,
       p.origin_city, p.job, p.bio, p.created_at,
       case when p.show_address then pr.address else null end as address,
       case when p.show_whatsapp then pr.whatsapp else null end as whatsapp
from public.profiles p
left join public.profile_private pr on pr.id = p.id;

create or replace view public.public_match_ads as
select m.id, m.anonymous, m.seeking, m.age, m.city, m.job, m.about,
       m.partner_criteria, m.created_at,
       case when m.anonymous then null else m.owner_id end as owner_id,
       case when m.anonymous then null else p.display_name end as display_name,
       case when m.anonymous then null else p.photo_url end as photo_url,
       case when m.anonymous then null else nullif(m.phone,'') end as phone
from public.match_profiles m
left join public.profiles p on p.id = m.owner_id
where m.paused = false;

revoke all on public.public_profiles from anon;
revoke all on public.public_match_ads from anon;
grant select on public.public_profiles to authenticated;
grant select on public.public_match_ads to authenticated;

-- ---------- RLS: القراءة والكتابة للمسجلين، والكتابة لصاحبها ----------
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.member_photos enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;
alter table public.rsvps enable row level security;
alter table public.chat_messages enable row level security;
alter table public.direct_messages enable row level security;
alter table public.service_listings enable row level security;
alter table public.notifications enable row level security;
alter table public.match_profiles enable row level security;
alter table public.match_photos enable row level security;
alter table public.match_interests enable row level security;
alter table public.match_conversations enable row level security;
alter table public.match_messages enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

-- الزائر (anon) مالوش أي وصول للجداول
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.public_profiles to authenticated;
grant select on public.public_match_ads to authenticated;

-- سياسات النشر: خبر/تعليق/خدمة/مجموعة/عيلة/ارتباط للمسجل وباسمه بس
drop policy if exists posts_read on public.posts;
create policy posts_read on public.posts for select to authenticated using (true);
drop policy if exists posts_write on public.posts;
create policy posts_write on public.posts for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments for select to authenticated using (true);
drop policy if exists comments_write on public.comments;
create policy comments_write on public.comments for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

drop policy if exists services_read on public.service_listings;
create policy services_read on public.service_listings for select to authenticated using (true);
drop policy if exists services_write on public.service_listings;
create policy services_write on public.service_listings for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select to authenticated using (true);
drop policy if exists groups_insert on public.groups;
create policy groups_insert on public.groups for insert to authenticated
  with check (created_by = auth.uid());
drop policy if exists groups_update on public.groups;
create policy groups_update on public.groups for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());

drop policy if exists families_read on public.families;
create policy families_read on public.families for select to authenticated using (true);
drop policy if exists families_insert on public.families;
create policy families_insert on public.families for insert to authenticated
  with check (created_by = auth.uid());
drop policy if exists families_update on public.families;
create policy families_update on public.families for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());
drop policy if exists families_delete on public.families;
create policy families_delete on public.families for delete to authenticated
  using (created_by = auth.uid());

drop policy if exists match_owner on public.match_profiles;
create policy match_owner on public.match_profiles for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
drop policy if exists profiles_write on public.profiles;
create policy profiles_write on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profile_private_owner on public.profile_private;
create policy profile_private_owner on public.profile_private for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists member_photos_read on public.member_photos;
create policy member_photos_read on public.member_photos for select to authenticated using (true);
drop policy if exists member_photos_write on public.member_photos;
create policy member_photos_write on public.member_photos for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------- مخزن الصور (كان مفقوداً، وده سبب فشل الرفع) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update
  set public = true, file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists photos_public_read on storage.objects;
create policy photos_public_read on storage.objects for select
  using (bucket_id = 'photos');
drop policy if exists photos_upload_own on storage.objects;
create policy photos_upload_own on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists photos_delete_own on storage.objects;
create policy photos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- بروفايل تلقائي عند أول دخول ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'display_name',''),
                   nullif(new.raw_user_meta_data->>'full_name',''),
                   nullif(new.raw_user_meta_data->>'name',''),
                   nullif(split_part(coalesce(new.email,''), '@', 1),''),
                   'عضو جديد'))
  on conflict (id) do nothing;
  insert into public.profile_private (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- مجموعات موضوعية جاهزة ----------
insert into public.groups (name, description, icon)
select v.name, v.description, v.icon from (values
  ('الوفاة والعزاء', 'إعلانات الوفاة والعزاء ومواعيد الجنازة والدفن', '🕊️'),
  ('الزواج والخطوبة', 'أخبار الخطوبة والزواج والتهاني', '💍'),
  ('الأفراح والمناسبات', 'أفراح ومناسبات الجالية والدعوات', '🎉'),
  ('الأخبار', 'أخبار المصريين في السويد والجالية', '📰'),
  ('النجاح والتخرج', 'نجاح وتخرج وإنجازات ولادنا وبناتنا', '🎓'),
  ('المواليد', 'مواليد جدد وتهاني', '👶'),
  ('الشغل والفرص', 'فرص شغل ومساعدة في البحث عن عمل', '💼'),
  ('السكن', 'سكن وتبادل معلومات عن المناطق', '🏠'),
  ('الرياضة والتجمعات', 'كورة وتجمعات ونشاطات', '⚽'),
  ('أسئلة ومساعدة', 'اسأل وساعد غيرك في أي حاجة', '🤝')
) as v(name, description, icon)
where not exists (select 1 from public.groups g where g.name = v.name);

notify pgrst, 'reload schema';
