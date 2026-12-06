-- Run this once in the Supabase SQL Editor.

create table public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('editor','reviewer'))
);

create table public.docs (
  collection text not null check (collection in ('countries','categories','parties','entries','reviews','flags')),
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,200}$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 12000),
  created_by uuid,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

-- The database, not the browser, records who wrote a row and when.
create function public.stamp_doc() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
    new.data := new.data || jsonb_build_object('by', auth.uid()::text, 'at', (extract(epoch from clock_timestamp()) * 1000)::bigint);
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger stamp_doc before insert or update on public.docs
  for each row execute function public.stamp_doc();

alter table public.members enable row level security;
alter table public.docs enable row level security;

revoke all on public.members, public.docs from anon, authenticated;
grant select on public.docs to anon, authenticated;
grant insert, update on public.docs to authenticated;
grant select on public.members to authenticated;

create policy "see own role" on public.members for select to authenticated
  using (user_id = auth.uid());

create policy "everyone reads" on public.docs for select to anon, authenticated
  using (true);

-- Members add. Only reviewers write reviews.
create policy "members add" on public.docs for insert to authenticated
  with check (exists (select 1 from public.members m where m.user_id = auth.uid()
    and (docs.collection <> 'reviews' or m.role = 'reviewer')));

-- Nothing is overwritten except a review decision. Edits are saved as new entries.
create policy "reviewers change reviews" on public.docs for update to authenticated
  using (collection = 'reviews' and exists (select 1 from public.members m where m.user_id = auth.uid() and m.role = 'reviewer'))
  with check (collection = 'reviews' and exists (select 1 from public.members m where m.user_id = auth.uid() and m.role = 'reviewer'));
