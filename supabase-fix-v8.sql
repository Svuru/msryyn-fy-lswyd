-- ============================================================
-- مصريين في السويد — إصلاح قاعدة البيانات v8.1 (مصحح على المخطط الحي)
-- علامة النسخة: v8.1-2026-12-16 — لو الخطأ رجع برقم سطر صغير
-- (زي 134) يبقى اللي اتشغل نسخة قديمة أو جزء من الملف، لأن
-- الـview في النسخة دي بعد سطر 300. شغّل الملف كله من أوله لآخره.
-- شغّله مرة واحدة في Supabase SQL Editor لمشروع msryyn-fy-lswyd.
--
-- ليه النسخة دي مختلفة؟ المخطط الحي اتفحص فعلياً يوم 2026-12-16
-- وطلع مختلف عن schema.sql في أسماء أعمدة كتير، مثال:
--   match_profiles فيها user_id مش owner_id، وbio مش about،
--   وlooking_for مش seeking. groups فيها owner_id مش created_by
--   ومفيهاش icon. posts/comments/الشات فيها content مش body.
--   member_photos فيها user_id وurl. notifications فيها user_id.
--   والـviews (public_profiles/public_match_ads) ومخزن photos
--   ودوال start_match_conversation مش موجودة أصلاً.
--
-- الملف ده بيظبط الحي على أسماء الكود (app.js) من غير ما يمسح
-- أي بيانات: بيعيد تسمية الأعمدة المختلفة (البيانات بتفضل زي ما
-- هي)، وبيضيف الأعمدة الناقصة، وبينشئ الـviews والسياسات
-- والمخزن والدوال. آمن للتكرار: تشغيله تاني ما بيبوظش حاجة.
-- ============================================================

-- gen_random_uuid() مدمجة في Postgres نفسه، مش محتاجين إضافات.

do $$ begin raise notice 'supabase-fix v8.1-2026-12-16 بدأ'; end $$;

-- الـviews القديمة (لو موجودة بأسماء أعمدة قديمة) بتتشال الأول
-- وبتتعمل من جديد تحت، عشان ما تعطلش إعادة التسمية.
drop view if exists public.public_match_ads;
drop view if exists public.public_profiles;

-- ---------- 1) إعادة تسمية الأعمدة الحية لأسماء الكود ----------
-- بتتنفذ بس لو الاسم القديم موجود والجديد مش موجود.
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('profiles',          'avatar_url',      'photo_url'),
      ('member_photos',     'user_id',         'owner_id'),
      ('member_photos',     'url',             'photo_url'),
      ('families',          'owner_id',        'created_by'),
      ('family_members',    'user_id',         'member_id'),
      ('groups',            'owner_id',        'created_by'),
      ('group_members',     'user_id',         'member_id'),
      ('posts',             'content',         'body'),
      ('posts',             'location',        'place'),
      ('posts',             'event_date',      'event_at'),
      ('comments',          'content',         'body'),
      ('reactions',         'user_id',         'member_id'),
      ('rsvps',             'user_id',         'member_id'),
      ('chat_messages',     'author_id',       'sender_id'),
      ('chat_messages',     'content',         'body'),
      ('direct_messages',   'content',         'body'),
      ('service_listings',  'name',            'title'),
      ('service_listings',  'description',     'body'),
      ('notifications',     'user_id',         'member_id'),
      ('match_profiles',    'user_id',         'owner_id'),
      ('match_profiles',    'bio',             'about'),
      ('match_profiles',    'looking_for',     'seeking'),
      ('match_photos',      'match_profile_id','match_id'),
      ('match_photos',      'url',             'photo_url'),
      ('match_conversations','profile_a',      'owner_id'),
      ('match_conversations','profile_b',      'interested_id'),
      ('match_messages',    'content',         'body')
    ) as t(tbl, old_col, new_col)
  loop
    if exists (select 1 from pg_attribute a
               join pg_class c on c.oid = a.attrelid
               join pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relname = r.tbl
                 and a.attname = r.old_col and a.attnum > 0 and not a.attisdropped)
       and not exists (select 1 from pg_attribute a
               join pg_class c on c.oid = a.attrelid
               join pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relname = r.tbl
                 and a.attname = r.new_col and a.attnum > 0 and not a.attisdropped) then
      execute format('alter table public.%I rename column %I to %I',
                     r.tbl, r.old_col, r.new_col);
    end if;
  end loop;
