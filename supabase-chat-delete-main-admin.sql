-- مصريين في السويد: حذف رسايل شات المجموعات للأدمن الرئيسي وحده
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في Supabase SQL Editor
-- (مشروع coojxzucfzvtciripkss، الدخول بـGitHub كـSvuru).
-- السياسة المقيدة دي بتتطبق فوق أي سياسات حذف موجودة، فلا صاحب الرسالة
-- ولا مساعد الأدمن يقدر يمسح رسالة شات مجموعة؛ الأدمن الرئيسي وحده.
-- الرسايل الخاصة والسرية مش متأثرة.

create or replace function public.is_main_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
revoke all on function public.is_main_admin() from anon;
revoke all on function public.is_main_admin() from public;
grant execute on function public.is_main_admin() to authenticated;

alter table public.chat_messages enable row level security;
drop policy if exists chat_delete_main_admin_only on public.chat_messages;
create policy chat_delete_main_admin_only on public.chat_messages
  as restrictive for delete to authenticated
  using (public.is_main_admin());

notify pgrst, 'reload schema';
