// Helpers partagés des tests (aucune dépendance, node:test natif).
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");

// Fausse réponse Vercel : capture status + JSON.
function mockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; return this; },
    setHeader() {},
    send(x) { this.body = x; return this; }
  };
}

// Charge un fichier navigateur qui pose window.X, dans un contexte isolé.
function loadWindowScript(relPath) {
  const code = fs.readFileSync(path.join(ROOT, relPath), "utf8");
  const sandbox = {
    window: {}, console,
    document: { querySelectorAll: () => [], documentElement: {} },
    localStorage: { getItem: () => null, setItem: () => {} }
  };
  sandbox.window.localStorage = sandbox.localStorage;
  vm.runInNewContext(code, sandbox, { filename: relPath });
  return sandbox.window;
}

// Extrait et évalue le bloc <script id="admin-logic"> de admin.html.
function loadAdminLogic() {
  const html = fs.readFileSync(path.join(ROOT, "admin.html"), "utf8");
  const m = html.match(/<script id="admin-logic">([\s\S]*?)<\/script>/);
  if (!m) throw new Error("bloc admin-logic introuvable dans admin.html");
  const sandbox = { window: {}, console };
  vm.runInNewContext(m[1], sandbox, { filename: "admin-logic" });
  return sandbox.window.AdminLogic;
}

module.exports = { ROOT, mockRes, loadWindowScript, loadAdminLogic };
