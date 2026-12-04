// Shows rest-timer alerts sent by the push server, even when the phone is locked.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) {}
  e.waitUntil(self.registration.showNotification(d.title || "Rest is over", {
    body: d.body || "Time for your next set.",
    icon: "icon-192.png",
    badge: "icon-192.png",
    tag: "rest",
    renotify: true,
    vibrate: [300, 120, 300],
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if ("focus" in c) return c.focus();
    return self.clients.openWindow("./#train");
  }));
});
