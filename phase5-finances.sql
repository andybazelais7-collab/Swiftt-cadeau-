-- ============================================================
-- Swiftt Cadeaux — PHASE 5 : depans + mesaj otomatik
-- Projet : https://svtnbtrefvdtypesmltr.supabase.co
--
-- ORDRE : pousser d'abord le code (admin.html), il fonctionne
-- sans ce SQL (finances sans dépenses, messages par défaut,
-- message clair dans l'onglet Estatistik).
-- Ensuite exécuter ces blocs UN par un dans Supabase → SQL Editor.
-- Sécurité : dépenses et modèles de messages réservés aux admins
-- (mêmes e-mails que les phases 2-3). Les prix restent la seule
-- ligne settings lisible publiquement (phase 3, inchangée).
-- ============================================================

-- ---------- BLOC 1 : table des dépenses ----------
create table if not exists public.expenses (id uuid primary key default gen_random_uuid(), label text not null, amount_gds integer not null check (amount_gds > 0), category text, spent_at date not null default current_date, note text, created_at timestamptz not null default now());

-- ---------- BLOC 2 : protéger la table ----------
alter table public.expenses enable row level security;

-- ---------- BLOC 3 : lecture réservée aux admins ----------
drop policy if exists "Depans par l'admin" on public.expenses;
create policy "Depans par l'admin" on public.expenses for select using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 4 : ajout réservé aux admins ----------
drop policy if exists "Ajout depans par l'admin" on public.expenses;
create policy "Ajout depans par l'admin" on public.expenses for insert with check ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 5 : modification réservée aux admins ----------
drop policy if exists "Modification depans par l'admin" on public.expenses;
create policy "Modification depans par l'admin" on public.expenses for update using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com')) with check ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 6 : suppression réservée aux admins ----------
drop policy if exists "Suppression depans par l'admin" on public.expenses;
create policy "Suppression depans par l'admin" on public.expenses for delete using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 7 : index par date ----------
create index if not exists expenses_spent_at_idx on public.expenses (spent_at desc);

-- ---------- BLOC 8 : les admins lisent tous les réglages ----------
-- (Nécessaire pour relire les modèles de messages ; l'écriture
-- admin existe déjà depuis la phase 3, la lecture publique reste
-- limitée à la ligne des prix.)
drop policy if exists "Lecture admin des reglages" on public.settings;
create policy "Lecture admin des reglages" on public.settings for select using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- FIN ----------
-- Après ces blocs : admin → onglet Estatistik → ajouter une
-- dépense test, vérifier Benefis nèt, modifier un message,
-- Enregistrer, puis ouvrir le détail d'une commande pour voir
-- le message prêt à copier / envoyer sur WhatsApp.
