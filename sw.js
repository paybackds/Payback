/* Payback: מאפשר לאפליקציה להיפתח גם בלי אינטרנט.
   מעדכן את עצמו כשיש רשת, ולא נוגע בבקשות לשרת הסנכרון (הן יוצאות לדומיין אחר). */
var V = "hs-shell-2";
var CORE = "./index.html";
var MORE = ["./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(V).then(function (c) {
      return c.add(CORE).then(function () {
        return Promise.all(MORE.map(function (u) { return c.add(u).catch(function () {}); }));
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function fromCache() { return caches.match(CORE); }

/* רשת קודם, כדי שעדכונים יגיעו מיד. בלי רשת, או אם היא איטית מ-4 שניות, פותחים את הגרסה השמורה. */
function navigate(req) {
  return new Promise(function (resolve) {
    var done = false;
    var timer = 0;
    function finish(res) {
      if (done || !res) return;
      done = true;
      clearTimeout(timer);
      resolve(res);
    }
    timer = setTimeout(function () { fromCache().then(finish); }, 4000);
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(V).then(function (c) { return c.put(CORE, copy); }).catch(function () {});
      }
      finish(res);
    }).catch(function () {
      fromCache().then(function (hit) {
        if (hit) finish(hit);
        else if (!done) { done = true; clearTimeout(timer); resolve(Response.error()); }
      });
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") { e.respondWith(navigate(req)); return; }
  e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
});
