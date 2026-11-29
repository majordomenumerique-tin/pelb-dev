/* Bon de commande : lit d'abord les réglages de la vente sur le serveur (vente ouverte, responsable,
   articles modifiés par les organisateurs), puis lance le moteur. Sans réponse, le bon d'origine s'affiche. */
(function () {
  "use strict";
  var C = window.KIT_CONFIG || {}, EXEC = window.PELB_EXEC || "", parti = false;
  function script(src, suite) { var s = document.createElement("script"); s.src = src; s.onload = suite; s.onerror = suite; document.body.appendChild(s); }
  function lancer() { if (parti) return; parti = true; var a = document.getElementById("k-attente"); if (a) a.remove(); script("core.js", function () { script("commande.js", function () {}); }); }
  function propre(cat) {
    /* ne garde que des rayons et des articles bien formés */
    var out = [];
    (Array.isArray(cat) ? cat : []).forEach(function (r) {
      if (!r || !Array.isArray(r.articles)) return;
      var arts = [];
      r.articles.forEach(function (a) {
        var p = Number(a && a.p);
        if (!a || !String(a.n || "").trim() || !(p >= 0) || p > 10000) return;
        var x = { n: String(a.n).trim().slice(0, 100), p: Math.round(p * 100) / 100 };
        if (a.d) x.d = String(a.d).slice(0, 160);
        if (Number(a.u) > 1) x.u = Math.min(1000, Math.floor(Number(a.u)));
        var opts = (Array.isArray(a.options) ? a.options : []).map(function (o) { return { nom: String((o && o.nom) || "").trim().slice(0, 30), choix: (Array.isArray(o && o.choix) ? o.choix : []).map(function (c) { return String(c).trim().slice(0, 40); }).filter(Boolean).slice(0, 30) }; }).filter(function (o) { return o.nom && o.choix.length; }).slice(0, 3);
        if (opts.length) x.options = opts;
        arts.push(x);
      });
      if (arts.length) out.push({ rayon: String(r.rayon || "Articles").slice(0, 60), note: r.note ? String(r.note).slice(0, 200) : "", articles: arts.slice(0, 120) });
    });
    return out.slice(0, 20);
  }
  if (!EXEC || !C.vente) return lancer();
  var m = document.createElement("p"); m.id = "k-attente"; m.textContent = "Chargement du bon de commande…";
  m.style.cssText = "max-width:640px;margin:24px auto;padding:0 16px;font:600 16px system-ui,sans-serif;color:#56617d;text-align:center";
  var main = document.querySelector("main"); if (main) main.parentNode.insertBefore(m, main);
  setTimeout(lancer, 9000);
  fetch(EXEC, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ a: "vente", args: [C.vente.code] }), credentials: "omit", redirect: "follow" })
    .then(function (r) { return r.json(); })
    .then(function (o) {
      if (parti) return;
      if (!o || !o.ok) {
        if (C.dynamique) { parti = true; m.textContent = "Cette vente n'existe pas ou n'est plus proposée. Vérifiez le lien reçu ou contactez l'équipe PELB."; if (main) main.hidden = true; }
        return;
      }
      window.KIT_VENTE = o.r;
      if (o.r.config && window.PELB_APPLIQUE) { window.PELB_APPLIQUE(C, o.r.config); document.title = (C.vente.emoji ? C.vente.emoji + " " : "") + C.vente.titre + " – Bon de commande"; }
      var cat = propre(o.r.catalogue);
      if (cat.length) C.catalogue = cat;
    }).catch(function () {}).then(lancer);
})();