end $$;

-- لو القديم والجديد موجودين مع بعض (محاولة سابقة جزئية)،
-- انسخ البيانات من القديم للجديد في الخانات الفاضية بس.
do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('profiles','avatar_url','photo_url'), ('member_photos','user_id','owner_id'),
      ('member_photos','url','photo_url'), ('families','owner_id','created_by'),
      ('family_members','user_id','member_id'), ('groups','owner_id','created_by'),
      ('group_members','user_id','member_id'), ('posts','content','body'),
      ('posts','location','place'), ('comments','content','body'),
      ('reactions','user_id','member_id'), ('rsvps','user_id','member_id'),
      ('chat_messages','author_id','sender_id'), ('chat_messages','content','body'),
      ('direct_messages','content','body'), ('service_listings','name','title'),
      ('service_listings','description','body'), ('notifications','user_id','member_id'),
      ('match_profiles','user_id','owner_id'), ('match_profiles','bio','about'),
      ('match_profiles','looking_for','seeking'), ('match_photos','match_profile_id','match_id'),
      ('match_photos','url','photo_url'), ('match_conversations','profile_a','owner_id'),
      ('match_conversations','profile_b','interested_id'), ('match_messages','content','body')
    ) as t(tbl, old_col, new_col)
  loop
    if exists (select 1 from pg_attribute a
               join pg_class c on c.oid = a.attrelid
               join pg_namespace n on n.oid = c.relnamespace
               where n.nspname = 'public' and c.relname = r.tbl
                 and a.attname in (r.old_col, r.new_col)
                 and a.attnum > 0 and not a.attisdropped
               having count(distinct a.attname) = 2) then
      begin
        execute format(
          'update public.%I set %I = %I::text::%s where %I is null and %I is not null',
          r.tbl, r.new_col, r.old_col,
          (select format_type(a.atttypid, a.atttypmod) from pg_attribute a
           join pg_class c on c.oid = a.attrelid
           join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relname = r.tbl and a.attname = r.new_col),
          r.new_col, r.old_col);
      exception when others then
        raise notice 'تخطي نسخ %.% إلى %: %', r.tbl, r.old_col, r.new_col, sqlerrm;
      end;
    end if;
  end loop;
end $$;

-- ---------- 2) أعمدة الكود الناقصة في الحي ----------
-- حتى الأعمدة اللي مفروض موجودة أصلاً (display_name/name/...)
-- بنضيفها لو ناقصة، عشان ولا view ولا policy يقع على عمود مفقود.
alter table public.profiles add column if not exists display_name text not null default '';
alter table public.profiles add column if not exists city text not null default '';
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.families add column if not exists name text not null default '';
alter table public.families add column if not exists city text not null default '';
alter table public.families add column if not exists description text not null default '';
alter table public.family_members add column if not exists family_id uuid;
alter table public.groups add column if not exists name text not null default '';
alter table public.group_members add column if not exists group_id uuid;
alter table public.comments add column if not exists post_id uuid;
alter table public.reactions add column if not exists post_id uuid;
alter table public.rsvps add column if not exists post_id uuid;
alter table public.chat_messages add column if not exists group_id uuid;
alter table public.direct_messages add column if not exists sender_id uuid;
alter table public.direct_messages add column if not exists receiver_id uuid;
alter table public.match_profiles add column if not exists created_at timestamptz not null default now();
alter table public.match_messages add column if not exists conversation_id uuid;
alter table public.reports add column if not exists reporter_id uuid;
alter table public.blocks add column if not exists blocker_id uuid;
alter table public.blocks add column if not exists blocked_id uuid;
alter table public.profiles add column if not exists photo_url text;
alter table public.profiles add column if not exists age int;
alter table public.profiles add column if not exists height_cm int;
alter table public.profiles add column if not exists origin_city text not null default '';
alter table public.profiles add column if not exists job text not null default '';
alter table public.profiles add column if not exists show_address boolean not null default false;
alter table public.profiles add column if not exists show_whatsapp boolean not null default false;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

alter table public.profile_private add column if not exists address text not null default '';
alter table public.profile_private add column if not exists whatsapp text not null default '';

