// Tests logique admin (extraite de admin.html) : finances, retards,
// messages, filtres, clients, CSV, ventes.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadAdminLogic } = require("./helpers");

const L = loadAdminLogic();
const NOW = new Date("2026-12-13T15:00:00");
const rows = [
  { id: "1", ref: "SC-2026-0001", type: "interactif", status: "ready", price_gds: 500, payment_method: "moncash", payer_name: "Ana", payer_phone: "+50934979011", created_at: "2026-12-13T10:00:00", updated_at: "2026-12-13T11:00:00" },
  { id: "2", ref: "SC-2026-0002", type: "collective", status: "ready", price_gds: 1500, payment_method: "binance", payer_name: "Ana", payer_phone: "34979011", created_at: "2026-12-10T10:00:00", updated_at: "2026-12-10T11:00:00" },
  { id: "3", ref: "SC-2026-0003", type: "calendrier", status: "verified", price_gds: 1000, payment_method: "moncash", payer_name: "Bob", payer_email: "bob@egzanp.com", created_at: "2026-12-11T10:00:00", updated_at: "2026-12-11T10:00:00" },
  { id: "4", ref: "SC-2026-0004", type: "interactif", status: "pending", price_gds: 500, payment_method: "moncash", payer_name: "Cia", payer_phone: "+50911112222", created_at: "2026-12-13T14:00:00", updated_at: "2026-12-13T14:00:00" },
  { id: "5", ref: "SC-2026-0005", type: "interactif", status: "pending", price_gds: 500, payment_method: "moncash", payer_name: "Dan", payer_phone: "+50933334444", created_at: "2026-12-01T10:00:00", updated_at: "2026-12-01T10:00:00" }
];
const expenses = [
  { label: "Domèn", amount_gds: 300, category: "Domèn", spent_at: "2026-12-12" },
  { label: "Piblisite", amount_gds: 200, category: "Piblisite", spent_at: "2026-11-20" }
];

test("financeSummary tout : CA, reçu, attente, dépenses, bénéfice", () => {
  const s = L.financeSummary(rows, expenses, "all", NOW);
  assert.equal(s.revenue, 2000);        // ready seulement
  assert.equal(s.received, 3000);       // verified + ready
  assert.equal(s.waiting, 2000);        // pending + verified
  assert.equal(s.expenses, 500);
  assert.equal(s.profit, 1500);
  assert.equal(s.byForm.collective.gds, 1500);
  assert.equal(s.byForm.interactif.count, 1);
});

test("financeSummary mwa sa a : période respectée", () => {
  const s = L.financeSummary(rows, expenses, "month", NOW);
  assert.equal(s.revenue, 2000);
  assert.equal(s.expenses, 300); // dépense de novembre exclue
  assert.equal(s.profit, 1700);
});

test("lateOrders : verified >24h et pending >48h, récent exclu, tri ancien d'abord", () => {
  const late = L.lateOrders(rows, NOW).map((g) => g.id);
  assert.deepEqual(late, ["5", "3"]); // 1er déc pending, puis 11 déc verified
});

test("fillTemplate : variables remplacées, inconnues conservées", () => {
  assert.equal(
    L.fillTemplate("Kòmand {ref} : {pri} — {lyen} {lot}", { ref: "SC-1", pri: "500 GDS", lyen: "https://x/c/1" }),
    "Kòmand SC-1 : 500 GDS — https://x/c/1 {lot}");
  assert.ok(L.DEFAULT_MESSAGES.confirmation.includes("{ref}"));
  assert.ok(L.DEFAULT_MESSAGES.livraison.includes("{lyen}"));
});

test("financeCSV : BOM, revenus, dépenses négatives, totaux", () => {
  const csv = L.financeCSV(rows, expenses, "all", NOW);
  assert.ok(csv.startsWith("\ufeff"));
  assert.ok(csv.includes("Benefis net"));
  assert.ok(csv.includes("-300"));
  assert.ok(csv.includes("SC-2026-0002"));
});

test("filterOrders : recherche téléphone/ref, statut, paiement", () => {
  assert.equal(L.filterOrders(rows, { search: "34979011" }, NOW).length, 2);
  assert.equal(L.filterOrders(rows, { search: "sc-2026-0003" }, NOW).length, 1);
  assert.equal(L.filterOrders(rows, { status: "ready" }, NOW).length, 2);
  assert.equal(L.filterOrders(rows, { pay: "binance" }, NOW).length, 1);
  assert.equal(L.filterOrders(rows, { period: "today" }, NOW).length, 2);
});

test("buildClients : regroupement par téléphone, dépensé ready", () => {
  const clients = L.buildClients(rows);
  const ana = clients.find((c) => c.name === "Ana");
  assert.equal(ana.count, 2);
  assert.equal(ana.spent, 2000);
});

test("toCSV : BOM + échappement guillemets", () => {
  const csv = L.toCSV([{ id: "9", ref: "SC-9", title: 'Di "bonjou"; wi', price_gds: 500 }]);
  assert.ok(csv.startsWith("\ufeff"));
  assert.ok(csv.includes('"Di ""bonjou""; wi"'));
});

test("salesByDay / salesByMonth : ready seulement", () => {
  const days = L.salesByDay(rows, 14, NOW);
  assert.equal(days.length, 14);
  assert.equal(days.reduce((a, d) => a + d.total, 0), 2000);
  const months = L.salesByMonth(rows, 6, NOW);
  assert.equal(months.length, 6);
  assert.equal(months[5].total, 2000);
  assert.equal(months[5].label, "Des");
});
