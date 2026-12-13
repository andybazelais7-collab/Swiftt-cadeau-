// Swiftt Cadeaux — validation du paiement d'un tap (« Peye ✓ » dans la
// notification push admin). Le token est un HMAC-SHA256 de l'id de la
// commande avec NOTIFY_SECRET : seul le téléphone qui a reçu la
// notification peut valider. Variables d'environnement Vercel requises :
//   NOTIFY_SECRET, SUPABASE_SERVICE_ROLE_KEY
const crypto = require("crypto");

const SUPABASE_URL = "https://svtnbtrefvdtypesmltr.supabase.co";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const secret = process.env.NOTIFY_SECRET;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !serviceKey) return res.status(500).json({ error: "env manquantes" });

  const giftId = req.body && req.body.giftId;
  const token = req.body && req.body.token;
  if (!giftId || !token || typeof token !== "string") {
    return res.status(400).json({ error: "giftId/token manquants" });
  }
  const expected = crypto.createHmac("sha256", secret).update(String(giftId)).digest("hex");
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "unauthorized" });
  }

  const headers = { apikey: serviceKey, Authorization: "Bearer " + serviceKey };
  const select = "id,status,payer_name,payer_phone,payer_email";
  let gift;
  try {
    const r = await fetch(
      SUPABASE_URL + "/rest/v1/gifts?id=eq." + encodeURIComponent(giftId) + "&select=" + select,
      { headers }
    );
    if (!r.ok) return res.status(502).json({ error: "supabase " + r.status });
    const rows = await r.json();
    gift = rows && rows[0];
  } catch (e) {
    return res.status(502).json({ error: "supabase injoignable" });
  }
  if (!gift) return res.status(404).json({ error: "commande introuvable" });

  const out = {
    ok: true,
    giftUrl: "https://andyswiftt.online/c/" + gift.id,
    payerPhone: gift.payer_phone || null,
    payerEmail: gift.payer_email || null,
    payerName: gift.payer_name || null
  };
  if (gift.status === "ready") return res.status(200).json(Object.assign({ already: true }, out));

  try {
    const r = await fetch(SUPABASE_URL + "/rest/v1/gifts?id=eq." + encodeURIComponent(giftId), {
      method: "PATCH",
      headers: Object.assign({ "Content-Type": "application/json", Prefer: "return=minimal" }, headers),
      body: JSON.stringify({ status: "ready" })
    });
    if (!r.ok) return res.status(502).json({ error: "supabase " + r.status });
  } catch (e) {
    return res.status(502).json({ error: "supabase injoignable" });
  }
  return res.status(200).json(out);
};
