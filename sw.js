/* PELB – service de l'application installée : toujours la version en ligne (pas de cache hors connexion). */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) { if (e.request.method !== "GET") return; e.respondWith(fetch(e.request)); });
