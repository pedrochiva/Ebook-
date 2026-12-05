create table if not exists public.saved_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  ebook_id uuid not null references public.ebooks(id) on delete cascade,
  saved_at timestamptz not null default now(),
  constraint saved_books_user_ebook_unique unique (user_id, ebook_id)
);

alter table public.saved_books enable row level security;

create policy "users_read_own_saved_books" on public.saved_books
for select to authenticated using ((select auth.uid()) = user_id);

create policy "users_save_own_books" on public.saved_books
for insert to authenticated with check (
  (select auth.uid()) = user_id
  and exists (select 1 from public.ebooks e where e.id = ebook_id and e.status = 'published' and e.price = 0)
);

create policy "users_remove_own_saved_books" on public.saved_books
for delete to authenticated using ((select auth.uid()) = user_id);

create index if not exists saved_books_user_saved_at_idx on public.saved_books(user_id, saved_at desc);
