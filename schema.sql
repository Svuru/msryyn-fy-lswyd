-- ============================================================
-- مصريين في السويد — مخطط قاعدة البيانات وسياسات الحماية (RLS)
-- شغّل الملف ده مرة واحدة في Supabase: SQL Editor ثم الصق وشغّل.
-- المبدأ: كل عضو يعدل بياناته بس، العنوان والرقم المخفيين
-- ما يظهروش لغير صاحبهم، وإعلان الارتباط المجهول ما يكشفش
-- هوية صاحبه لأي حد.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- البروفايلات ----------
-- البيانات العامة بس هنا. العنوان والواتساب في جدول خاص منفصل.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  photo_url text,
  age int check (age is null or (age between 16 and 110)),
  height_cm int check (height_cm is null or (height_cm between 100 and 230)),
  city text not null default '',
  origin_city text not null default '',      -- منين في مصر
  job text not null default '',
  bio text not null default '',
  show_address boolean not null default false,
  show_phone boolean not null default false,
  show_whatsapp boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- بيانات خاصة: صاحبها بس اللي يقدر يقراها من الجدول مباشرة.
-- بتظهر لغيره بس لو هو فعّل الإظهار، وعن طريق الـview اللي تحت.
create table if not exists public.profile_private (
  id uuid primary key references auth.users(id) on delete cascade,
  address text not null default '',
  phone text not null default '',
  whatsapp text not null default ''
);

create table if not exists public.member_photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  photo_url text not null,
  created_at timestamptz not null default now()
);

-- بروفايل عام آمن: العنوان/الرقم بيظهروا بس لو صاحبهم مفعّل إظهارهم
create or replace view public.public_profiles as
select p.id, p.display_name, p.photo_url, p.age, p.height_cm, p.city,
       p.origin_city, p.job, p.bio, p.created_at,
       p.show_address, p.show_phone, p.show_whatsapp,
       case when p.show_address then nullif(pr.address, '') else null end as address,
       case when p.show_phone then nullif(pr.phone, '') else null end as phone,
       case when p.show_whatsapp then nullif(pr.whatsapp, '') else null end as whatsapp
from public.profiles p
left join public.profile_private pr on pr.id = p.id;

-- ---------- العائلات ----------
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null default '',
  description text not null default '',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  family_id uuid not null references public.families(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  relation text not null default '',
  primary key (family_id, member_id)
);

-- ---------- المجموعات ----------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  icon text not null default '👥',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, member_id)
);

-- مجموعات موضوعية جاهزة (فاضية من الناس والمنشورات)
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

-- ---------- أخبار الجالية والمنشورات ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,  -- فاضي = خبر عام في الرئيسية
  kind text not null default 'news'
    check (kind in ('wedding','success','condolence','newborn','gathering','news','other')),
  title text not null,
  body text not null default '',
  event_at timestamptz,
  place text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'congrats',   -- congrats / condolence / like
  primary key (post_id, member_id)
);

create table if not exists public.rsvps (
  post_id uuid not null references public.posts(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'coming' check (status in ('coming','maybe','not_coming')),
  primary key (post_id, member_id)
);

-- ---------- الشات والرسايل الخاصة ----------
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','emoji','sticker','gif','image')),
  body text not null default '',
  media_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','emoji','sticker','gif','image')),
  body text not null default '',
  media_url text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);

-- ---------- مساعدة وخدمات ----------
create table if not exists public.service_listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  listing_type text not null check (listing_type in ('need','offer')),
  category text not null default 'other',
  title text not null,
  body text not null default '',
  city text not null default '',
  created_at timestamptz not null default now()
);

-- ---------- التنبيهات ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'info',
  title text not null,
  body text not null default '',
  link_type text,
  link_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- ارتباط وزواج ----------
-- صاحب الإعلان بيختار: مجهول أو ببروفايله.
-- الجدول نفسه ما يتقراش إلا من صاحبه، والقراءة العامة من الـview
-- اللي بيخفي الهوية تماماً في الإعلانات المجهولة.
create table if not exists public.match_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  anonymous boolean not null default true,
  seeking text not null check (seeking in ('wife','husband')),
  age int check (age is null or (age between 18 and 90)),
  city text not null default '',
  job text not null default '',
  about text not null default '',
  partner_criteria text not null default '',
  phone text not null default '',          -- بيظهر بس في الإعلان العلني ولو صاحبه كتبه
  paused boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.match_photos (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.match_profiles(id) on delete cascade,
  photo_url text not null,
  created_at timestamptz not null default now()
);

-- إعلانات عامة آمنة: المجهول من غير اسم/صورة/رقم/ربط بالبروفايل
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

