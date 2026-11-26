/* Swiftt Cadeaux — patch.js
   Ajoute juste avant </body> dans index.html :
   <script src="patch.js" defer></script>            */
(function () {
  // ===== RÉGLAGES : modifie ici =====
  var CFG = {
    delai: "24 h",                           // délai de livraison annoncé
    noelFin: "2026-12-23T18:00:00-05:00",    // fin des commandes Noël / Nouvel An
    noelTexte: "23 décembre à 18 h",
    wa: "18735972113",
    cacherAvis: true,                        // masque les avis « exemples » jusqu’aux vrais retours
    usd: { "500": "≈ 4 $ US", "1000": "≈ 8 $ US" }   // ajuste selon le taux du jour
  };

  function norm(s) {
    return s.replace(/[\u00a0\u202f]/g, " ").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
  }
  function textNodes(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), out = [], n;
    while ((n = w.nextNode())) {
      if (!/^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/.test(n.parentNode.nodeName)) out.push(n);
    }
    return out;
  }
  function setText(n, raw, t) {
    n.nodeValue = (/^\s/.test(raw) ? " " : "") + t + (/\s$/.test(raw) ? " " : "");
  }
  function rep(root, pairs) {
    textNodes(root).forEach(function (n) {
      var raw = n.nodeValue, t = norm(raw), o = t;
      pairs.forEach(function (r) { t = t.split(r[0]).join(r[1]); });
      if (t !== o) setText(n, raw, t);
    });
  }
  function run(fn) { try { fn(); } catch (e) { console.warn("patch.js :", e); } }

  // 1) Textes qui se contredisaient (aperçu avant paiement, délai)
  function textes() {
    var D = CFG.delai;
    rep(document.body, [
      ["Prêt en quelques minutes", "Livré en " + D],
      ["Tu vois le résultat avant de payer, et tu peux le modifier après.", "Tu vois l’aperçu avant de payer, et tu peux modifier ton cadeau après."],
      ["Tu composes ton cadeau et tu le prévisualises exactement comme la personne le découvrira.", "Tu composes ton cadeau et tu vois l’aperçu de sa première page avant de payer."],
      ["Tu ne paies que lorsque le résultat te plaît.", "Une fois le paiement confirmé, Andy prépare le cadeau final et te l’envoie en " + D + " : tu le valides avec lui avant de l’offrir."],
      ["Quelques minutes suffisent :", "Quelques minutes pour composer ta création :"],
      ["Tu valides l'aperçu, tu paies, et ton lien est prêt à offrir.", "Tu valides l’aperçu, tu paies, et Andy te livre ton lien en " + D + " maximum."],
      ["Tu vois le résultat final avant de régler quoi que ce soit.", "Tu vois l’aperçu de ta création avant de régler quoi que ce soit."],
      ["avant de payer, tu vois le résultat", "avant de payer, tu vois l’aperçu"]
    ]);
  }

  // 2) Toussaint (expiré) → Noël / Nouvel An, avec compte à rebours
  function noel() {
    var sec = null;
    textNodes(document.body).some(function (n) {
      if (/Toussaint/.test(n.nodeValue)) {
        sec = n.parentNode.closest("section") || n.parentNode.parentNode;
        return true;
      }
    });
    if (!sec) return;
    if (Date.now() > new Date(CFG.noelFin).getTime()) { sec.style.display = "none"; return; }

    var P = [
      ["Édition limitée · Bientôt disponible", "Édition limitée · Commandes ouvertes"],
      ["Toussaint : honorez la mémoire de ceux que vous aimez", "Noël et Nouvel An : offrez une surprise qui reste"],
      ["Ouverture des commandes : 29 octobre", "Commandes jusqu’au " + CFG.noelTexte],
      ["les commandes ferment le 31 octobre à 18h.", "les commandes ferment le " + CFG.noelTexte + "."],
      ["Me prévenir sur WhatsApp", "Commander sur WhatsApp"],
      ["🔔", "🎁"], ["🌸", "🎄"], ["🕯️", "✨"], ["🕯", "✨"]
    ];
    // Correctif SWIFTT AI : le paragraphe « Le 1er novembre… » est coupé par un <sup>er</sup>
    // dans index.html, donc le test sur le nœud texte ne pouvait pas le trouver — on le remplace directement.
    var desc = sec.querySelector("p");
    if (desc && /novembre/i.test(desc.textContent)) {
      desc.textContent = "Pour Noël et le 1er janvier, offrez un cadeau numérique qui reste : vos mots, vos photos, votre musique et vos souvenirs, à ouvrir en famille, partout dans le monde. 🎄";
    }
    textNodes(sec).forEach(function (n) {
      var raw = n.nodeValue, t = norm(raw), o = t;
      P.forEach(function (r) { t = t.split(r[0]).join(r[1]); });
      if (t !== o) setText(n, raw, t);
    });
    sec.querySelectorAll('a[href*="wa.me"]').forEach(function (a) {
      a.href = "https://wa.me/" + CFG.wa + "?text=" +
        encodeURIComponent("Bonjour Andy ! Je veux un cadeau pour Noël / Nouvel An 🎄");
    });

    var q = null;
    textNodes(sec).some(function (n) {
      if (/Quantités limitées/.test(n.nodeValue)) { q = n.parentNode; return true; }
    });
    if (q) {
      var c = q.cloneNode(false);
      c.style.fontWeight = "600";
      q.parentNode.insertBefore(c, q.nextSibling);
      var tick = function () {
        var ms = new Date(CFG.noelFin) - Date.now();
        if (ms <= 0) { sec.style.display = "none"; return; }
        c.textContent = "Il reste " + Math.floor(ms / 864e5) + " j " +
          Math.floor((ms % 864e5) / 36e5) + " h pour commander";
      };
      tick();
      setInterval(tick, 60000);
    }
  }

  // 3) Avis « exemples » masqués tant qu’il n’y a pas de vrais retours
  function avis() {
    if (!CFG.cacherAvis) return;
    var a = document.getElementById("avis");
    if (a) a.style.display = "none";
    document.querySelectorAll('a[href="#avis"]').forEach(function (l) {
      (l.closest("li") || l).style.display = "none";
    });
  }

  // 4) Pages légales liées dans le pied de page
  function legal() {
    document.querySelectorAll("a").forEach(function (a) {
      if (norm(a.textContent) !== "Confidentialité") return;
      a.href = "legal.html#confidentialite";
      var p = a.closest("li") || a, c = p.cloneNode(true);
      var ca = c.tagName === "A" ? c : c.querySelector("a");
      ca.textContent = "Conditions et remboursement";
      ca.href = "legal.html#conditions";
      p.parentNode.insertBefore(c, p.nextSibling);
    });
  }

  // 5) Prix indicatifs en dollars US à côté des prix en gourdes
  function usd() {
    document.querySelectorAll("body *").forEach(function (el) {
      if (el.children.length || /^(SCRIPT|STYLE)$/.test(el.nodeName)) return;
      var m = norm(el.textContent).match(/^(\d[\d ]*) G$/);
      if (!m) return;
      var v = CFG.usd[m[1].replace(/ /g, "")];
      if (!v) return;
      var s = document.createElement("small");
      s.textContent = " " + v;
      s.style.cssText = "opacity:.7;font-weight:400;font-size:.7em;white-space:nowrap";
      el.appendChild(s);
    });
  }

  function go() { [textes, noel, avis, legal, usd].forEach(run); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go);
  else go();
})();
