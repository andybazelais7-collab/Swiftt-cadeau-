// Swiftt Cadeaux — création de commande côté serveur (Phase 2 sécurité).
// Le prix est imposé ici, jamais pris du client : lu dans la table
// settings (clé 'prices', modifiable par l'admin, phase3-settings.sql)
// avec repli 500/1000/1500 GDS si la table n'existe pas encore.
// Une formule désactivée dans settings est refusée.
// Insertion avec la clé service_role : l'INSERT public anon est ensuite
// supprimé par phase2-security.sql. Le webhook INSERT gifts se déclenche
// toujours (push + bouton « Peye ✓ » inchangés).
// Retourne aussi des URLs d'upload signées pour les photos/audio :
// chemins aléatoires non prévisibles, bucket privé après le SQL.
// Variables Vercel : SUPABASE_SERVICE_ROLE_KEY, NOTIFY_SECRET (token attach).
const crypto = require("crypto");

const SUPABASE_URL = "https://svtnbtrefvdtypesmltr.supabase.co";
/* Clé PUBLIQUE (publishable, déjà dans config.js) : apikey pour vérifier
   le jeton d'un client connecté (Phase 4 portail). */
const SUPABASE_ANON_KEY = "sb_publishable_vlA_FjFTUAS6Hbusu38YpA_tAzjM5aR";
const PRICES = { interactif: 500, calendrier: 1000, collective: 1500 };
const BLOCK_TYPES = ["mots", "galerie", "moments", "raisons", "compteur", "vocal", "question", "musique", "finale"];
const MAX_FILES = 20;

/* Rate limit basique par IP, en mémoire de la fonction.
   Limite serverless : chaque instance a sa propre mémoire et elle se
   réinitialise à froid — c'est un frein anti-spam, pas une garantie. */
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 5;
}

/* Valide la valeur settings 'prices' ; repli défaut par formule. */
function parseSettings(value) {
  const out = {};
  for (const k of Object.keys(PRICES)) {
    const v = value && typeof value === "object" ? value[k] : null;
    const gds = v && Number.isInteger(v.gds) && v.gds >= 1 && v.gds <= 1000000 ? v.gds : PRICES[k];
    out[k] = { gds, enabled: !v || v.enabled !== false };
  }
  return out;
}
async function loadPrices(serviceKey) {
  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/settings?key=eq.prices&select=value", {
      headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }
    });
    if (!r.ok) return parseSettings(null);
    const rows = await r.json();
    return parseSettings(rows && rows[0] ? rows[0].value : null);
  } catch (e) { return parseSettings(null); }
}

/* Phase 4 : si un client connecté envoie son jeton, on vérifie son
   identité auprès de Supabase Auth et on force payer_email = e-mail du
   compte (anti-usurpation : impossible de rattacher une commande au
   compte de quelqu'un d'autre). Sans jeton : commande invité inchangée. */
async function verifyUser(token) {
  try {
    const r = await fetch(SUPABASE_URL + "/auth/v1/user", {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token }
    });
    if (!r.ok) return null;
    const user = await r.json();
    if (!user || !user.email) return null;
    return String(user.email).toLowerCase();
  } catch (e) {
    return null;
  }
}

function str(v, max) {
  return typeof v === "string" ? v.slice(0, max) : "";
}
function validContact(v) {
  if (!v || v.length > 120) return false;
  if (v.indexOf("@") !== -1) return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
  return v.replace(/\D/g, "").length >= 8;
}

