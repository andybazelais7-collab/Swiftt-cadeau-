// Swiftt Cadeaux — envoi de notification push à l'admin quand une commande arrive.
// Appelé par le Database Webhook Supabase (INSERT sur public.gifts).
// Variables d'environnement Vercel requises :
//   VAPID_PRIVATE_KEY, NOTIFY_SECRET, SUPABASE_SERVICE_ROLE_KEY
const webpush = require("web-push");
const crypto = require("crypto");

const VAPID_PUBLIC_KEY = "BHyx24TaJdYTe96Cujj8Ip_aoe9m_35YHJAhcuWzCHzjR3lNJ_LI_D612aVEpxyXsmHMADpizmH0ljrQfUfeLlg";
const SUPABASE_URL = "https://svtnbtrefvdtypesmltr.supabase.co";
const TYPE_LABEL = { interactif: "Kado entèaktif", calendrier: "Kalandriye sipriz", collective: "Kat kolektif" };

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  if (!process.env.NOTIFY_SECRET || req.headers["x-notify-secret"] !== process.env.NOTIFY_SECRET) {
    return res.status(401).json({ error: "unauthorized" });
  }
  const record = (req.body && (req.body.record || req.body)) || {};
  const label = TYPE_LABEL[record.type] || "Kado";
  const price = record.price_gds ? record.price_gds + " GDS" : "";
  // Token signé par commande : permet de valider le paiement d'un tap
  // (« Peye ✓ ») sans ouvrir l'admin. Aucune donnée personnelle client ici.
  const giftId = record.id || null;
  const token = giftId
    ? crypto.createHmac("sha256", process.env.NOTIFY_SECRET).update(String(giftId)).digest("hex")
    : null;
  const payload = JSON.stringify({
    title: "Nouvo kòmand Swiftt Cadeaux",
    body: label + (price ? " — " + price : "") + ". Verifye peman an, epi tape « Peye ✓ » si l peye !",
    url: "/admin.html",
    actions: [
      { action: "paid", title: "Peye ✓" },
      { action: "later", title: "Poko" }
    ],
    data: { giftId: giftId, token: token, url: "/admin.html" }
  });

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey || !process.env.VAPID_PRIVATE_KEY) {
    return res.status(500).json({ error: "env manquantes" });
  }
  webpush.setVapidDetails("mailto:Andybazelais380@gmail.com", VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

  const r = await fetch(SUPABASE_URL + "/rest/v1/push_subscriptions?select=id,endpoint,subscription", {
    headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }
  });
  if (!r.ok) return res.status(502).json({ error: "supabase " + r.status });
  const subs = await r.json();

  let sent = 0, removed = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(s.subscription, payload);
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        await fetch(SUPABASE_URL + "/rest/v1/push_subscriptions?id=eq." + s.id, {
          method: "DELETE",
          headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }
        });
        removed++;
      }
    }
  }
  return res.status(200).json({ ok: true, sent, removed, total: subs.length });
};

// Push notifications actives : webhook Supabase -> /api/notify
// Variables de notification à jour
