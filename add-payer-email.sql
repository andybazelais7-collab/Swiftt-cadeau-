-- Swiftt Cadeaux — ajouter la colonne email du payeur
-- À coller dans l'éditeur SQL du projet
-- https://svtnbtrefvdtypesmltr.supabase.co puis Run.
-- (Le créateur laisse désormais le client choisir : son numéro
-- WhatsApp OU son Gmail. L'email est enregistré dans payer_email,
-- le numéro dans payer_phone.)
alter table public.gifts add column if not exists payer_email text;
