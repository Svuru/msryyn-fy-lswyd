-- مصريين في السويد: الأدمن وحده يمسح أي محتوى منشور بتاع غيره
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في Supabase SQL Editor
-- (مشروع coojxzucfzvtciripkss، الدخول بـGitHub كـSvuru).
-- السياسات الحالية بتسمح لصاحب المحتوى يمسح حاجته؛ هنا بنضيف للأدمن
-- (miro@outlook.ie / is_admin) حق مسح أي محتوى منشور، ومحدش غيره.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
      or coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

-- بوستات الأخبار والمناسبات
alter table public.posts enable row level security;
drop policy if exists posts_delete_admin on public.posts;
create policy posts_delete_admin on public.posts for delete to authenticated
  using (public.is_admin());

-- التعليقات
alter table public.comments enable row level security;
drop policy if exists comments_delete_admin on public.comments;
create policy comments_delete_admin on public.comments for delete to authenticated
  using (public.is_admin());

-- إعلانات المساعدة والخدمات
alter table public.service_listings enable row level security;
drop policy if exists services_delete_admin on public.service_listings;
create policy services_delete_admin on public.service_listings for delete to authenticated
  using (public.is_admin());

-- إعلانات الارتباط والزواج
alter table public.match_profiles enable row level security;
drop policy if exists match_delete_admin on public.match_profiles;
create policy match_delete_admin on public.match_profiles for delete to authenticated
  using (public.is_admin());

-- رسائل شات المجموعات
alter table public.chat_messages enable row level security;
drop policy if exists chat_delete_admin on public.chat_messages;
create policy chat_delete_admin on public.chat_messages for delete to authenticated
  using (public.is_admin());

-- العائلات
alter table public.families enable row level security;
drop policy if exists families_delete_admin on public.families;
create policy families_delete_admin on public.families for delete to authenticated
  using (public.is_admin());
