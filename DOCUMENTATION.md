# Swiftt Cadeaux — Dokimantasyon / Documentation

> **An kreyòl senp :** fichye sa a eksplike kijan platfòm Swiftt Cadeaux la mache,
> kijan pou w jere l chak jou sou telefòn ou, epi sa pou w fè si yon bagay pa mache.
> **En français technique :** architecture, API, base de données, sécurité, maintenance.
>
> Site : https://andyswiftt.online — Entreprise : ANDY SWIFTT LLC
> Dènye mizajou : 13 desanm 2026 (Faz 6)

---

## 1. Sa platfòm nan ye / Vue d'ensemble

Swiftt Cadeaux vann kado dijital pèsonalize : kliyan an kreye kado a sou sit la
(6 etap), li kite WhatsApp oswa Gmail li, li peye pa **MonCash** oswa **Binance Pay**,
Boss valide peman an, epi kliyan an resevwa lyen kado a + QR code la.

3 fòmil, pri pa defo (modifiable nan admin) :

| Fòmil | Pri |
|---|---|
| Kado entèraktif | 500 GDS |
| Kalandriye sipriz | 1 000 GDS |
| Kat kolektif | 1 500 GDS |

Stack technique (volontairement simple, gérable depuis un téléphone) :
**HTML/CSS/JS statique + fonctions serverless Vercel (`api/`) + Supabase**
(PostgreSQL, Auth, Storage). Pas de React/Next.js : aucun bénéfice pour ce produit,
et le site reste rapide et gratuit à héberger. Déploiement : push GitHub → Vercel
redéploie automatiquement (~1 minute).

## 2. Paj yo / Pages

| Fichier | Rôle |
|---|---|
| `index.html` | Akèy + kreyatè kado 6 etap + seksyon maketing |
| `c.html` | Paj kado destinataire a (sèvi sou `/c/<id>`) |
| `admin.html` | Dashboard admin (pwoteje pa koneksyon) |
| `compte.html` | Pòtay kliyan : kont, kòmand mwen yo, reklamasyon |
| `statut.html` | Swivi kòmand pa lyen (san kont) |
| `legal.html` | Kondisyon, ranbousman, konfidansyalite |
| `guides/` | 5 gid SEO + index |
| `config.js` | Konfigirasyon piblik (URL Supabase, kle **piblik**, pri, peman) |
| `i18n.js` | Tradiksyon ht/fr/en (176 kle chak lang) |
| `patch.js` | Ti koreksyon tèks an dirèk (delè 24 h, Nwèl) — dèt teknik koni |
| `sw.js` | Service worker notifikasyon push + bouton « Peye ✓ » |
| `sitemap.xml`, `robots.txt`, `manifest.webmanifest` | SEO + PWA |

⚠️ **Pa janm efase** `google9d3ca1fe9add995c.html` : se li ki valide sit la nan Google Search Console.

## 3. API yo / Fonctions serverless (`api/`)

| Endpoint | Auth | Rôle |
|---|---|---|
| `POST /api/create-order` | Piblik (rate limit 5/10 min/IP) | Kreye kòmand, **pri enpoze pa sèvè a**, URL upload siyen pou foto |
| `POST /api/attach-media` | Token HMAC `attach:<id>` | Ratache foto/audio upload yo ak kòmand la |
| `POST /api/sign-media` | Piblik, limite | URL siyen 1 èdtan, sèlman pou foto ki nan kado sa a |
| `GET /c/<id>` (`gift-page.js`) | Piblik | Paj kado + tags Open Graph (foto siyen 7 jou) |
| `POST /api/notify` | Header `x-notify-secret` | Webhook Supabase → push bay admin + bouton « Peye ✓ » |
| `POST /api/confirm-payment` | Token HMAC kòmand la | « Peye ✓ » : estati → `ready`, retounen lyen + kontak kliyan |
| `POST /api/claim-order` | Jeton kont kliyan | Rale yon kòmand envite sou kont la (referans + telefòn) |

Varyab anviwònman Vercel (non sèlman — **valè yo pa janm nan kòd la**) :
`SUPABASE_SERVICE_ROLE_KEY`, `NOTIFY_SECRET`, `VAPID_PRIVATE_KEY`.
Apre chanjman varyab : redeplwaye (yon ti commit) pou yo aplike.

## 4. Baz done / Tables Supabase

