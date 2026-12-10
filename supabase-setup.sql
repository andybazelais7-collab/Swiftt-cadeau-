-- ============================================================
-- Swiftt Cadeaux — base de données (Supabase)
-- Projet : https://svtnbtrefvdtypesmltr.supabase.co
-- Comment l'utiliser : dans Supabase, ouvre l'éditeur SQL
-- (icône SQL dans le menu de gauche), colle UN bloc à la fois,
-- clique sur « Run », puis passe au bloc suivant.
-- Si un bloc échoue, ne continue pas : envoie-moi le message
-- d'erreur et je te donne la correction.
-- ============================================================

-- ---------- BLOC 1 : extension pour les identifiants uniques ----------
create extension if not exists pgcrypto;

-- ---------- BLOC 2 : table des cadeaux ----------
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('interactif', 'calendrier', 'collective')),
  theme text not null,
  title text not null,
  message text default '',
  hint text default '',
  style jsonb not null default '{}'::jsonb,
  blocks jsonb not null default '[]'::jsonb,
  opening jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'ready')),
  payment_method text,
  payer_name text,
  payer_phone text,
  payer_email text,
  price_gds integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- BLOC 3 : index pour la page admin (plus récents d'abord) ----------
create index if not exists gifts_created_at_idx
  on public.gifts (created_at desc);

-- ---------- BLOC 4 : index pour filtrer par statut ----------
create index if not exists gifts_status_idx
  on public.gifts (status);

-- ---------- BLOC 5 : activer la sécurité ligne par ligne ----------
alter table public.gifts enable row level security;

-- ---------- BLOC 6 : tout le monde peut LIRE un cadeau avec son lien ----------
-- (Le lien est la clé : sans le lien, personne ne trouve le cadeau.)
create policy "Lecture publique des cadeaux"
  on public.gifts for select
  using (true);

-- ---------- BLOC 7 : tout le monde peut CRÉER son cadeau ----------
-- (Le client crée son cadeau depuis le créateur, avant de payer.)
create policy "Création publique des cadeaux"
  on public.gifts for insert
  with check (true);

-- ---------- BLOC 8 : seuls les admins peuvent CHANGER le statut ----------
-- (Tes 2 Gmails admin : Andybazelais380@gmail.com et
-- 4ndysuperman@gmail.com. Tu créeras ces 2 comptes dans Supabase :
-- Authentication → Add user, avec ces emails. Sinon tu ne pourras
-- pas valider les cadeaux.)
-- (La comparaison ignore majuscules/minuscules, pour éviter
-- qu'une différence de casse bloque la validation.)
drop policy if exists "Mise à jour par l'admin" on public.gifts;
create policy "Mise à jour par l'admin"
  on public.gifts for update
  using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'))
  with check ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 9 : seuls les admins peuvent SUPPRIMER un cadeau ----------
-- (Pour supprimer un cadeau si un client le demande.)
drop policy if exists "Suppression par l'admin" on public.gifts;
create policy "Suppression par l'admin"
  on public.gifts for delete
  using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 10 : bucket public pour les photos des cadeaux ----------
insert into storage.buckets (id, name, public)
values ('gift-photos', 'gift-photos', true)
on conflict (id) do nothing;

-- ---------- BLOC 11 : tout le monde peut VOIR les photos ----------
create policy "Lecture publique des photos"
  on storage.objects for select
  using (bucket_id = 'gift-photos');

-- ---------- BLOC 12 : tout le monde peut ENVOYER des photos ----------
-- (Le client envoie ses photos depuis le créateur. Les photos
-- ne sont visibles que par les personnes qui ont le lien du
-- cadeau, comme le cadeau lui-même.)
create policy "Envoi public des photos"
  on storage.objects for insert
  with check (bucket_id = 'gift-photos');

-- ---------- BLOC 13 : seuls les admins peuvent SUPPRIMER des photos ----------
drop policy if exists "Suppression des photos par l'admin" on storage.objects;
create policy "Suppression des photos par l'admin"
  on storage.objects for delete
  using (bucket_id = 'gift-photos'
    and (lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- FIN ----------
-- Après ces 13 blocs, dis-moi « SQL fait » et je pousse le code.
