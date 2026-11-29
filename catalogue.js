/* Suivi : modifier le bon de commande (rayons, articles, prix) et le pré-remplir depuis un PDF. */
(function () {
  "use strict";
  var K = window.KIT, $ = function (i) { return document.getElementById(i); }, esc = K.esc;
  var db = null, CAT = [], ouvert = false;
  var PDFJS = "../lib/";
  function copie(c) { return JSON.parse(JSON.stringify(c || [])); }
  function etat() {
    var m = window.KIT_CATALOGUE_MODIFIE;
    $("c-etat").textContent = m ? "Ce bon de commande a été modifié par l'équipe" + (typeof m === "string" ? " le " + new Date(m).toLocaleDateString("fr-FR") : "") + "." : (window.KIT_CONFIG && window.KIT_CONFIG.dynamique ? "Aucun article pour l'instant : appuyez sur « Modifier les articles » pour en ajouter, ou chargez le PDF du fournisseur." : "Le bon de commande est celui d'origine.");
    $("c-origine").hidden = !m;
  }
  function optTxt(a) { return (a.options || []).map(function (o) { return o.nom + " : " + o.choix.join(", "); }).join(" ; "); }
  function optLire(t) {
    return String(t || "").split(";").map(function (x) { var i = x.indexOf(":"); if (i < 0) return null; return { nom: x.slice(0, i).trim(), choix: x.slice(i + 1).split(",").map(function (c) { return c.trim(); }).filter(Boolean) }; }).filter(function (o) { return o && o.nom && o.choix.length; }).slice(0, 3);
  }
  function prixTxt(p) { if (p == null || p === "") return ""; var n = Number(p); if (!isFinite(n)) return String(p); return (Number.isInteger(n) ? String(n) : n.toFixed(2)).replace(".", ","); }
  function dessiner() {
    $("c-rayons").innerHTML = CAT.map(function (r, ri) {
      return '<div class="c-r' + (r.neuf ? " c-new" : "") + '" data-r="' + ri + '"><div class="c-rh"><div><label>Nom du rayon</label><input data-f="rayon" value="' + esc(r.rayon || "") + '"></div><button type="button" class="c-x" data-delr="' + ri + '" aria-label="Supprimer ce rayon">✕</button></div>' +
        r.articles.map(function (a, ai) {
          return '<div class="c-a" data-a="' + ai + '"><div><label>Article</label><input data-f="n" value="' + esc(a.n || "") + '"></div><div><label>Prix (€)</label><input data-f="p" inputmode="decimal" value="' + esc(prixTxt(a.p)) + '"></div><div><label>Lot de</label><input data-f="u" inputmode="numeric" placeholder="1" value="' + (a.u > 1 ? a.u : "") + '"></div><button type="button" class="c-x" data-dela="' + ai + '" aria-label="Supprimer cet article">✕</button>' +
            '<div class="c-w"><div><label>Description (facultatif)</label><input data-f="d" value="' + esc(a.d || "") + '"></div><div><label>Choix (facultatif) — ex. Taille : S, M, L ; Couleur : Rouge, Bleu</label><input data-f="o" value="' + esc(optTxt(a)) + '"></div></div></div>';
        }).join("") + '<div class="acts"><button type="button" class="btn" data-adda="' + ri + '">+ Ajouter un article</button></div></div>';
    }).join("") || '<p class="hint">Aucun rayon. Ajoutez-en un.</p>';
  }
  function lire() {
    /* reprend ce qui est saisi à l'écran dans CAT */
    [].forEach.call($("c-rayons").querySelectorAll(".c-r"), function (rd) {
      var r = CAT[+rd.dataset.r]; if (!r) return;
      r.rayon = rd.querySelector('[data-f="rayon"]').value.trim();
      [].forEach.call(rd.querySelectorAll(".c-a"), function (ad) {
        var a = r.articles[+ad.dataset.a]; if (!a) return;
        var g = function (f) { return ad.querySelector('[data-f="' + f + '"]').value.trim(); };
        a.n = g("n"); a.d = g("d"); a.p = g("p"); a.u = parseInt(g("u"), 10) || 1; a.options = optLire(g("o"));
      });
    });
  }
  function ouvrir(cat) { CAT = copie(cat); if (!CAT.length) CAT.push({ rayon: "", note: "", articles: [{ n: "", p: "" }], neuf: true }); ouvert = true; $("c-zone").hidden = false; $("c-ouvrir").hidden = true; dessiner(); }
  function fermer() { ouvert = false; $("c-zone").hidden = true; $("c-ouvrir").hidden = false; $("c-err").textContent = ""; }
  function propre() {
    /* contrôle et met en forme ; renvoie {cat} ou {err} */
    var out = [], err = "", noms = {};
    CAT.forEach(function (r) {
      var arts = [];
      r.articles.forEach(function (a) {
        if (!a.n && (a.p === "" || a.p == null)) return;
        var p = Number(String(a.p).replace(/\s/g, "").replace("€", "").replace(",", "."));
        if (!a.n) { err = err || "Un article n'a pas de nom."; return; }
        if (String(a.p).trim() === "" || !(p >= 0) || p > 10000) { err = err || "Prix à corriger pour « " + a.n + " »."; return; }
        if (noms[a.n.toLowerCase()]) { err = err || "Deux articles portent le même nom : « " + a.n + " »."; return; }
        noms[a.n.toLowerCase()] = 1;
        var x = { n: a.n.slice(0, 100), p: Math.round(p * 100) / 100 };
        if (a.d) x.d = a.d.slice(0, 160);
        if (a.u > 1) x.u = Math.min(1000, a.u);
        if (a.options && a.options.length) x.options = a.options;
        arts.push(x);
      });
      if (arts.length) out.push({ rayon: (r.rayon || "Articles").slice(0, 60), note: r.note || "", articles: arts });
    });
    if (!err && !out.length) err = "Le bon de commande doit contenir au moins un article.";
    return err ? { err: err } : { cat: out };
  }

  /* ── Lecture d'un PDF : chaque ligne qui se termine par un prix devient un article à relire ── */
  function lignesVersArticles(lignes) {
    var arts = [], vus = {};
    lignes.forEach(function (l) {
      l = l.replace(/\s+/g, " ").replace(/[.…·_\-]{3,}/g, " ").trim();
      if (l.length < 4 || /total|t[ée]l[ée]phone|signature|ch[èe]que|montant|quantit|r[èe]glement|€\s*x|sous-total/i.test(l)) return;
      var m = /^(.*?\D)\s*(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:€|euros?\b|eur\b)/i.exec(l) || /^(.*?[A-Za-zÀ-ÿ)\]"»])\s+(\d{1,3}[.,]\d{2})$/.exec(l);
      if (!m) return;
      var nom = m[1].replace(/[\s:;,\-–—|]+$/, "").replace(/^[\s•\-–—*□☐◻○]+/, "").trim(), p = Number(m[2].replace(",", "."));
      if (nom.length < 3 || nom.length > 100 || !(p > 0) || p > 1000 || !/[A-Za-zÀ-ÿ]{3}/.test(nom) || vus[nom.toLowerCase()]) return;
      vus[nom.toLowerCase()] = 1; arts.push({ n: nom, p: p });
    });
    return arts;
  }
  window.KIT_PDF_LIGNES = lignesVersArticles;
  function charger(src, suite) { var s = document.createElement("script"); s.src = src; s.onload = function () { suite(true); }; s.onerror = function () { suite(false); }; document.head.appendChild(s); }
  function lirePdf(buf) {
    return new Promise(function (res, rej) {
      var go = function () {
        var lib = window.pdfjsLib; lib.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.js";
        lib.getDocument({ data: buf }).promise.then(function (doc) {
          var pages = [], n = Math.min(doc.numPages, 12), suite = Promise.resolve();
          for (var i = 1; i <= n; i++) (function (i) { suite = suite.then(function () { return doc.getPage(i).then(function (pg) { return pg.getTextContent(); }).then(function (tc) { pages.push(tc.items); }); }); })(i);
          return suite.then(function () {
            var lignes = [];
            pages.forEach(function (items) {
              var parY = {};
              items.forEach(function (it) { if (!it.str || !it.str.trim()) return; var y = Math.round(it.transform[5] / 3) * 3; (parY[y] = parY[y] || []).push(it); });
              Object.keys(parY).map(Number).sort(function (a, b) { return b - a; }).forEach(function (y) { lignes.push(parY[y].sort(function (a, b) { return a.transform[4] - b.transform[4]; }).map(function (it) { return it.str; }).join(" ")); });
            });
            res(lignes);
          });
        }).catch(rej);
      };
      if (window.pdfjsLib) go(); else charger(PDFJS + "pdf.min.js", function (ok) { if (ok && window.pdfjsLib) go(); else rej(new Error("lecteur")); });
    });
  }
  $("c-pdf").addEventListener("change", function () {
    var f = this.files && this.files[0], err = $("c-err"); this.value = ""; if (!f) return;
    if (f.size > 15e6) { err.textContent = "Ce PDF est trop lourd (15 Mo au maximum)."; return; }
    err.textContent = "Lecture du PDF…";
    f.arrayBuffer().then(lirePdf).then(function (lignes) {
      var arts = lignesVersArticles(lignes);
      if (!arts.length) { err.textContent = lignes.length ? "Aucun article avec un prix n'a été reconnu dans ce PDF. Saisissez les articles à la main avec « Modifier les articles »." : "Ce PDF ne contient pas de texte lisible (c'est sans doute une photo ou un scan). Saisissez les articles à la main avec « Modifier les articles »."; return; }
      if (ouvert) lire(); else ouvrir([]);
      CAT.push({ rayon: "Importé du PDF « " + f.name.replace(/\.pdf$/i, "").slice(0, 40) + " »", note: "", articles: arts, neuf: true });
      dessiner();
      err.textContent = arts.length + " article(s) reconnu(s) dans le PDF, dans le rayon surligné. Relisez les noms et les prix, complétez ou supprimez, puis enregistrez. Tant que vous n'enregistrez pas, rien ne change pour les familles.";
      $("c-zone").scrollIntoView({ behavior: "smooth", block: "start" });
    }).catch(function (e) { window.KIT_PDF_ERR = String(e && (e.stack || e.message || e)); err.textContent = "Ce PDF n'a pas pu être lu. Saisissez les articles à la main avec « Modifier les articles »."; });
  });

  $("c-ouvrir").addEventListener("click", function () { ouvrir(K.cfg.catalogue); });
  $("c-annul").addEventListener("click", fermer);
  $("c-addr").addEventListener("click", function () { lire(); CAT.push({ rayon: "", note: "", articles: [{ n: "", p: "" }], neuf: true }); dessiner(); });
  $("c-rayons").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var rd = b.closest(".c-r"), ri = rd ? +rd.dataset.r : -1;
    if (b.dataset.adda != null) { lire(); CAT[ri].articles.push({ n: "", p: "" }); dessiner(); var ins = $("c-rayons").querySelectorAll('.c-r[data-r="' + ri + '"] [data-f="n"]'); if (ins.length) ins[ins.length - 1].focus(); }
    else if (b.dataset.dela != null) { lire(); CAT[ri].articles.splice(+b.dataset.dela, 1); dessiner(); }
    else if (b.dataset.delr != null) {
      if (b.dataset.ok !== "1" && CAT[ri].articles.length > 1) { b.dataset.ok = "1"; b.textContent = "Supprimer ?"; b.style.minWidth = "110px"; setTimeout(function () { if (b.isConnected) { b.dataset.ok = ""; b.textContent = "✕"; b.style.minWidth = ""; } }, 5000); return; }
      lire(); CAT.splice(ri, 1); dessiner();
    }
  });
  function ecrire(v) {
    var b = $("c-save"), err = $("c-err"); b.disabled = true; err.textContent = "Enregistrement…";
    var ref = db.collection("vente").doc("catalogue");
    (v ? ref.set({ catalogue: v, maj: new Date().toISOString() }) : ref.delete()).then(function () { err.textContent = "Enregistré. La page se recharge…"; setTimeout(function () { location.reload(); }, 900); },
      function (e) { b.disabled = false; err.textContent = e && e.code === "invalid_argument" ? "Réservé aux comptes Responsable et Organisateur." : "Non enregistré, réessayez."; });
  }
  $("c-save").addEventListener("click", function () { lire(); var r = propre(); if (r.err) { $("c-err").textContent = r.err; return; } ecrire(r.cat); });
  $("c-origine").addEventListener("click", function () {
    var b = this; if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Confirmer le retour au bon d'origine ?"; setTimeout(function () { b.dataset.ok = ""; b.textContent = "Revenir au bon d'origine"; }, 5000); return; }
    ecrire(null);
  });
  window.claude.use("db").then(function (d) { db = d; });
  window.claude.use("user").then(function (u) { return u.canEdit(); }).then(function (ok) { if (!ok) $("c-edit").hidden = true; });
  etat();
})();