Pwojè : `svtnbtrefvdtypesmltr` (https://supabase.com/dashboard/project/svtnbtrefvdtypesmltr)

| Table | Kontni |
|---|---|
| `gifts` | Kòmand yo : `ref` (SC-2026-0001), type, theme, title, message, blocks, status (`pending`/`verified`/`ready`), payment_method, payer_name/phone/email, price_gds, dates |
| `settings` | Reglaj : `prices` (pri + fòmil aktive), `messages` (modèl mesaj) |
| `expenses` | Depans biznis la (libellé, montant GDS, catégorie, date) |
| `audit_log` | Jounal aksyon : chanjman estati, reklamasyon |
| `push_subscriptions` | Abònman push telefòn admin la |
| Storage `gift-photos` | Foto/audio kliyan — **bucket prive**, URL siyen sèlman |

Fichye SQL yo (istorik, deja egzekite) : `supabase-setup.sql`,
`phase2-security.sql`, `phase3-settings.sql`, `phase4-portal.sql`, `phase5-finances.sql`.

### Sekirite done / RLS (Row Level Security)

- `gifts` : **okenn lekti piblik**. Admin yo li tout ; yon kliyan konekte li sèlman
  kòmand kote `payer_email` = imèl kont li. Paj kado a pase pa fonksyon RPC
  `get_gift(id)` ki retounen sèlman chan kado a, **san kontak payè a**.
- Kreyasyon kòmand : sèlman pa `/api/create-order` (pri sèvè). INSERT piblik fèmen.
- `settings` : lekti piblik sèlman pou liy `prices` la ; ekriti admin sèlman.
- `expenses`, `audit_log` : admin sèlman.
- Foto : bucket prive, limit 10 Mo, tip imaj/audio sèlman, chemen owaza.
- Kle piblik (`sb_publishable_…`) nan `config.js` : nòmal, li fèt pou sa.
  Kle **secret** la rete nan Vercel sèlman — pa janm mete l nan kòd sit la,
  pa janm voye l bay pèsonn.

Admin yo (imèl nan politik RLS yo) : `andybazelais380@gmail.com`,
`4ndysuperman@gmail.com`. Pou ajoute yon admin : kreye kont li nan Supabase
Authentication, epi ajoute imèl li nan chak politik RLS ki liste imèl yo
(gade fichye SQL faz 2-5 yo) — mande SWIFTT AI fè l avè w.

## 5. Flux kòmand / Flux commande et paiement

1. Kliyan kreye kado a (6 etap), wè apèsi a **anvan li peye**.
2. Li kite WhatsApp oswa Gmail, klike « Voye kòmand mwen » →
   `/api/create-order` anrejistre l (`pending`, referans SC-…), foto yo upload
   ak URL siyen, `/api/attach-media` ratache yo.
3. Webhook Supabase → `/api/notify` → **push sou telefòn Boss** ak bouton
   « Peye ✓ » / « Poko ». (Siveyans sekou chak 2 minit pa SWIFTT AI tou.)
4. Kliyan peye MonCash/Binance, voye prèv sou WhatsApp.
5. Boss tape **« Peye ✓ »** nan notifikasyon an → estati `ready` → WhatsApp
   louvri ak mesaj livrezon + lyen an pare. Oswa li valide nan admin la.
6. Kliyan an swiv kòmand li nan `statut.html` oswa nan kont li (`compte.html`).

**Règ an lò :** pa janm konfime yon peman otomatikman san prèv fyab.
Peman otomatik MonCash Business : kont sandbox kreye 13 desanm 2026,
e-mail validasyon an atant — lè l rive, n ap branche `/api/moncash-return`.

## 6. Admin chak jou / Administration quotidienne

Adrès : **https://andyswiftt.online/admin.html** (konekte ak imèl admin ou).

- **Kat estatistik** : total, an atant, pare/livre, chif dafè, kòmand jodi a.
- **Alèt kòmand an reta** : `verified` depi plis pase 24 èdtan, `pending`
  depi plis pase 48 èdtan — valide oswa kontakte kliyan an yon tap.
- **Onglet Kòmand** : rechèch (referans, non, telefòn), filtè (estati, fòmil,
  peman, peryòd), detay chak kòmand, ekspòtasyon Excel, enprime/PDF.
- **Onglet Kliyan** : chak kliyan, kantite kòmand, total li depanse.
- **Onglet Estatistik** : grafik lavant (14 jou / 6 mwa), **finans**
  (chif dafè, peman resevwa, peman an atant, depans, **benefis nèt**),
  **pri ak fòmil** (chanje pri, aktive/dezaktive), **modèl mesaj otomatik**
  (konfimasyon / peman valide / livrezon, varyab `{ref}` `{lyen}` `{pri}`),
  rapò finansye Excel.
- **Notifikasyon** : bouton « Aktive notifikasyon » — si push yo sispann rive,
  retape l pou renouvle abònman an.

⚠️ Si w chanje yon pri nan admin la, FAQ ak gid SEO yo ap toujou montre ansyen
pri a : di SWIFTT AI mete yo ajou.

## 7. Pòtay kliyan / Portail client

`compte.html` : enskripsyon/koneksyon imèl+modpas (Supabase Auth, konfimasyon
imèl aktive). Kliyan konekte wè sèlman kòmand pa l ; si l kòmande pandan l
konekte, kòmand la lye otomatikman ; sinon li ka **rale** yon kòmand envite ak
referans + nimewo telefòn li te kite a. Erè yo jenerik : yo pa janm revele si
yon referans egziste.

## 8. Tès / Tests automatisés

```bash
npm test
```

31 tès, zewo depandans (`node:test` natif), nan `tests/` : validasyon kòmand,
pri enpoze, reklamasyon, token HMAC, chemen foto, finans, reta, filtè, kliyan,
CSV, parite tradiksyon ht/fr/en. **Kouri yo anvan chak gwo chanjman.**
Limit : pa gen navigatè headless — rendu mobil la verifye sou telefòn Boss.

## 9. Sovgad / Procédure de sauvegarde

1. **Kòd** : GitHub (`andybazelais7-collab/Swiftt-cadeau-`) = sovgad prensipal la.
   Chak push se yon vèsyon ou ka retounen ladan l.
2. **Kòmand + finans** : admin → ekspòtasyon Excel (kòmand + rapò finansye),
   omwen yon fwa pa mwa, konsève fichye a yon kote ki an sekirite.
3. **Baz done** : Supabase Dashboard → Database → Backups (plan gratis la
   konsève sovgad otomatik limite ; ekspòtasyon CSV admin la se sekou ou).
4. **Foto kliyan** : nan bucket prive `gift-photos` (Storage Supabase).

## 10. Antretyen / Maintenance

- **Chanje pri / dezaktive fòmil** : admin → Estatistik → Pri ak fòmil.
- **Chanje mesaj otomatik** : admin → Estatistik → Mesaj otomatik.
- **Ajoute depans** : admin → Estatistik → Depans.
- **Nouvo admin** : gade seksyon 4 la.
- **Fichye `.bak-*`** : ansyen sovgad lokal, **pa janm pouse yo** sou GitHub ;
  achive yo lokalman lè yo vin twòp.
- **`netlify.toml`** : vestij ansyen hosting la (tout bagay sou Vercel kounye a).
  Ka efase lè Boss konfime li pa bezwen Netlify ankò — pa efase san konfimasyon.
- **Pèfòmans** : konpresyon Brotli Vercel aktif ; cache assets 7 jou,
  HTML revalidasyon, API `no-store` (gade `vercel.json`) ; imaj demo yo
  an WebP ak dimansyon + lazy loading.

## 11. Depanaj / Dépannage

| Pwoblèm | Solisyon |
|---|---|
| Push pa rive | Louvri admin, retape « Aktive notifikasyon », otorize si yo mande w |
| Kliyan pa ka kòmande | Verifye fòmil la aktive (Estatistik), mande l rechaje paj la |
| Foto kado pa parèt | URL siyen yo dire 1 èdtan, paj la renouvle yo otomatikman ; rechaje paj la |
| Pri sou sit la pa chanje | Pri yo soti nan `settings` ; verifye ou te klike « Anrejistre pri yo » |
| Kliyan pa wè kòmand li nan kont la | Li dwe rale l ak referans + telefòn, oswa kòmande pandan l konekte |
| Sit la parèt an « mode ordinateur » | Dezaktive « Version ordinateur » nan Chrome telefòn nan |
| MonCash otomatik | An atant e-mail validasyon sandbox la ; peman manyèl kontinye mache |

## 12. Istorik faz yo / Résumé des phases 1-6

1. **Faz 1 — Odit** : envantè, pwoblèm pa gravite (kritik : lekti piblik kòmand yo).
2. **Faz 2 — Sekirite** : lekti fèmen (RPC), pri sèvè, foto prive, referans
   SC-2026-XXXX, jounal aksyon, anti-spam.
3. **Faz 3 — Dashboard pro** : rechèch, filtè, detay, ekspòtasyon, kliyan,
   grafik, jesyon pri/fòmil.
4. **Faz 4 — Pòtay kliyan** : kont, kòmand mwen yo, reklamasyon.
5. **Faz 5 — Otomatizasyon + finans** : depans, benefis nèt, rapò, alèt reta,
   mesaj otomatik.
6. **Faz 6 — Tès + optimizasyon + dokimantasyon** : 31 tès otomatik, cache,
   lazy loading, netwayaj, dokiman sa a, odit sekirite final.

Platfòm nan pare pou plis kliyan. Pwochen etap posib : peman MonCash otomatik
(lè sandbox la valide), Binance Pay Merchant, PayPal.