alter table public.member_photos add column if not exists owner_id uuid;
alter table public.member_photos add column if not exists photo_url text;

alter table public.families add column if not exists created_by uuid;
alter table public.family_members add column if not exists member_id uuid;
alter table public.family_members add column if not exists relation text not null default '';

alter table public.groups add column if not exists created_by uuid;
alter table public.groups add column if not exists description text not null default '';
alter table public.groups add column if not exists icon text not null default '👥';
alter table public.group_members add column if not exists member_id uuid;
alter table public.group_members add column if not exists joined_at timestamptz not null default now();

alter table public.posts add column if not exists author_id uuid;
alter table public.posts add column if not exists group_id uuid;
alter table public.posts add column if not exists kind text not null default 'news';
alter table public.posts add column if not exists title text not null default '';
alter table public.posts add column if not exists body text not null default '';
alter table public.posts add column if not exists event_at timestamptz;
alter table public.posts add column if not exists place text not null default '';

alter table public.comments add column if not exists author_id uuid;
alter table public.comments add column if not exists body text not null default '';

alter table public.reactions add column if not exists member_id uuid;
alter table public.reactions add column if not exists kind text not null default 'congrats';
alter table public.rsvps add column if not exists member_id uuid;
alter table public.rsvps add column if not exists status text not null default 'coming';

alter table public.chat_messages add column if not exists sender_id uuid;
alter table public.chat_messages add column if not exists kind text not null default 'text';
alter table public.chat_messages add column if not exists body text not null default '';
alter table public.chat_messages add column if not exists media_url text;

alter table public.direct_messages add column if not exists kind text not null default 'text';
alter table public.direct_messages add column if not exists body text not null default '';
alter table public.direct_messages add column if not exists media_url text;
alter table public.direct_messages add column if not exists read_at timestamptz;

alter table public.service_listings add column if not exists owner_id uuid;
alter table public.service_listings add column if not exists listing_type text not null default 'need';
alter table public.service_listings add column if not exists category text not null default 'other';
alter table public.service_listings add column if not exists title text not null default '';
alter table public.service_listings add column if not exists body text not null default '';
alter table public.service_listings add column if not exists city text not null default '';

alter table public.notifications add column if not exists member_id uuid;
alter table public.notifications add column if not exists kind text not null default 'info';
alter table public.notifications add column if not exists title text not null default '';
alter table public.notifications add column if not exists body text not null default '';
alter table public.notifications add column if not exists link_type text;
alter table public.notifications add column if not exists link_id uuid;
alter table public.notifications add column if not exists read_at timestamptz;

alter table public.match_profiles add column if not exists owner_id uuid;
alter table public.match_profiles add column if not exists anonymous boolean not null default true;
alter table public.match_profiles add column if not exists seeking text not null default 'wife';
alter table public.match_profiles add column if not exists age int;
alter table public.match_profiles add column if not exists city text not null default '';
alter table public.match_profiles add column if not exists job text not null default '';
alter table public.match_profiles add column if not exists about text not null default '';
alter table public.match_profiles add column if not exists partner_criteria text not null default '';
alter table public.match_profiles add column if not exists phone text not null default '';
alter table public.match_profiles add column if not exists paused boolean not null default false;

alter table public.match_photos add column if not exists match_id uuid;
alter table public.match_photos add column if not exists photo_url text;

alter table public.match_interests add column if not exists match_id uuid;
alter table public.match_interests add column if not exists member_id uuid;

alter table public.match_conversations add column if not exists match_id uuid;
alter table public.match_conversations add column if not exists owner_id uuid;
alter table public.match_conversations add column if not exists interested_id uuid;
alter table public.match_conversations add column if not exists owner_revealed boolean not null default false;
alter table public.match_conversations add column if not exists interested_revealed boolean not null default false;

alter table public.match_messages add column if not exists sender_id uuid;
alter table public.match_messages add column if not exists kind text not null default 'text';
alter table public.match_messages add column if not exists body text not null default '';
alter table public.match_messages add column if not exists media_url text;

alter table public.reports add column if not exists target_type text not null default '';
alter table public.reports add column if not exists target_id uuid;
alter table public.reports add column if not exists reason text not null default '';