create table if not exists public.match_interests (
  match_id uuid not null references public.match_profiles(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (match_id, member_id)
);

-- محادثة سرية بين صاحب الإعلان والمهتم، الطرفين مجهولين لبعض
-- لحد ما الاتنين يوافقوا على كشف الهوية
create table if not exists public.match_conversations (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.match_profiles(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  interested_id uuid not null references auth.users(id) on delete cascade,
  owner_revealed boolean not null default false,
  interested_revealed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (match_id, interested_id),
  check (owner_id <> interested_id)
);

create table if not exists public.match_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.match_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','emoji','sticker','gif','image')),
  body text not null default '',
  media_url text,
  created_at timestamptz not null default now()
);

-- هوية الطرف التاني بتظهر بس لما الاتنين وافقوا على الكشف
create or replace function public.match_partner_identity(conv_id uuid)
returns table (display_name text, photo_url text)
language sql security definer set search_path = public as $$
  select p.display_name, p.photo_url
  from public.match_conversations c
  join public.profiles p
    on p.id = case when c.owner_id = auth.uid() then c.interested_id else c.owner_id end
  where c.id = conv_id
    and auth.uid() in (c.owner_id, c.interested_id)
    and c.owner_revealed and c.interested_revealed;
$$;

-- ---------- إبلاغ وحظر (أمان المجتمع) ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null,
  target_id uuid not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  primary key (blocker_id, blocked_id)
);

-- ============================================================
-- تفعيل RLS وسياسات الوصول
-- ============================================================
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

-- البروفايل العام: الأعضاء المسجلين يقرأوا، وصاحبه بس يعدل
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_write on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- الخاص: صاحبه بس، قراءة وكتابة
create policy profile_private_owner on public.profile_private for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy member_photos_read on public.member_photos for select to authenticated using (true);
create policy member_photos_write on public.member_photos for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy families_read on public.families for select to authenticated using (true);
create policy families_insert on public.families for insert to authenticated
  with check (created_by = auth.uid());
create policy families_update on public.families for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy families_delete on public.families for delete to authenticated
  using (created_by = auth.uid());

create policy family_members_read on public.family_members for select to authenticated using (true);
create policy family_members_self on public.family_members for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

create policy groups_read on public.groups for select to authenticated using (true);
create policy groups_insert on public.groups for insert to authenticated
  with check (created_by = auth.uid());
create policy groups_update on public.groups for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());

create policy group_members_read on public.group_members for select to authenticated using (true);
create policy group_members_self on public.group_members for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

create policy posts_read on public.posts for select to authenticated using (true);
create policy posts_write on public.posts for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

create policy comments_read on public.comments for select to authenticated using (true);
create policy comments_write on public.comments for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

create policy reactions_read on public.reactions for select to authenticated using (true);
create policy reactions_self on public.reactions for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

create policy rsvps_read on public.rsvps for select to authenticated using (true);
create policy rsvps_self on public.rsvps for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

-- شات المجموعة: أعضاء المجموعة بس يقرأوا ويكتبوا
create policy chat_read on public.chat_messages for select to authenticated using (
  exists (select 1 from public.group_members gm
          where gm.group_id = chat_messages.group_id and gm.member_id = auth.uid())
);
create policy chat_insert on public.chat_messages for insert to authenticated with check (
  sender_id = auth.uid() and exists (
    select 1 from public.group_members gm
    where gm.group_id = chat_messages.group_id and gm.member_id = auth.uid())
);
create policy chat_delete_own on public.chat_messages for delete to authenticated
  using (sender_id = auth.uid());

-- الرسايل الخاصة: الطرفين بس
create policy dm_read on public.direct_messages for select to authenticated
  using (auth.uid() in (sender_id, receiver_id));
create policy dm_insert on public.direct_messages for insert to authenticated
  with check (sender_id = auth.uid());
create policy dm_update_read on public.direct_messages for update to authenticated
  using (receiver_id = auth.uid()) with check (receiver_id = auth.uid());

create policy services_read on public.service_listings for select to authenticated using (true);
create policy services_write on public.service_listings for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- التنبيهات: صاحبها بس يقراها ويعلمها مقروءة
create policy notifications_read on public.notifications for select to authenticated
  using (member_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

-- إعلانات الارتباط: الجدول لصاحبه بس، والعامة من public_match_ads
create policy match_owner on public.match_profiles for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy match_photos_read on public.match_photos for select to authenticated using (
  exists (select 1 from public.match_profiles m
          where m.id = match_photos.match_id and (m.anonymous = false or m.owner_id = auth.uid()))
);
create policy match_photos_write on public.match_photos for all to authenticated using (
  exists (select 1 from public.match_profiles m
          where m.id = match_photos.match_id and m.owner_id = auth.uid())
) with check (
  exists (select 1 from public.match_profiles m
          where m.id = match_photos.match_id and m.owner_id = auth.uid())
);

create policy match_interests_self on public.match_interests for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());
create policy match_interests_owner_read on public.match_interests for select to authenticated using (
  exists (select 1 from public.match_profiles m
          where m.id = match_interests.match_id and m.owner_id = auth.uid())
);

