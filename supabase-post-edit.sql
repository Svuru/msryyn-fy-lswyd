-- مصريين في السويد: تعديل البوست لصاحبه أو الأدمن فقط
-- آمن للتكرار، ما بيمسحش بيانات. شغّله مرة واحدة في SQL Editor.
-- السياسة الحالية posts_write بتسمح لصاحب البوست بكل العمليات على بوسته.
-- هنا بنضيف للأدمن حق تعديل أي بوست، ونمنع تغيير صاحب البوست أو مجموعته بالتعديل.

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
      or coalesce(lower(auth.jwt() ->> 'email'), '') = 'miro@outlook.ie';
$$;
revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

alter table public.posts enable row level security;

drop policy if exists posts_update_admin on public.posts;
create policy posts_update_admin on public.posts for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- التعديل ما يغيّرش صاحب البوست ولا مجموعته ولا تاريخ نشره
create or replace function public.protect_post_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.role() = 'authenticated' then
    new.author_id := old.author_id;
    new.group_id := old.group_id;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists protect_post_owner on public.posts;
create trigger protect_post_owner before update on public.posts
  for each row execute function public.protect_post_owner();