function validate(body) {
  if (!body || typeof body !== "object") return "Kòmand la pa valab.";
  if (!PRICES[body.type]) return "Fòmil la pa valab.";
  if (!str(body.theme, 40)) return "Tèm la manke.";
  if (!str(body.title, 120).trim()) return "Tit la manke.";
  if (!Array.isArray(body.blocks) || body.blocks.length === 0 || body.blocks.length > 30) {
    return "Kontni kado a pa valab.";
  }
  for (const b of body.blocks) {
    if (!b || BLOCK_TYPES.indexOf(b.type) === -1) return "Yon seksyon kado a pa valab.";
  }
  if (JSON.stringify(body.blocks).length > 200000) return "Kontni kado a twò gwo.";
  if (body.style && JSON.stringify(body.style).length > 2000) return "Style la pa valab.";
  if (body.opening && JSON.stringify(body.opening).length > 2000) return "Ouvèti a pa valab.";
  const contact = str(body.payer_phone || body.payer_email, 120).trim();
  if (!validContact(contact)) return "Kite WhatsApp ou Gmail ou pou Andy ka kontakte w.";
  if (["moncash", "binance"].indexOf(body.payment_method) === -1) return "Mwayen peman an pa valab.";
  if (body.files != null && (!Array.isArray(body.files) || body.files.length > MAX_FILES)) {
    return "Twòp fichye.";
  }
  return null;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const secret = process.env.NOTIFY_SECRET;
  if (!serviceKey || !secret) return res.status(500).json({ error: "env manquantes" });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) {
    return res.status(429).json({ error: "Twòp kòmand an menm tan. Tann kèk minit epi reeseye." });
  }

  const body = req.body || {};
  const err = validate(body);
  if (err) return res.status(400).json({ error: err });

  const prices = await loadPrices(serviceKey);
  if (!prices[body.type].enabled) {
    return res.status(400).json({ error: "Fòmil sa a pa disponib pou kounye a. Chwazi yon lòt fòmil." });
  }

  const contact = str(body.payer_phone || body.payer_email, 120).trim();
  const isEmail = contact.indexOf("@") !== -1;

  const auth = String(req.headers.authorization || "");
  const token = auth.indexOf("Bearer ") === 0 ? auth.slice(7).trim() : "";
  let accountEmail = null;
  if (token) {
    accountEmail = await verifyUser(token);
    if (!accountEmail) {
      return res.status(401).json({ error: "Sesyon w ekspire. Rekonekte sou kont ou, oswa kòmande kòm envite." });
    }
  }

  const payload = {
    type: body.type,
    theme: str(body.theme, 40),
    title: str(body.title, 120).trim(),
    message: str(body.message, 2000),
    hint: str(body.hint, 200),
    style: body.style && typeof body.style === "object" ? body.style : {},
    blocks: body.blocks,
    opening: body.opening && typeof body.opening === "object" ? body.opening : {},
    status: "pending",
    payment_method: body.payment_method,
    payer_name: str(body.payer_name, 80).trim(),
    payer_phone: isEmail ? null : contact,
    /* Connecté : e-mail du compte forcé. Invité : contact laissé, comme avant. */
    payer_email: accountEmail || (isEmail ? contact : null),
    price_gds: prices[body.type].gds // prix serveur (settings), jamais celui du client
  };

  const headers = {
    apikey: serviceKey,
    Authorization: "Bearer " + serviceKey,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };

  let gift;
  try {
    // ref est générée par trigger (phase2-security.sql). Avant le SQL,
    // la colonne n'existe pas : on retombe sur id seul, zéro casse.
    let r = await fetch(SUPABASE_URL + "/rest/v1/gifts?select=id,ref", {
      method: "POST", headers, body: JSON.stringify(payload)
    });
    if (!r.ok) {
      r = await fetch(SUPABASE_URL + "/rest/v1/gifts?select=id", {
        method: "POST", headers, body: JSON.stringify(payload)
      });
    }
    if (!r.ok) return res.status(502).json({ error: "supabase " + r.status });
    const rows = await r.json();
    gift = rows && rows[0];
  } catch (e) {
    return res.status(502).json({ error: "supabase injoignable" });
  }
  if (!gift || !gift.id) return res.status(502).json({ error: "commande non créée" });

  // URLs d'upload signées, chemins aléatoires : <giftId>/<random>.<ext>
  const uploads = [];
  const files = Array.isArray(body.files) ? body.files : [];
  for (const f of files) {
    const kind = ["photo", "galerie", "audio"].indexOf(f && f.kind) !== -1 ? f.kind : "photo";
    const ext = kind === "audio" ? "mp3" : "jpg";
    const path = gift.id + "/" + kind + "-" + crypto.randomBytes(12).toString("hex") + "." + ext;
    try {
      const r = await fetch(
        SUPABASE_URL + "/storage/v1/object/upload/sign/gift-photos/" + path,
        { method: "POST", headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" }, body: "{}" }
      );
      if (!r.ok) throw new Error("sign " + r.status);
      const data = await r.json();
      // data.url = /object/upload/sign/gift-photos/<path>?token=...
      const token = new URLSearchParams(String(data.url || "").split("?")[1] || "").get("token");
      uploads.push({ path, token });
    } catch (e) {
      uploads.push({ path: null, token: null, error: true });
    }
  }

  const attachToken = crypto.createHmac("sha256", secret).update("attach:" + gift.id).digest("hex");
  return res.status(200).json({
    ok: true,
    id: gift.id,
    ref: gift.ref || null,
    price_gds: payload.price_gds,
    uploads,
    attachToken
  });
};

module.exports._test = { validate, PRICES, rateLimited, parseSettings };
