-- مصريين في السويد: تحديثات لحظية + علامة قراءة الشات السري
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في Supabase SQL Editor
-- (مشروع coojxzucfzvtciripkss، الدخول بـGitHub كـSvuru).

-- 1) علامة القراءة في المحادثة السرية: عمود read_at + حق الطرف التاني
--    يعلّم الرسالة مقروءة (الباعث نفسه ما يغيّرهاش).
alter table public.match_messages add column if not exists read_at timestamptz;

alter table public.match_messages enable row level security;
drop policy if exists match_msg_update_read on public.match_messages;
create policy match_msg_update_read on public.match_messages
  for update to authenticated
  using (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.match_conversations c
      where c.id = match_messages.conversation_id
        and (c.owner_id = auth.uid() or c.interested_id = auth.uid())
    )
  )
  with check (
    sender_id <> auth.uid()
    and exists (
      select 1 from public.match_conversations c
      where c.id = match_messages.conversation_id
        and (c.owner_id = auth.uid() or c.interested_id = auth.uid())
    )
  );

-- 2) تفعيل Realtime على الجداول اللي الواجهة بتسمعها، عشان أي رسالة
--    أو بوست أو تعليق أو تفاعل جديد يظهر على طول من غير تحديث يدوي.
--    سياسات RLS الحالية هي اللي بتحكم مين يشوف إيه.
do $$
declare t text;
begin
  foreach t in array array[
    'direct_messages','match_messages','match_conversations','chat_messages',
    'posts','comments','reactions','rsvps','notifications','groups',
    'group_members','service_listings','profiles'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
    -- replica identity full عشان أحداث التعديل والحذف توصل ببيانات الصف كاملة
    execute format('alter table public.%I replica identity full', t);
  end loop;
end $$;
