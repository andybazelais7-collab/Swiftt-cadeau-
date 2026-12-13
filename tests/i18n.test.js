// Tests i18n.js : parité des clés ht / fr / en, valeurs non vides.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadWindowScript } = require("./helpers");

const i18n = loadWindowScript("i18n.js").SWIFTT_I18N;

test("i18n : les 3 langues existent", () => {
  assert.ok(i18n && i18n.ht && i18n.fr && i18n.en);
});

test("i18n : parité exacte des clés ht/fr/en", () => {
  const ht = Object.keys(i18n.ht).sort();
  const fr = Object.keys(i18n.fr).sort();
  const en = Object.keys(i18n.en).sort();
  assert.deepEqual(fr, ht, "clés fr != ht");
  assert.deepEqual(en, ht, "clés en != ht");
  assert.ok(ht.length > 50, "nombre de clés suspect : " + ht.length);
});

test("i18n : aucune traduction vide", () => {
  for (const lang of ["ht", "fr", "en"]) {
    for (const [k, v] of Object.entries(i18n[lang])) {
      assert.equal(typeof v, "string", lang + " " + k);
      assert.ok(v.trim().length > 0, lang + " " + k + " vide");
    }
  }
});
