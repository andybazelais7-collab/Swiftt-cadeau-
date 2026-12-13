// Tests api/create-order.js : validation, prix serveur imposé, rate limit.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { mockRes } = require("./helpers");

process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
process.env.NOTIFY_SECRET = "test-secret";
const handler = require("../api/create-order.js");
const { validate, PRICES, rateLimited, parseSettings } = handler._test;

const validBody = () => ({
  type: "collective",
  theme: "anniversaire",
  title: "Bon anniversaire",
  message: "tes",
  blocks: [{ type: "mots", text: "tes" }],
  payer_name: "TEST",
  payer_phone: "+50934979011",
  payment_method: "moncash"
});

test("validate accepte une commande correcte", () => {
  assert.equal(validate(validBody()), null);
});

test("validate refuse type, thème, titre, blocs, contact, paiement invalides", () => {
  const cases = [
    [{ type: "gratuit" }, /Fòmil/],
    [{ theme: "" }, /Tèm/],
    [{ title: "  " }, /Tit/],
    [{ blocks: [] }, /Kontni/],
    [{ blocks: [{ type: "hack" }] }, /seksyon/],
    [{ blocks: Array(31).fill({ type: "mots" }) }, /Kontni/],
    [{ payer_phone: "123", payer_email: "" }, /WhatsApp ou Gmail/],
    [{ payer_phone: "", payer_email: "pa-yon-imel" }, /WhatsApp ou Gmail/],
    [{ payment_method: "cash" }, /peman/],
    [{ files: Array(21).fill({ kind: "photo" }) }, /fichye/]
  ];
  for (const [patch, re] of cases) {
    assert.match(validate(Object.assign(validBody(), patch)), re, JSON.stringify(patch));
  }
  assert.match(validate(null), /pa valab/);
});

test("validate accepte un contact e-mail", () => {
  const b = validBody();
  b.payer_phone = "";
  b.payer_email = "kliyan@egzanp.com";
  assert.equal(validate(b), null);
});

test("PRICES par défaut = 500 / 1000 / 1500 GDS", () => {
  assert.deepEqual(PRICES, { interactif: 500, calendrier: 1000, collective: 1500 });
});

test("parseSettings : repli défaut, prix admin, désactivation, prix invalide", () => {
  assert.equal(parseSettings(null).collective.gds, 1500);
  const s = parseSettings({
    interactif: { gds: 600, enabled: true },
    calendrier: { gds: 1000, enabled: false },
    collective: { gds: -5, enabled: true }
  });
  assert.equal(s.interactif.gds, 600);
  assert.equal(s.calendrier.enabled, false);
  assert.equal(s.collective.gds, 1500); // prix invalide -> repli
});

test("handler : prix client falsifié ignoré, prix serveur imposé", async () => {
  const realFetch = global.fetch;
  let inserted = null;
  global.fetch = async (url, opts) => {
    if (String(url).includes("/settings")) {
      return { ok: true, json: async () => [{ value: { collective: { gds: 1500, enabled: true } } }] };
    }
    inserted = JSON.parse(opts.body);
    return { ok: true, json: async () => [{ id: "gift-1", ref: "SC-2026-0001" }] };
  };
  try {
    const res = mockRes();
    const body = validBody();
    body.price_gds = 1; // tentative de falsification
    await handler({ method: "POST", headers: { "x-forwarded-for": "1.2.3.4" }, body }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.price_gds, 1500);
    assert.equal(inserted.price_gds, 1500);
    assert.equal(inserted.status, "pending");
    assert.ok(res.body.attachToken);
  } finally { global.fetch = realFetch; }
});

test("handler : formule désactivée refusée, méthode non-POST refusée", async () => {
  const realFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    json: async () => [{ value: { collective: { gds: 1500, enabled: false } } }]
  });
  try {
    const res = mockRes();
    await handler({ method: "POST", headers: { "x-forwarded-for": "5.6.7.8" }, body: validBody() }, res);
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /pa disponib/);
  } finally { global.fetch = realFetch; }
  const res2 = mockRes();
  await handler({ method: "GET", headers: {}, body: {} }, res2);
  assert.equal(res2.statusCode, 405);
});

test("rateLimited : 5 ok, 6e bloquée (par IP)", () => {
  const ip = "9.9.9." + Math.floor(Math.random() * 200);
  for (let i = 0; i < 5; i++) assert.equal(rateLimited(ip), false);
  assert.equal(rateLimited(ip), true);
});
