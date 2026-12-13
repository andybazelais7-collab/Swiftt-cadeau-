// Tests confirm-payment (HMAC), attach-media (chemins), sign-media (extraction).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { mockRes } = require("./helpers");

process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
process.env.NOTIFY_SECRET = "test-secret";
const confirm = require("../api/confirm-payment.js");
const attach = require("../api/attach-media.js");
const sign = require("../api/sign-media.js");
const { pathsOk } = attach._test;
const { pathFromUrl, collectPaths } = sign._test;

const hmac = (msg) => crypto.createHmac("sha256", "test-secret").update(msg).digest("hex");

test("confirm-payment : token HMAC valide passe la commande en ready", async () => {
  const realFetch = global.fetch;
  let patched = null;
  global.fetch = async (url, opts) => {
    if (opts && opts.method === "PATCH") { patched = JSON.parse(opts.body); return { ok: true, json: async () => [] }; }
    return { ok: true, json: async () => [{ id: "g1", status: "pending", payer_phone: "+50934979011" }] };
  };
  try {
    const res = mockRes();
    await confirm({ method: "POST", headers: {}, body: { giftId: "g1", token: hmac("g1") } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);
    assert.deepEqual(patched, { status: "ready" });
  } finally { global.fetch = realFetch; }
});

test("confirm-payment : token invalide, autre commande, ou absent = refus", async () => {
  for (const body of [
    { giftId: "g1", token: "0".repeat(64) },
    { giftId: "g1", token: hmac("g2") }, // token d'une autre commande
    { giftId: "g1", token: "court" },
    { giftId: "g1" },
    {}
  ]) {
    const res = mockRes();
    await confirm({ method: "POST", headers: {}, body }, res);
    assert.ok([400, 401].includes(res.statusCode), JSON.stringify(body));
  }
  const res = mockRes();
  await confirm({ method: "GET", headers: {}, body: {} }, res);
  assert.equal(res.statusCode, 405);
});

test("attach-media pathsOk : dossier de la commande seulement, pas de ..", () => {
  assert.equal(pathsOk([{ type: "mots", photo: { path: "g1/photo-abc.jpg" } }], "g1"), true);
  assert.equal(pathsOk([{ type: "galerie", photos: [{ path: "g1/a.jpg" }, { path: "g1/b.jpg" }] }], "g1"), true);
  assert.equal(pathsOk([{ type: "vocal", audio: { path: "g1/audio-x.mp3" } }], "g1"), true);
  assert.equal(pathsOk([{ type: "mots", photo: { path: "g2/photo-abc.jpg" } }], "g1"), false);
  assert.equal(pathsOk([{ type: "mots", photo: { path: "g1/../g2/x.jpg" } }], "g1"), false);
  assert.equal(pathsOk([{ type: "hack" }], "g1"), false);
  assert.equal(pathsOk([{ type: "mots" }], "g1"), true);
});

test("attach-media handler : mauvais token refusé", async () => {
  const res = mockRes();
  await attach({
    method: "POST", headers: {},
    body: { giftId: "g1", attachToken: "0".repeat(64), blocks: [{ type: "mots" }] }
  }, res);
  assert.equal(res.statusCode, 401);
});

test("sign-media pathFromUrl : URLs publiques et signées, autres refusées", () => {
  assert.equal(
    pathFromUrl("https://x.supabase.co/storage/v1/object/public/gift-photos/g1/photo-a.jpg"),
    "g1/photo-a.jpg");
  assert.equal(
    pathFromUrl("https://x.supabase.co/storage/v1/object/sign/gift-photos/g1/photo-a.jpg?token=abc"),
    "g1/photo-a.jpg");
  assert.equal(pathFromUrl("https://egzanp.com/photo.jpg"), null);
  assert.equal(pathFromUrl(""), null);
  assert.equal(pathFromUrl(null), null);
});

test("sign-media collectPaths : path moderne, ancienne URL, dédoublonnage", () => {
  const paths = collectPaths([
    { type: "mots", photo: { path: "g1/a.jpg" } },
    { type: "galerie", photos: [
      { url: "https://x/storage/v1/object/public/gift-photos/g1/b.jpg" },
      { path: "g1/a.jpg" }
    ] },
    { type: "vocal", audio: { path: "g1/v.mp3" } },
    { type: "finale" },
    null
  ]);
  assert.deepEqual([...paths].sort(), ["g1/a.jpg", "g1/b.jpg", "g1/v.mp3"]);
  assert.equal(collectPaths(null).size, 0);
});
