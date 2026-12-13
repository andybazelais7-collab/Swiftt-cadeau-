// Tests api/claim-order.js : référence, téléphone, erreurs génériques.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { mockRes } = require("./helpers");

process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
const handler = require("../api/claim-order.js");
const { normalizeRef, phoneMatches, digits, GENERIC } = handler._test;

test("normalizeRef : formats acceptés et refusés", () => {
  assert.equal(normalizeRef("SC-2026-0004"), "SC-2026-0004");
  assert.equal(normalizeRef(" sc-2026-0004 "), "SC-2026-0004");
  assert.equal(normalizeRef("SC-2026-12345"), "SC-2026-12345");
  assert.equal(normalizeRef("SC-26-4"), null);
  assert.equal(normalizeRef("bonjou"), null);
  assert.equal(normalizeRef(""), null);
  assert.equal(normalizeRef(null), null);
});

test("phoneMatches : +509, local, espaces, mauvais numéro, trop court", () => {
  assert.equal(phoneMatches("+50934979011", "+509 34 97 9011"), true);
  assert.equal(phoneMatches("34979011", "+50934979011"), true);
  assert.equal(phoneMatches("509 34 97 9011", "34979011"), true);
  assert.equal(phoneMatches("+50934979012", "+50934979011"), false);
  assert.equal(phoneMatches("12345", "+50934979011"), false);
  assert.equal(phoneMatches("+50934979011", null), false);
  assert.equal(digits("+509 34-97"), "5093497");
});

test("handler sans jeton : 401, aucune info révélée", async () => {
  const res = mockRes();
  await handler({ method: "POST", headers: {}, body: { ref: "SC-2026-0004", phone: "+50934979011" } }, res);
  assert.equal(res.statusCode, 401);
});

test("handler : référence inconnue et mauvais téléphone = même erreur générique", async () => {
  const realFetch = global.fetch;
  let giftRow = null;
  global.fetch = async (url) => {
    if (String(url).includes("/auth/v1/user")) {
      return { ok: true, json: async () => ({ email: "Kliyan@Egzanp.com" }) };
    }
    return { ok: true, json: async () => (giftRow ? [giftRow] : []) };
  };
  const req = () => ({
    method: "POST",
    headers: { authorization: "Bearer jeton", "x-forwarded-for": "2.2.2." + Math.floor(Math.random() * 200) },
    body: { ref: "SC-2026-0004", phone: "+50934979011" }
  });
  try {
    const r1 = mockRes();
    await handler(req(), r1); // référence inconnue
    giftRow = { id: "g1", ref: "SC-2026-0004", payer_phone: "+50911112222", payer_email: null };
    const r2 = mockRes();
    await handler(req(), r2); // mauvais téléphone
    giftRow = { id: "g1", ref: "SC-2026-0004", payer_phone: "+50934979011", payer_email: "lot@egzanp.com" };
    const r3 = mockRes();
    await handler(req(), r3); // déjà à un autre compte
    for (const r of [r1, r2, r3]) {
      assert.equal(r.statusCode, 404);
      assert.equal(r.body.error, GENERIC);
    }
  } finally { global.fetch = realFetch; }
});

test("handler : réclamation correcte pose payer_email du compte", async () => {
  const realFetch = global.fetch;
  let patched = null;
  global.fetch = async (url, opts) => {
    if (String(url).includes("/auth/v1/user")) {
      return { ok: true, json: async () => ({ email: "Kliyan@Egzanp.com" }) };
    }
    if (opts && opts.method === "PATCH") { patched = JSON.parse(opts.body); return { ok: true, json: async () => [] }; }
    if (String(url).includes("audit_log")) return { ok: true, json: async () => [] };
    return { ok: true, json: async () => [{ id: "g1", ref: "SC-2026-0004", payer_phone: "34979011", payer_email: null }] };
  };
  try {
    const res = mockRes();
    await handler({
      method: "POST",
      headers: { authorization: "Bearer jeton", "x-forwarded-for": "3.3.3.3" },
      body: { ref: "sc-2026-0004", phone: "+509 34 97 9011" }
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.deepEqual(patched, { payer_email: "kliyan@egzanp.com" });
  } finally { global.fetch = realFetch; }
});
