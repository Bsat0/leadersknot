// Service worker: only shows meeting notifications. It does not cache pages, so the site always loads fresh.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "The Leaders Knot", {
    body: d.body || "", tag: d.tag || "lk", renotify: true, dir: "rtl", lang: "ar",
    icon: "/img/icons/icon-192.png", badge: "/img/icons/icon-192.png", data: { url: d.url || "/#team/meetings" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if (new URL(c.url).origin === self.location.origin) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
