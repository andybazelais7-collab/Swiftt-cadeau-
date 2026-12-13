-- ============================================================
-- Swiftt Cadeaux — PHASE 4 : portail client (compte.html)
-- Projet : https://svtnbtrefvdtypesmltr.supabase.co
--
-- ORDRE IMPORTANT :
-- 1) D'abord pousser le nouveau code (compte.html, api/claim-order.js,
--    api/create-order.js, index.html, statut.html modifiés).
-- 2) Ensuite seulement exécuter ces blocs SQL, UN par un,
--    dans Supabase → SQL Editor → Run.
-- 3) Si un bloc échoue : STOP, envoie le message d'erreur.
-- Avant ce SQL : compte.html fonctionne (inscription/connexion),
-- mais la liste « Kòmand mwen yo » reste vide (aucune politique ne
-- laisse encore le client lire ses commandes). Zéro casse.
--
-- RÉGLAGE DASHBOARD À VÉRIFIER (pas du SQL) :
-- Supabase → Authentication → Providers → Email → « Confirm email ».
--   - Activé (défaut) : après inscription, le client doit cliquer le
--     lien reçu par e-mail avant de se connecter. compte.html affiche
--     déjà le message correspondant.
--   - Désactivé : inscription = connexion immédiate, plus simple pour
--     les clients, mais n'importe qui peut créer un compte avec
--     l'e-mail d'un autre (il ne verra que les commandes de cet
--     e-mail… donc à éviter si des commandes invité portent déjà
--     cet e-mail). Recommandation : laisser « Confirm email » activé.
-- Penser aussi à Authentication → URL Configuration : ajouter
-- https://andyswiftt.online/compte.html aux Redirect URLs.
-- ============================================================

-- ---------- BLOC 1 : le client lit SES commandes seulement ----------
-- payer_email doit correspondre à l'e-mail du compte connecté (JWT).
-- Les admins gardent leur politique de lecture existante (phase 2) :
-- les politiques SELECT s'additionnent (OR), rien n'est retiré.
drop policy if exists "Lecture par le client" on public.gifts;
create policy "Lecture par le client" on public.gifts for select to authenticated using (payer_email is not null and lower(payer_email) = lower(auth.jwt() ->> 'email'));

-- ---------- BLOC 2 : index pour retrouver vite les commandes d'un client ----------
create index if not exists gifts_payer_email_idx on public.gifts (lower(payer_email));

-- ---------- FIN ----------
-- Après ces blocs : créer un compte test sur compte.html, commander
-- en étant connecté (la commande doit apparaître dans « Kont mwen »),
-- puis tester la réclamation d'une commande invité avec sa référence
-- SC-2026-XXXX + le téléphone laissé à la commande.
-- Aucune politique INSERT/UPDATE/DELETE n'est ouverte au client :
-- création par /api/create-order, réclamation par /api/claim-order,
-- statuts par l'admin — comme avant.
