// Swiftt Cadeaux — URLs signées de lecture des photos/audio (Phase 2).
// Le bucket gift-photos devient privé (phase2-security.sql). La page
// cadeau demande ici des URLs signées (1 h) UNIQUEMENT pour les chemins
// réellement référencés dans les blocs de CE cadeau (vérifié côté
// serveur avec la clé service_role). Anciens cadeaux : les URLs publiques
// stockées dans les blocs sont converties en chemins, puis signées.
const SUPABASE_URL = "https://svtnbtrefvdtypesmltr.supabase.co";
const EXPIRES = 3600;

function pathFromUrl(url) {
  const m = String(url || "").match(/\/object\/(?:public|sign)\/gift-photos\/([^?]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}
function collectPaths(blocks) {
  const out = new Set();
  (Array.isArray(blocks) ? blocks : []).forEach((b) => {
    if (!b) return;
    if (b.photo) { const p = b.photo.path || pathFromUrl(b.photo.url); if (p) out.add(p); }
    if (b.audio) { const p = b.audio.path || pathFromUrl(b.audio.url); if (p) out.add(p); }
    (b.photos || []).forEach((p) => { const q = p && (p.path || pathFromUrl(p.url)); if (q) out.add(q); });
  });
  return out;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return res.status(500).json({ error: "env manquantes" });
  const giftId = req.body && req.body.giftId;
  if (!giftId) return res.status(400).json({ error: "giftId manquant" });

  const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey };
  let gift;
  try {
    const r = await fetch(
      SUPABASE_URL + "/rest/v1/gifts?id=eq." + encodeURIComponent(giftId) + "&select=blocks",
      { headers }
    );
    if (!r.ok) return res.status(502).json({ error: "supabase " + r.status });
    const rows = await r.json();
    gift = rows && rows[0];
  } catch (e) {
    return res.status(502).json({ error: "supabase injoignable" });
  }
  if (!gift) return res.status(404).json({ error: "cadeau introuvable" });

  const paths = Array.from(collectPaths(gift.blocks)).slice(0, 40);
  const urls = {};
  for (const path of paths) {
    try {
      const r = await fetch(SUPABASE_URL + "/storage/v1/object/sign/gift-photos/" + path, {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, headers),
        body: JSON.stringify({ expiresIn: EXPIRES })
      });
      if (!r.ok) continue;
      const data = await r.json();
      if (data && data.signedURL) urls[path] = SUPABASE_URL + "/storage/v1" + data.signedURL;
    } catch (e) { /* photo ignorée, la page s'affiche sans elle */ }
  }
  return res.status(200).json({ ok: true, urls });
};

module.exports._test = { pathFromUrl, collectPaths };
