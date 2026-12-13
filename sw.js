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
    data: { url: data.url || "/admin.html" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "/admin.html";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf("/admin.html") !== -1 && "focus" in list[i]) return list[i].focus();
      }
      return clients.openWindow(url);
    })
  );
});
