-- Swiftt Cadeaux — notifications push (à exécuter UNE fois dans Supabase SQL Editor)
create table if not exists public.push_subscriptions (id uuid primary key default gen_random_uuid(), endpoint text unique not null, subscription jsonb not null, created_at timestamptz not null default now());
alter table public.push_subscriptions enable row level security;
create policy "Abonnement push par admin connecte" on public.push_subscriptions for insert to authenticated with check (true);
create policy "Maj abonnement push par admin connecte" on public.push_subscriptions for update to authenticated using (true) with check (true);
