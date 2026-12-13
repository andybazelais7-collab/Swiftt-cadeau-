/* Swiftt Cadeaux — notifications push admin */
self.addEventListener("push", function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  var title = data.title || "Nouvo kòmand Swiftt Cadeaux";
  var options = {
    body: data.body || "Yon moun fèk fè yon demann. Ale verifye !",
    icon: "/assets/icon-192.png",
    badge: "/assets/icon-192.png",
    vibrate: [200, 100, 200],
    data: data.data || { url: data.url || "/admin.html" }
  };
  if (data.actions && data.actions.length) options.actions = data.actions;
  event.waitUntil(self.registration.showNotification(title, options));
});

function openAdmin() {
  return clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf("/admin.html") !== -1 && "focus" in list[i]) return list[i].focus();
    }
    return clients.openWindow("/admin.html");
  });
}

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var d = event.notification.data || {};

  if (event.action !== "paid" || !d.giftId || !d.token) {
    event.waitUntil(openAdmin());
    return;
  }

  // « Peye ✓ » : valide le paiement, puis ouvre l'envoi prêt au client.
  event.waitUntil(
    fetch("/api/confirm-payment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ giftId: d.giftId, token: d.token })
    })
      .then(function (r) {
        if (!r.ok) throw new Error("confirm " + r.status);
        return r.json();
      })
      .then(function (res) {
        var msg =
          "Bonjou ! Kado w la pare 🎁 Men lyen an : " + res.giftUrl +
          " Mèsi paske w chwazi Swiftt Cadeaux !";
        var target = "/admin.html";
        var phone = res.payerPhone ? String(res.payerPhone).replace(/\D/g, "") : "";
        if (phone) {
          target = "https://wa.me/" + phone + "?text=" + encodeURIComponent(msg);
        } else if (res.payerEmail) {
          target =
            "mailto:" + res.payerEmail +
            "?subject=" + encodeURIComponent("Kado w la pare 🎁 — Swiftt Cadeaux") +
            "&body=" + encodeURIComponent(msg);
        }
        return self.registration
          .showNotification("Peman konfime ✓", {
            body: "Kado a pare. Voye lyen an bay kliyan an !",
            icon: "/assets/icon-192.png",
            badge: "/assets/icon-192.png"
          })
          .catch(function () {})
          .then(function () { return clients.openWindow(target); });
      })
      .catch(function () {
        return openAdmin();
      })
  );
});