-- ---------- 3) فك القيود القديمة اللي ممكن توقف الكود ----------
-- قيود check قديمة بقيم مختلفة (زي kind/seeking) وNOT NULL على
-- أعمدة الكود مش بيملاها (زي gender/category) كانت هتوقع النشر.
-- بنشيل قيود الـcheck وبنخلي الأعمدة تقبل فاضي، ما عدا مفاتيح
-- الجداول الأساسية. البيانات نفسها ما بتتمسش.
do $$
declare
  r record;
begin
  for r in
    select con.conname, rel.relname as tbl
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public' and con.contype = 'c'
  loop
    execute format('alter table public.%I drop constraint if exists %I', r.tbl, r.conname);
  end loop;

  for r in
    select c.table_name as tbl, c.column_name as col
    from information_schema.columns c
    where c.table_schema = 'public' and c.is_nullable = 'NO'
      and not exists (
        select 1 from pg_index i
        join pg_class rel on rel.oid = i.indrelid
        join pg_namespace nsp on nsp.oid = rel.relnamespace
        join pg_attribute att on att.attrelid = rel.oid and att.attnum = any (i.indkey)
        where nsp.nspname = 'public' and rel.relname = c.table_name
          and att.attname = c.column_name and i.indisprimary)
  loop
    execute format('alter table public.%I alter column %I drop not null', r.tbl, r.col);
  end loop;
end $$;

-- قيم افتراضية أساسية لو ناقصة
do $$
declare
  r record;
begin
  for r in
    select table_name as tbl from information_schema.columns
    where table_schema = 'public' and column_name = 'id'
      and table_name not in ('profiles', 'profile_private')
  loop
    execute format('alter table public.%I alter column id set default gen_random_uuid()', r.tbl);
  end loop;
  for r in
    select table_name as tbl from information_schema.columns
    where table_schema = 'public' and column_name = 'created_at'
  loop
    execute format('alter table public.%I alter column created_at set default now()', r.tbl);
  end loop;
end $$;
alter table public.profiles alter column display_name set default '';
alter table public.profiles alter column city set default '';
alter table public.profiles alter column bio set default '';

-- روابط المحادثة السرية: نشيل أي FK قديم على الجدول (كان مربوط
-- بـprofile_a/profile_b بمعنى مختلف) ونربطها صح من غير ما
-- نتحقق من صفوف قديمة (not valid) عشان التطبيق ما يفشلش.
do $$
declare
  r record;
begin
  for r in
    select con.conname from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public' and rel.relname = 'match_conversations'
      and con.contype = 'f'
  loop
    execute format('alter table public.match_conversations drop constraint if exists %I', r.conname);
  end loop;
end $$;
do $$ begin
  alter table public.match_conversations
    add constraint match_conversations_match_fk
    foreign key (match_id) references public.match_profiles(id) on delete cascade not valid;
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.match_conversations
    add constraint match_conversations_owner_fk
    foreign key (owner_id) references auth.users(id) on delete cascade not valid;
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.match_conversations
    add constraint match_conversations_interested_fk
    foreign key (interested_id) references auth.users(id) on delete cascade not valid;
exception when duplicate_object then null; end $$;

-- محادثة واحدة لكل مهتم مع نفس الإعلان، واهتمام واحد لكل عضو
do $$ begin
  create unique index if not exists match_conversations_match_interested_uidx
    on public.match_conversations (match_id, interested_id);
exception when others then null; end $$;
do $$ begin
  create unique index if not exists match_interests_match_member_uidx
    on public.match_interests (match_id, member_id);
exception when others then null; end $$;

-- ---------- 3.5) ضمان أخير قبل الـviews والسياسات ----------
-- مهما كان اسم العمود في الحي، ومهما حصل في الخطوات اللي فوق،
-- هنا بنتأكد عمود عمود إن كل اللي الـviews والسياسات والدوال
-- هتستخدمه موجود باسم الكود: لو القديم بس موجود بيتنسخ منه،
-- ولو الاتنين موجودين بنملا الفاضي، ولو ولا واحد بيتضاف.
do $$
declare
  r record;
  has_old boolean;
  has_new boolean;
