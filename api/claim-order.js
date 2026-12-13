// Swiftt Cadeaux — réclamation d'une commande invité (Phase 4 portail).
// Un client connecté rattache une commande créée sans compte en prouvant
// qu'il connaît la référence (SC-2026-0001) ET le téléphone laissé à la
// commande. On pose alors payer_email = e-mail du compte (vérifié par
// Supabase Auth, jamais pris du body) : la commande devient visible dans
// compte.html via la RLS phase4-portal.sql.
// Erreurs génériques : on ne révèle jamais si la référence existe, ni si
// elle appartient déjà à quelqu'un d'autre.
// Variables Vercel : SUPABASE_SERVICE_ROLE_KEY.
const SUPABASE_URL = "https://svtnbtrefvdtypesmltr.supabase.co";
/* Clé PUBLIQUE (publishable) : déjà dans config.js côté site, elle sert
   ici uniquement d'apikey pour vérifier le jeton utilisateur. */
const SUPABASE_ANON_KEY = "sb_publishable_vlA_FjFTUAS6Hbusu38YpA_tAzjM5aR";

const GENERIC = "Nou pa jwenn kòmand sa a ak enfòmasyon sa yo. Verifye referans ak nimewo telefòn nan.";

/* Rate limit basique par IP + compte, en mémoire de la fonction.
   Limite serverless : frein anti-abus, pas une garantie. */
const hits = new Map();
function rateLimited(key) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < 10 * 60 * 1000);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > 5;
}

function normalizeRef(v) {
  const ref = String(v || "").trim().toUpperCase().replace(/\s+/g, "");
  return /^SC-\d{4}-\d{4,}$/.test(ref) ? ref : null;
}
function digits(v) {
  return String(v || "").replace(/\D/g, "");
}
/* Le client peut saisir +509 34 97 9011, 50934979011 ou 34979011 :
   on compare les 8 derniers chiffres (numéro haïtien), les deux côtés
   doivent en avoir au moins 8. */
function phoneMatches(provided, stored) {
  const a = digits(provided);
  const b = digits(stored);
  if (a.length < 8 || b.length < 8) return false;
  return a.slice(-8) === b.slice(-8);
}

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

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return res.status(500).json({ error: "env manquantes" });

  const auth = String(req.headers.authorization || "");
  const token = auth.indexOf("Bearer ") === 0 ? auth.slice(7).trim() : "";
  if (!token) return res.status(401).json({ error: "Konekte anvan w rale yon kòmand." });
  const email = await verifyUser(token);
  if (!email) return res.status(401).json({ error: "Sesyon w ekspire. Rekonekte epi reeseye." });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip + "|" + email)) {
    return res.status(429).json({ error: "Twòp esè. Tann kèk minit epi reeseye." });
  }

  const body = req.body || {};
  const ref = normalizeRef(body.ref);
  if (!ref || digits(body.phone).length < 8) {
    return res.status(400).json({ error: GENERIC });
  }

  const headers = {
    apikey: serviceKey,
    Authorization: "Bearer " + serviceKey,
    "Content-Type": "application/json"
  };

  let gift;
  try {
    const r = await fetch(
      SUPABASE_URL + "/rest/v1/gifts?ref=eq." + encodeURIComponent(ref) +
        "&select=id,ref,payer_phone,payer_email",
      { headers }
    );
    if (!r.ok) return res.status(502).json({ error: "supabase " + r.status });
    const rows = await r.json();
    gift = rows && rows[0];
  } catch (e) {
    return res.status(502).json({ error: "supabase injoignable" });
  }

  /* Même réponse générique : référence inconnue, téléphone qui ne
     correspond pas, ou commande déjà rattachée à un autre compte. */
  if (!gift || !phoneMatches(body.phone, gift.payer_phone)) {
    return res.status(404).json({ error: GENERIC });
  }
  const current = String(gift.payer_email || "").toLowerCase();
  if (current === email) {
    return res.status(200).json({ ok: true, already: true, ref: gift.ref });
  }
  if (current) {
    return res.status(404).json({ error: GENERIC });
  }

  try {
    const r = await fetch(
      SUPABASE_URL + "/rest/v1/gifts?id=eq." + encodeURIComponent(gift.id),
      {
        method: "PATCH",
        headers: Object.assign({}, headers, { Prefer: "return=minimal" }),
        body: JSON.stringify({ payer_email: email })
      }
    );
    if (!r.ok) return res.status(502).json({ error: "supabase " + r.status });
  } catch (e) {
    return res.status(502).json({ error: "supabase injoignable" });
  }

  /* Journal (best effort : ne bloque jamais la réclamation). */
  try {
    await fetch(SUPABASE_URL + "/rest/v1/audit_log", {
      method: "POST",
      headers: Object.assign({}, headers, { Prefer: "return=minimal" }),
      body: JSON.stringify({ gift_id: gift.id, action: "claim:portal", actor: email })
    });
  } catch (e) { /* audit_log absent avant phase 2 : on continue */ }

  return res.status(200).json({ ok: true, ref: gift.ref });
};

module.exports._test = { normalizeRef, phoneMatches, digits, rateLimited, GENERIC };
