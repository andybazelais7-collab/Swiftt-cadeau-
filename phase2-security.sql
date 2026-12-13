-- ============================================================
-- Swiftt Cadeaux — PHASE 2 : sécurité données clients
-- Projet : https://svtnbtrefvdtypesmltr.supabase.co
--
-- ORDRE IMPORTANT :
-- 1) D'abord pousser le nouveau code (api/create-order.js,
--    api/attach-media.js, api/sign-media.js, index/c/statut/admin
--    modifiés) et vérifier qu'une commande test passe.
-- 2) Ensuite seulement exécuter ces blocs SQL, UN par un,
--    dans Supabase → SQL Editor → Run.
-- 3) Si un bloc échoue : STOP, envoie le message d'erreur.
-- Le code est compatible avant/après : zéro casse si l'ordre est suivi.
-- ============================================================

-- ---------- BLOC 1 : colonne référence commande ----------
alter table public.gifts add column if not exists ref text;

-- ---------- BLOC 2 : compteur des références ----------
create sequence if not exists public.gift_ref_seq;

-- ---------- BLOC 3 : fonction qui fabrique la référence ----------
create or replace function public.set_gift_ref() returns trigger language plpgsql as $$ begin if new.ref is null then new.ref := 'SC-' || extract(year from now())::int || '-' || lpad(nextval('public.gift_ref_seq')::text, 4, '0'); end if; return new; end; $$;

-- ---------- BLOC 4 : brancher la référence sur chaque nouvelle commande ----------
drop trigger if exists gifts_set_ref on public.gifts;
create trigger gifts_set_ref before insert on public.gifts for each row execute function public.set_gift_ref();

-- ---------- BLOC 5 : références pour les anciennes commandes ----------
with ordered as (select id, row_number() over (order by created_at, id) as n from public.gifts where ref is null) update public.gifts g set ref = 'SC-' || extract(year from g.created_at)::int || '-' || lpad(ordered.n::text, 4, '0') from ordered where g.id = ordered.id;

-- ---------- BLOC 6 : le compteur continue après les anciennes ----------
select setval('public.gift_ref_seq', greatest((select count(*) from public.gifts), 1));

-- ---------- BLOC 7 : référence unique ----------
create unique index if not exists gifts_ref_unique on public.gifts (ref);

-- ---------- BLOC 8 : lecture d'UN cadeau par son lien (champs minimaux) ----------
-- Aucune coordonnée payeur : pas de payer_name/phone/email.
create or replace function public.get_gift(p_id uuid) returns table (id uuid, ref text, type text, theme text, title text, message text, hint text, style jsonb, blocks jsonb, opening jsonb, status text, price_gds integer, created_at timestamptz) language sql security definer set search_path = public stable as $$ select g.id, g.ref, g.type, g.theme, g.title, g.message, g.hint, g.style, g.blocks, g.opening, g.status, g.price_gds, g.created_at from public.gifts g where g.id = p_id; $$;

-- ---------- BLOC 9 : autoriser l'appel de get_gift ----------
revoke all on function public.get_gift(uuid) from public;
grant execute on function public.get_gift(uuid) to anon, authenticated;

-- ---------- BLOC 10 : fermer la lecture publique de la table ----------
drop policy if exists "Lecture publique des cadeaux" on public.gifts;

-- ---------- BLOC 11 : lecture réservée aux admins ----------
drop policy if exists "Lecture par l'admin" on public.gifts;
create policy "Lecture par l'admin" on public.gifts for select using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 12 : fermer la création publique ----------
-- (Les commandes passent maintenant par /api/create-order, prix serveur.)
drop policy if exists "Création publique des cadeaux" on public.gifts;

-- ---------- BLOC 13 : journal d'actions ----------
create table if not exists public.audit_log (id uuid primary key default gen_random_uuid(), gift_id uuid, action text not null, actor text, created_at timestamptz not null default now());

-- ---------- BLOC 14 : journal protégé ----------
alter table public.audit_log enable row level security;

-- ---------- BLOC 15 : journal lisible par les admins seulement ----------
drop policy if exists "Journal par l'admin" on public.audit_log;
create policy "Journal par l'admin" on public.audit_log for select using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- BLOC 16 : fonction journal (changements de statut) ----------
create or replace function public.log_gift_status() returns trigger language plpgsql security definer set search_path = public as $$ begin if old.status is distinct from new.status then insert into public.audit_log (gift_id, action, actor) values (new.id, 'status:' || old.status || '->' || new.status, coalesce(lower(auth.jwt() ->> 'email'), 'system')); end if; return new; end; $$;

-- ---------- BLOC 17 : brancher le journal ----------
drop trigger if exists gifts_log_status on public.gifts;
create trigger gifts_log_status after update on public.gifts for each row execute function public.log_gift_status();

-- ---------- BLOC 18 : bucket photos PRIVÉ + limites de fichiers ----------
update storage.buckets set public = false, file_size_limit = 10485760, allowed_mime_types = array['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/aac'] where id = 'gift-photos';

-- ---------- BLOC 19 : fermer la lecture publique des photos ----------
drop policy if exists "Lecture publique des photos" on storage.objects;

-- ---------- BLOC 20 : fermer l'envoi public des photos ----------
-- (Uploads par URLs signées émises par le serveur uniquement.)
drop policy if exists "Envoi public des photos" on storage.objects;

-- ---------- BLOC 21 : lecture photos réservée aux admins ----------
drop policy if exists "Lecture des photos par l'admin" on storage.objects;
create policy "Lecture des photos par l'admin" on storage.objects for select using (bucket_id = 'gift-photos' and (lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

-- ---------- FIN ----------
-- Après ces blocs : tester une commande complète, ouvrir le cadeau,
-- vérifier le statut, valider avec « Peye ✓ », regarder le dashboard.
-- Note : si le bloc 18 échoue dans le SQL Editor, faire l'équivalent
-- dans le dashboard : Storage → gift-photos → Settings → décocher
-- « Public bucket », limite 10 MB.
