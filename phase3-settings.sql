-- ============================================================
-- Swiftt Cadeaux — PHASE 3 : prix et formules modifiables
-- Projet : https://svtnbtrefvdtypesmltr.supabase.co
--
-- ORDRE : pousser d'abord le code (admin, index, api/create-order),
-- il fonctionne avec les prix 500/1000/1500 par défaut.
-- Ensuite exécuter ces blocs UN par un dans Supabase → SQL Editor.
-- Sécurité : lecture publique UNIQUEMENT de la ligne des prix
-- (ce sont les prix affichés sur le site), écriture admins seuls.
-- ============================================================

-- ---------- BLOC 1 : table des réglages ----------
create table if not exists public.settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());

-- ---------- BLOC 2 : protéger la table ----------
alter table public.settings enable row level security;

-- ---------- BLOC 3 : prix de départ (500 / 1 000 / 1 500 GDS, tous actifs) ----------
insert into public.settings (key, value) values ('prices', '{"interactif":{"gds":500,"enabled":true},"calendrier":{"gds":1000,"enabled":true},"collective":{"gds":1500,"enabled":true}}'::jsonb) on conflict (key) do nothing;

-- ---------- BLOC 4 : lecture publique des prix seulement ----------
drop policy if exists "Lecture publique des prix" on public.settings;
create policy "Lecture publique des prix" on public.settings for select using (key = 'prices');

-- ---------- BLOC 5 : création réservée aux admins ----------
drop policy if exists "Ecriture admin des reglages" on public.settings;
create policy "Ecriture admin des reglages" on public.settings for insert with check ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 6 : modification réservée aux admins ----------
drop policy if exists "Modification admin des reglages" on public.settings;
create policy "Modification admin des reglages" on public.settings for update using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com')) with check ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- FIN ----------
-- Après ces blocs : admin → onglet Estatistik → Pri ak fòmil,
-- changer un prix, Enregistrer, puis vérifier sur le site et
-- passer une commande test (le prix serveur doit suivre).
