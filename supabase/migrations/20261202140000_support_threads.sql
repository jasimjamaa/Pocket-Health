create table if not exists public.support_threads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 50),
  body text not null check (char_length(body) between 1 and 10000),
  author_id uuid not null references auth.users(id) on delete cascade,
  posted_at timestamptz not null default now()
);

create table if not exists public.support_replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.support_threads(id) on delete cascade,
  parent_id uuid references public.support_replies(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 10000),
  author_id uuid not null references auth.users(id) on delete cascade,
  posted_at timestamptz not null default now()
);

create index if not exists support_replies_by_thread on public.support_replies(thread_id, posted_at);

alter table public.support_threads enable row level security;
alter table public.support_replies enable row level security;

-- The Edge Function is the only app-facing API. These policies also prevent direct writes by another user.
create policy "authenticated users can read support threads" on public.support_threads for select to authenticated using (true);
create policy "authors can create their threads" on public.support_threads for insert to authenticated with check (author_id = auth.uid());
create policy "authors can delete their threads" on public.support_threads for delete to authenticated using (author_id = auth.uid());
create policy "authenticated users can read support replies" on public.support_replies for select to authenticated using (true);
create policy "authors can create replies" on public.support_replies for insert to authenticated with check (author_id = auth.uid());
create policy "authors can delete replies" on public.support_replies for delete to authenticated using (author_id = auth.uid());
