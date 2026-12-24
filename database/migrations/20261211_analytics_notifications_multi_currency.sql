-- EbookHub: preços em várias moedas, visitas e notificações.
create table if not exists public.ebook_prices (
 id uuid primary key default gen_random_uuid(),
 ebook_id uuid not null references public.ebooks(id) on delete cascade,
 currency text not null check (currency in ('AOA','BRL','EUR','USD','MZN')),
 amount numeric(12,2) not null check (amount >= 0),
 checkout_url text,
 payment_provider text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (ebook_id,currency),
 check (checkout_url is null or checkout_url ~* '^https://')
);
alter table public.ebook_prices enable row level security;
create policy "Public can read prices for published ebooks" on public.ebook_prices for select to anon, authenticated using (exists (select 1 from public.ebooks e where e.id=ebook_id and e.status='published'));
create policy "Admins manage ebook prices" on public.ebook_prices for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
grant select on public.ebook_prices to anon, authenticated;
grant insert, update, delete on public.ebook_prices to authenticated;

create table if not exists public.site_visits (id uuid primary key default gen_random_uuid(), visitor_id uuid not null, page_path text not null, visited_at timestamptz not null default now());
create index if not exists site_visits_visited_at_idx on public.site_visits(visited_at desc);
create index if not exists site_visits_visitor_id_idx on public.site_visits(visitor_id);
alter table public.site_visits enable row level security;
create policy "Visitors can record site visits" on public.site_visits for insert to anon, authenticated with check (page_path <> '' and length(page_path) <= 500);
create policy "Admins can read site visits" on public.site_visits for select to authenticated using ((select private.is_admin()));
grant insert on public.site_visits to anon, authenticated;
grant select on public.site_visits to authenticated;

create table if not exists public.notifications (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, title text not null check (length(title) between 1 and 180), body text not null check (length(body) between 1 and 2000), type text not null default 'info' check (type in ('info','success','warning','ebook')), created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(), read_at timestamptz);
alter table public.notifications enable row level security;
create policy "Users read own and broadcast notifications" on public.notifications for select to authenticated using (user_id=(select auth.uid()) or user_id is null);
create policy "Admins manage notifications" on public.notifications for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert, update, delete on public.notifications to authenticated;

create table if not exists public.notification_reads (notification_id uuid not null references public.notifications(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, read_at timestamptz not null default now(), primary key (notification_id,user_id));
alter table public.notification_reads enable row level security;
create policy "Users manage their notification reads" on public.notification_reads for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
grant select, insert, update, delete on public.notification_reads to authenticated;