begin
  for r in
    select * from (values
      ('profiles','photo_url','avatar_url','text'),
      ('profiles','display_name',null,'text'), ('profiles','age',null,'int'),
      ('profiles','height_cm',null,'int'), ('profiles','city',null,'text'),
      ('profiles','origin_city',null,'text'), ('profiles','job',null,'text'),
      ('profiles','bio',null,'text'), ('profiles','show_address',null,'boolean'),
      ('profiles','show_whatsapp',null,'boolean'),
      ('profiles','created_at',null,'timestamptz'),
      ('profile_private','address',null,'text'),
      ('profile_private','whatsapp',null,'text'),
      ('member_photos','owner_id','user_id','uuid'),
      ('member_photos','photo_url','url','text'),
      ('families','created_by','owner_id','uuid'), ('families','name',null,'text'),
      ('family_members','family_id',null,'uuid'),
      ('family_members','member_id','user_id','uuid'),
      ('groups','created_by','owner_id','uuid'), ('groups','name',null,'text'),
      ('groups','description',null,'text'), ('groups','icon',null,'text'),
      ('group_members','group_id',null,'uuid'),
      ('group_members','member_id','user_id','uuid'),
      ('posts','author_id',null,'uuid'), ('posts','group_id',null,'uuid'),
      ('posts','title',null,'text'), ('posts','body','content','text'),
      ('comments','post_id',null,'uuid'), ('comments','author_id',null,'uuid'),
      ('comments','body','content','text'),
      ('reactions','post_id',null,'uuid'), ('reactions','member_id','user_id','uuid'),
      ('rsvps','post_id',null,'uuid'), ('rsvps','member_id','user_id','uuid'),
      ('chat_messages','group_id',null,'uuid'),
      ('chat_messages','sender_id','author_id','uuid'),
      ('chat_messages','body','content','text'),
      ('direct_messages','sender_id',null,'uuid'),
      ('direct_messages','receiver_id',null,'uuid'),
      ('direct_messages','body','content','text'),
      ('direct_messages','kind',null,'text'),
      ('service_listings','owner_id',null,'uuid'),
      ('service_listings','title','name','text'),
      ('service_listings','body','description','text'),
      ('notifications','member_id','user_id','uuid'),
      ('notifications','kind',null,'text'), ('notifications','title',null,'text'),
      ('notifications','body',null,'text'),
      ('notifications','link_type',null,'text'),
      ('notifications','link_id',null,'uuid'),
      ('match_profiles','owner_id','user_id','uuid'),
      ('match_profiles','anonymous',null,'boolean'),
      ('match_profiles','seeking','looking_for','text'),
      ('match_profiles','age',null,'int'), ('match_profiles','city',null,'text'),
      ('match_profiles','job',null,'text'),
      ('match_profiles','about','bio','text'),
      ('match_profiles','partner_criteria',null,'text'),
      ('match_profiles','phone',null,'text'),
      ('match_profiles','paused',null,'boolean'),
      ('match_profiles','created_at',null,'timestamptz'),
      ('match_photos','match_id','match_profile_id','uuid'),
      ('match_photos','photo_url','url','text'),
      ('match_interests','match_id',null,'uuid'),
      ('match_interests','member_id',null,'uuid'),
      ('match_conversations','match_id',null,'uuid'),
      ('match_conversations','owner_id','profile_a','uuid'),
      ('match_conversations','interested_id','profile_b','uuid'),
      ('match_conversations','owner_revealed',null,'boolean'),
      ('match_conversations','interested_revealed',null,'boolean'),
      ('match_messages','conversation_id',null,'uuid'),
      ('match_messages','sender_id',null,'uuid'),
      ('match_messages','body','content','text'),
      ('reports','reporter_id',null,'uuid'),
      ('blocks','blocker_id',null,'uuid'), ('blocks','blocked_id',null,'uuid')
    ) as t(tbl, new_col, old_col, col_type)
  loop
    select exists (select 1 from pg_attribute a
                   join pg_class c on c.oid = a.attrelid
                   join pg_namespace n on n.oid = c.relnamespace
                   where n.nspname = 'public' and c.relname = r.tbl
                     and a.attname = r.new_col and a.attnum > 0 and not a.attisdropped)
      into has_new;
    has_old := r.old_col is not null and exists (
      select 1 from pg_attribute a
      join pg_class c on c.oid = a.attrelid
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = r.tbl
        and a.attname = r.old_col and a.attnum > 0 and not a.attisdropped);
    if not has_new then
      execute format('alter table public.%I add column %I %s', r.tbl, r.new_col, r.col_type);
    else
      -- لو العمود موجود بنوع غلط (زي seeking رقم) نحوّله لنوع الكود
      if (select format_type(a.atttypid, a.atttypmod) from pg_attribute a
          join pg_class c on c.oid = a.attrelid
          join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relname = r.tbl and a.attname = r.new_col)
         is distinct from (case r.col_type when 'int' then 'integer'
                                when 'timestamptz' then 'timestamp with time zone'
                                else r.col_type end) then
        begin
          execute format('alter table public.%I alter column %I type %s using %I::text::%s',
                         r.tbl, r.new_col, r.col_type, r.new_col, r.col_type);
        exception when others then
          raise notice 'تخطي تحويل نوع %.%: %', r.tbl, r.new_col, sqlerrm;
        end;
      end if;
    end if;
    if has_old then
      begin
        execute format(
          'update public.%I set %I = %I::text::%s where %I is null and %I is not null',
          r.tbl, r.new_col, r.old_col, r.col_type, r.new_col, r.old_col);
      exception when others then
        raise notice 'تخطي نسخ %.% إلى %: %', r.tbl, r.old_col, r.new_col, sqlerrm;
      end;
    end if;
  end loop;

  update public.match_profiles set paused = coalesce(paused, false),
    anonymous = coalesce(anonymous, true), seeking = coalesce(nullif(seeking, ''), 'wife');
  update public.profiles set show_address = coalesce(show_address, false),
    show_whatsapp = coalesce(show_whatsapp, false);

  -- تأكيد صريح: لو أي عمود لسه ناقص نقف برسالة واضحة بدل خطأ view
  if exists (
    select 1 from (values
      ('match_profiles','seeking'), ('match_profiles','about'),
      ('match_profiles','owner_id'), ('profiles','photo_url')
    ) as t(tbl, col)
    where not exists (select 1 from pg_attribute a
                      join pg_class c on c.oid = a.attrelid
                      join pg_namespace n on n.oid = c.relnamespace
                      where n.nspname = 'public' and c.relname = t.tbl
                        and a.attname = t.col and a.attnum > 0 and not a.attisdropped)
  ) then
    raise exception 'عمود أساسي لسه ناقص بعد الضمان — راجع أسماء جداول public';
  end if;
