-- Swiftt Cadeaux — correction des règles admin
-- À coller dans l'éditeur SQL du projet
-- https://svtnbtrefvdtypesmltr.supabase.co puis Run.
-- Rend les règles insensibles aux majuscules/minuscules :
-- Andybazelais380@gmail.com ou andybazelais380@gmail.com, pareil.
drop policy if exists "Mise à jour par l'admin" on public.gifts;
create policy "Mise à jour par l'admin"
  on public.gifts for update
  using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'))
  with check ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

drop policy if exists "Suppression par l'admin" on public.gifts;
create policy "Suppression par l'admin"
  on public.gifts for delete
  using ((lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));

drop policy if exists "Suppression des photos par l'admin" on storage.objects;
create policy "Suppression des photos par l'admin"
  on storage.objects for delete
  using (bucket_id = 'gift-photos'
    and (lower(auth.jwt() ->> 'email')) in ('andybazelais380@gmail.com', '4ndysuperman@gmail.com'));
