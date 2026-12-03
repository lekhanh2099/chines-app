// Serve this at the old URL so existing browsers can retire the offline worker.
self.addEventListener("install", (event) => {
 event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
 event.waitUntil(
  (async () => {
   try {
    await self.clients.claim();
    const names = await caches.keys();
    await Promise.all(
     names
      .filter(
       (name) =>
        name.startsWith("hanzihome-static-") ||
        name === "hanzihome-offline-owner" ||
        name === "hanzihome-textbook-lessons",
      )
      .map((name) => caches.delete(name)),
    );
   } finally {
    await self.registration.unregister();
   }
  })(),
 );
});
