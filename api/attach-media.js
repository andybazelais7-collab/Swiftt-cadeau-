// Swiftt Cadeaux — rattache les médias uploadés à la commande (Phase 2).
// Après l'upload signé, le wizard renvoie les blocs avec les chemins
// Storage. Token HMAC (NOTIFY_SECRET, "attach:<giftId>") émis par
// create-order : seul le créateur de la commande peut attacher.
// Les chemins doivent appartenir au dossier de CETTE commande.
const crypto = require("crypto");

const SUPABASE_URL = "https://svtnbtrefvdtypesmltr.supabase.co";
const BLOCK_TYPES = ["mots", "galerie", "moments", "raisons", "compteur", "vocal", "question", "musique", "finale"];

function pathsOk(blocks, giftId) {
  const prefix = giftId + "/";
  const check = (p) => p == null || (typeof p === "string" && p.indexOf(prefix) === 0 && p.indexOf("..") === -1);
  for (const b of blocks) {
    if (!b || BLOCK_TYPES.indexOf(b.type) === -1) return false;
    if (b.photo && !check(b.photo.path)) return false;
    if (b.audio && !check(b.audio.path)) return false;
    if (Array.isArray(b.photos)) for (const p of b.photos) if (!check(p && p.path)) return false;
  }
  return true;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret = process.env.NOTIFY_SECRET;
  if (!serviceKey || !secret) return res.status(500).json({ error: "env manquantes" });

  const giftId = req.body && req.body.giftId;
  const token = req.body && req.body.attachToken;
  const blocks = req.body && req.body.blocks;
  if (!giftId || typeof token !== "string" || !Array.isArray(blocks) || blocks.length > 30) {
    return res.status(400).json({ error: "paramètres manquants" });
  }
  if (JSON.stringify(blocks).length > 200000) return res.status(400).json({ error: "blocs trop gros" });

  const expected = crypto.createHmac("sha256", secret).update("attach:" + giftId).digest("hex");
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "unauthorized" });
  }
  if (!pathsOk(blocks, String(giftId))) return res.status(400).json({ error: "chemins invalides" });

  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/gifts?id=eq." + encodeURIComponent(giftId), {
      method: "PATCH",
      headers: {
        apikey: serviceKey,
        Authorization: "Bearer " + serviceKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({ blocks, updated_at: new Date().toISOString() })
    });
    if (!r.ok) return res.status(502).json({ error: "supabase " + r.status });
  } catch (e) {
    return res.status(502).json({ error: "supabase injoignable" });
  }
  return res.status(200).json({ ok: true });
};

module.exports._test = { pathsOk };
