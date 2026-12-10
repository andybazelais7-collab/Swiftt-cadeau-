/* Vercel — page cadeau avec tags Open Graph du cadeau.
   /c/<id> -> cette fonction lit le cadeau dans Supabase (lecture
   publique) et renvoie c.html avec les tags OG du cadeau.
   Si quoi que ce soit échoue, on renvoie c.html tel quel : le
   JavaScript de la page affichera le cadeau (ou « introuvable »).
   La clé ci-dessous est la clé PUBLIQUE, faite pour être exposée. */
const fs = require("fs");
const path = require("path");

const SUPABASE_URL = "https://svtnbtrefvdtypesmltr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_vlA_FjFTUAS6Hbusu38YpA_tAzjM5aR";
const SITE_IMAGE = "https://swifttcadeau5.netlify.app/assets/og-image.jpg";

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function firstPhoto(gift) {
  const blocks = Array.isArray(gift.blocks) ? gift.blocks : [];
  for (const b of blocks) {
    if (b.type === "mots" && b.photo && b.photo.url) return b.photo.url;
    if (b.type === "galerie" && b.photos && b.photos.length && b.photos[0].url) return b.photos[0].url;
  }
  return null;
}

module.exports = async (req, res) => {
  let html;
  try {
    html = fs.readFileSync(path.join(process.cwd(), "c.html"), "utf8");
  } catch (e) {
    res.status(500).send("Page cadeau indisponible pour le moment.");
    return;
  }
  const id = String((req.query && req.query.id) || "");
  const host = req.headers["x-forwarded-host"] || req.headers.host || "swiftt-cadeau.vercel.app";
  const pageUrl = "https://" + host + "/c/" + encodeURIComponent(id);
  if (!id) { res.setHeader("Content-Type", "text/html; charset=utf-8"); res.send(html); return; }
  try {
    const r = await fetch(
      SUPABASE_URL + "/rest/v1/gifts?id=eq." + encodeURIComponent(id) + "&select=title,message,blocks,status",
      { headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY } }
    );
    if (!r.ok) throw new Error("supabase " + r.status);
    const rows = await r.json();
    const gift = rows && rows[0];
    if (!gift) throw new Error("gift not found");
    const title = (gift.title || "Une surprise pour toi") + " — Swiftt Cadeaux";
    const desc = (gift.message || "Quelqu'un t'a préparé une surprise avec Swiftt Cadeaux. Ouvre-la.").slice(0, 200);
    const img = firstPhoto(gift) || SITE_IMAGE;
    html = html
      .replace(/<title>[^<]*<\/title>/, "<title>" + esc(title) + "</title>")
      .replace(/<meta property="og:title" content="[^"]*" \/>/, '<meta property="og:title" content="' + esc(title) + '" />')
      .replace(/<meta property="og:description" content="[^"]*" \/>/, '<meta property="og:description" content="' + esc(desc) + '" />')
      .replace(/<meta property="og:image" content="[^"]*" \/>/, '<meta property="og:image" content="' + esc(img) + '" />')
      .replace(/<meta name="description" content="[^"]*" \/>/, '<meta name="description" content="' + esc(desc) + '" />');
    // URL canonique de la page cadeau (pour le partage WhatsApp).
    if (!/og:url/.test(html)) {
      html = html.replace("</head>", '<meta property="og:url" content="' + esc(pageUrl) + '" />\n</head>');
    }
  } catch (e) {
    // On laisse les tags génériques : la page se charge quand même.
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=60");
  res.send(html);
};