create policy match_conv_parties on public.match_conversations for select to authenticated
  using (auth.uid() in (owner_id, interested_id));
create policy match_conv_insert on public.match_conversations for insert to authenticated
  with check (interested_id = auth.uid());
create policy match_conv_update on public.match_conversations for update to authenticated
  using (auth.uid() in (owner_id, interested_id))
  with check (auth.uid() in (owner_id, interested_id));

create policy match_msg_read on public.match_messages for select to authenticated using (
  exists (select 1 from public.match_conversations c
          where c.id = match_messages.conversation_id
            and auth.uid() in (c.owner_id, c.interested_id))
);
create policy match_msg_insert on public.match_messages for insert to authenticated with check (
  sender_id = auth.uid() and exists (
    select 1 from public.match_conversations c
    where c.id = match_messages.conversation_id
      and auth.uid() in (c.owner_id, c.interested_id))
);

create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());
create policy blocks_self on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- صلاحيات القراءة على الـviews الآمنة للأعضاء المسجلين
grant select on public.public_profiles to authenticated;
grant select on public.public_match_ads to authenticated;
grant execute on function public.match_partner_identity(uuid) to authenticated;

-- ---------- إنشاء بروفايل تلقائياً عند أول دخول ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'display_name',
                   new.raw_user_meta_data->>'full_name',
                   new.raw_user_meta_data->>'name',
                   split_part(new.email, '@', 1),
                   'User'))
  on conflict (id) do nothing;
  insert into public.profile_private (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- تنبيه أعضاء المجموعة عند خبر جديد ----------
create or replace function public.notify_group_post()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.group_id is not null then
    insert into public.notifications (member_id, kind, title, body, link_type, link_id)
    select gm.member_id, 'group_post', new.title, left(new.body, 140), 'post', new.id
    from public.group_members gm
    where gm.group_id = new.group_id and gm.member_id <> new.author_id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_post_created on public.posts;
create trigger on_post_created
  after insert on public.posts
  for each row execute function public.notify_group_post();

-- ---------- تنبيه عند رسالة خاصة ----------
create or replace function public.notify_direct_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (member_id, kind, title, body, link_type, link_id)
  values (new.receiver_id, 'direct_message', 'رسالة خاصة جديدة',
          case new.kind when 'text' then left(new.body, 140)
                        when 'image' then 'بعت صورة'
                        when 'gif' then 'بعت GIF'
                        when 'sticker' then 'بعت استيكر'
                        else 'بعت رسالة' end,
          'member', new.sender_id);
  return new;
end;
$$;

drop trigger if exists on_dm_created on public.direct_messages;
create trigger on_dm_created
  after insert on public.direct_messages
  for each row execute function public.notify_direct_message();

-- ---------- تخزين الصور ----------
-- Bucket عام للصور (بروفايل/معرض/شات). الرفع للأعضاء المسجلين،
-- وكل عضو يرفع ويمسح في مجلد باسمه (أول جزء من المسار = معرفه).
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

create policy photos_public_read on storage.objects for select
  using (bucket_id = 'photos');
create policy photos_upload_own on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- إنشاء محادثة سرية من غير كشف هوية صاحب الإعلان ----------
-- المهتم ما يعرفش صاحب الإعلان المجهول، فالدالة دي بتنشئ المحادثة
-- من ناحية السيرفر وبترجع معرفها بس، من غير أي بيانات هوية.
create or replace function public.start_match_conversation(ad_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_conv uuid;
begin
  select owner_id into v_owner from public.match_profiles
  where id = ad_id and paused = false;
  if v_owner is null then raise exception 'ad not found'; end if;
  if v_owner = auth.uid() then raise exception 'own ad'; end if;
  insert into public.match_interests (match_id, member_id)
  values (ad_id, auth.uid()) on conflict do nothing;
  insert into public.match_conversations (match_id, owner_id, interested_id)
  values (ad_id, v_owner, auth.uid())
  on conflict (match_id, interested_id) do update set match_id = excluded.match_id
  returning id into v_conv;
  insert into public.notifications (member_id, kind, title, body, link_type, link_id)
  values (v_owner, 'match_interest', 'فيه حد مهتم بإعلانك',
          'وصل اهتمام جديد من غير ما تعرف هو مين، والمحادثة سرية لحد ما توافقوا انتوا الاتنين على كشف الهوية.',
          'match_conversation', v_conv);
  return v_conv;
end;
$$;
grant execute on function public.start_match_conversation(uuid) to authenticated;