end $$;

-- ---------- 4) views آمنة (كانت مفقودة) ----------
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
       case when m.anonymous then null else nullif(m.phone, '') end as phone
from public.match_profiles m
left join public.profiles p on p.id = m.owner_id
where m.paused = false;

-- ---------- 5) سياسات RLS: للمسجلين بس، والكتابة لصاحبها ----------
-- بنشيل كل السياسات القديمة على جداول البرنامج ونحط سياسات
-- الكود، عشان ما تفضلش سياسة قديمة فاتحة أو قافلة غلط.
do $$
declare
  r record;
begin
  for r in
    select policyname, tablename from pg_policies where schemaname = 'public'
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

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

-- الزائر (anon) مالوش أي وصول، فالنشر للمسجلين بحسابهم بس
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.public_profiles from anon;
revoke all on public.public_match_ads from anon;
grant select on public.public_profiles to authenticated;
grant select on public.public_match_ads to authenticated;

create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_write on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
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
create policy groups_delete on public.groups for delete to authenticated
  using (created_by = auth.uid());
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

create policy chat_read on public.chat_messages for select to authenticated using (
  exists (select 1 from public.group_members gm
          where gm.group_id = chat_messages.group_id and gm.member_id = auth.uid()));
create policy chat_insert on public.chat_messages for insert to authenticated with check (
  sender_id = auth.uid() and exists (
    select 1 from public.group_members gm
    where gm.group_id = chat_messages.group_id and gm.member_id = auth.uid()));
create policy chat_delete_own on public.chat_messages for delete to authenticated
  using (sender_id = auth.uid());

create policy dm_read on public.direct_messages for select to authenticated
  using (auth.uid() in (sender_id, receiver_id));
create policy dm_insert on public.direct_messages for insert to authenticated
  with check (sender_id = auth.uid());
create policy dm_update_read on public.direct_messages for update to authenticated
  using (receiver_id = auth.uid()) with check (receiver_id = auth.uid());

