/* Swiftt Cadeaux — configuration partagée
   Clé PUBLIQUE uniquement : elle est faite pour être dans le code
   du site (comme pour Konnen Mwen). Ne jamais y mettre la clé
   secrète service_role. */
window.SWIFTT_CONFIG = {
  SUPABASE_URL: "https://svtnbtrefvdtypesmltr.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_vlA_FjFTUAS6Hbusu38YpA_tAzjM5aR",
  WA_NUMBER: "18735972113",
  WA_BASE: "https://wa.me/18735972113",
  /* Prix : gourdes + équivalent dollars pour la diaspora. */
  PRICES: {
    interactif: { gds: 500, usd: "≈ 4 $ US", label: "Le cadeau interactif surprise" },
    calendrier: { gds: 1000, usd: "≈ 8 $ US", label: "Le calendrier surprise" },
    collective: { gds: 1000, usd: "≈ 8 $ US", label: "La carte collective" }
  },
  PAYMENTS: {
    moncash: { label: "MonCash", number: "+509 34 97 9011", name: "Faub*** Fabio***" },
    /* TODO Boss : ton numéro NatCash (et le nom du compte). */
    natcash: { label: "NatCash", number: "", name: "" },
    binance: { label: "Binance Pay", payId: "1253095098", email: "4ndysuperman@gmail.com" }
  }
};
