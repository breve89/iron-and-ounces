// Keeps the app working without signal, and shows rest-timer alerts sent by the push server, even when the phone is locked.
const SHELL = "io-shell-v1";
const LIBS = "io-libs-v1";
const DEMO = "io-demo-v1"; // exercise drawings, kept once seen
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
// Versioned files from these hosts never change, so they are served from the cache once saved.
const LIB_HOSTS = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com", "cdnjs.cloudflare.com", "cdn.jsdelivr.net"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("io-") && ![SHELL, LIBS, DEMO].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The page: try the network for the newest version, but fall back to the saved copy after 3 seconds
// or when there is no signal, so a weak gym connection never leaves a blank screen.
function page(req) {
  const net = fetch(req).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(SHELL).then((c) => c.put("./", copy)); }
    return r;
  });
  const saved = () => caches.match("./", { cacheName: SHELL });
  const late = new Promise((ok) => setTimeout(ok, 3000)).then(saved);
  return Promise.race([net.catch(saved), late.then((r) => r || net)]).then((r) => r || net);
}

// The app's own files: answer from the cache right away and refresh it in the background.
function own(req) {
  return caches.open(SHELL).then((c) => c.match(req).then((hit) => {
    const net = fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
}

// Libraries, fonts and exercise drawings: the cache first, the network only the first time.
function lib(req, name = LIBS) {
  return caches.open(name).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok || r.type === "opaque") c.put(req, r.clone());
    return r;
  })));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate" && url.origin === location.origin) return e.respondWith(page(req));
  if (url.origin === location.origin && url.pathname.includes("/demo/")) return e.respondWith(lib(req, DEMO));
  if (url.origin === location.origin && !url.pathname.endsWith("sw.js")) return e.respondWith(own(req));
  if (LIB_HOSTS.includes(url.hostname) && (url.hostname !== "www.gstatic.com" || url.pathname.startsWith("/firebasejs/"))) return e.respondWith(lib(req));
});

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