create policy services_read on public.service_listings for select to authenticated using (true);
create policy services_write on public.service_listings for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy notifications_read on public.notifications for select to authenticated
  using (member_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());

create policy match_owner on public.match_profiles for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy match_photos_read on public.match_photos for select to authenticated using (
  exists (select 1 from public.match_profiles m
          where m.id = match_photos.match_id
            and (m.anonymous = false or m.owner_id = auth.uid())));
create policy match_photos_write on public.match_photos for all to authenticated using (
  exists (select 1 from public.match_profiles m
          where m.id = match_photos.match_id and m.owner_id = auth.uid()))
with check (
  exists (select 1 from public.match_profiles m
          where m.id = match_photos.match_id and m.owner_id = auth.uid()));
create policy match_interests_self on public.match_interests for all to authenticated
  using (member_id = auth.uid()) with check (member_id = auth.uid());
create policy match_interests_owner_read on public.match_interests for select to authenticated using (
  exists (select 1 from public.match_profiles m
          where m.id = match_interests.match_id and m.owner_id = auth.uid()));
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
            and auth.uid() in (c.owner_id, c.interested_id)));
create policy match_msg_insert on public.match_messages for insert to authenticated with check (
  sender_id = auth.uid() and exists (
    select 1 from public.match_conversations c
    where c.id = match_messages.conversation_id
      and auth.uid() in (c.owner_id, c.interested_id)));

create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());
create policy blocks_self on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- ---------- 6) مخزن الصور (كان مفقوداً، وده سبب فشل الرفع) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = true, file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

do $$
declare
  r record;
begin
  for r in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (coalesce(qual, '') ilike '%photos%' or coalesce(with_check, '') ilike '%photos%')
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end $$;
create policy photos_public_read on storage.objects for select
  using (bucket_id = 'photos');
create policy photos_upload_own on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy photos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- 7) دوال وتريجرات ----------
-- نشيل أي تريجر قديم على جداول البرنامج (ممكن يكون مربوط بأسماء
-- أعمدة قديمة ويوقع النشر) ونركب تريجرات الكود من جديد.
do $$
declare
  r record;
begin
  for r in
    select trg.tgname, rel.relname as tbl
    from pg_trigger trg
    join pg_class rel on rel.oid = trg.tgrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public' and not trg.tgisinternal
  loop
    execute format('drop trigger if exists %I on public.%I', r.tgname, r.tbl);
  end loop;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id,
          coalesce(nullif(new.raw_user_meta_data->>'display_name', ''),
                   nullif(new.raw_user_meta_data->>'full_name', ''),
                   nullif(new.raw_user_meta_data->>'name', ''),
                   nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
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

create or replace function public.notify_group_post()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.group_id is not null then
    insert into public.notifications (member_id, kind, title, body, link_type, link_id)
    select gm.member_id, 'group_post', new.title, left(coalesce(new.body, ''), 140), 'post', new.id
    from public.group_members gm
    where gm.group_id = new.group_id and gm.member_id <> new.author_id;
  end if;
  return new;
end;
$$;
create trigger on_post_created
  after insert on public.posts
  for each row execute function public.notify_group_post();

create or replace function public.notify_direct_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (member_id, kind, title, body, link_type, link_id)
  values (new.receiver_id, 'direct_message', 'رسالة خاصة جديدة',
          case new.kind when 'text' then left(coalesce(new.body, ''), 140)
                        when 'image' then 'بعت صورة'
                        when 'gif' then 'بعت GIF'
                        when 'sticker' then 'بعت استيكر'
                        else 'بعت رسالة' end,
          'member', new.sender_id);
  return new;
end;
$$;
create trigger on_dm_created
  after insert on public.direct_messages
  for each row execute function public.notify_direct_message();

-- محادثة سرية من ناحية السيرفر، من غير كشف هوية صاحب الإعلان
create or replace function public.start_match_conversation(ad_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_conv uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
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
revoke all on function public.start_match_conversation(uuid) from anon;
grant execute on function public.start_match_conversation(uuid) to authenticated;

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
revoke all on function public.match_partner_identity(uuid) from anon;
grant execute on function public.match_partner_identity(uuid) to authenticated;

-- ---------- 8) مجموعات موضوعية جاهزة ----------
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
