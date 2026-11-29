/* Suivi : bloc « Vente » en haut de la page.
   Passer d'une vente à l'autre, lien et partage de la page de commande,
   « Modifier cette vente » (nom, dates, paiements, textes) et « Nouvelle vente ». */
(function () {
  "use strict";
  var K = window.KIT, C = window.KIT_CONFIG, V = C.vente, $ = function (i) { return document.getElementById(i); };
  var BLOC = $("vt-bloc"); if (!BLOC) return;
  var ME = window.PELB_MOI || {}, ORGA = ME.role === "organisateur" || ME.role === "responsable";
  var FIXES = {
    CHO: { titre: "Chocolats de Noël", emoji: "🍫", cmd: "../chocolats/", suivi: "../suivi-chocolats/" },
    TSH: { titre: "T-shirts et casquettes", emoji: "👕", cmd: "../tshirts/", suivi: "../suivi-tshirts/" },
    TOM: { titre: "Tickets de tombola", emoji: "🎟️", cmd: "../tombola/", suivi: "../suivi-tombola/" }
  };
  var L = window.PELB_VENTES || {};

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function abs(u) { try { return new URL(u, location.href).href; } catch (e) { return u; } }
  function sans(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function api(fn, args) { return window.PELB_API(fn, args); }

  /* Liste des ventes : les trois ventes fixes, puis celles créées depuis l'app. */
  function liste() {
    var out = [];
    Object.keys(FIXES).forEach(function (c) { var f = FIXES[c], cf = (L[c] || {}).config || {}; out.push({ code: c, titre: cf.titre || f.titre, emoji: cf.emoji || f.emoji, cmd: f.cmd, suivi: f.suivi }); });
    Object.keys(L).sort().forEach(function (c) {
      var cf = L[c].config; if (FIXES[c] || !cf || !cf.dyn || cf.archive) return;
      out.push({ code: c, titre: cf.titre || c, emoji: cf.emoji || "🧾", cmd: "../vente/?v=" + c, suivi: "../suivi-vente/?v=" + c });
    });
    if (!out.some(function (v) { return v.code === V.code; })) out.push({ code: V.code, titre: V.titre, emoji: V.emoji, cmd: (C.liens || {}).commande || "", suivi: location.pathname + location.search });
    return out;
  }
  function courante() { var l = liste(); for (var i = 0; i < l.length; i++) if (l[i].code === V.code) return l[i]; return l[0]; }
  function lienCmd() { var v = courante(); return v && v.cmd ? abs(v.cmd) : ""; }
  function texteCmd() {
    var R = (L[V.code] || {}).reglages || {}, l = lienCmd();
    var t = (V.emoji ? V.emoji + " " : "") + V.titre + (V.saison ? " " + V.saison : "") + " : le bon de commande en ligne\n" + l;
    if (V.etiquette) t += "\n" + V.etiquette;
    if (R.prenom && R.whatsapp) t += "\n\n📞 Contact : " + R.prenom + " – " + K.telFr(R.whatsapp);
    return t;
  }

  function dessiner() {
    var l = liste(), v = courante(), lien = lienCmd(), txt = texteCmd();
    var dyn = !FIXES[V.code] && !!C.dynamique;
    BLOC.innerHTML =
      '<h2>Vente</h2>' +
      '<div class="vt-ligne"><label for="vt-sel">Vente affichée</label><select id="vt-sel">' +
      l.map(function (x) { return '<option value="' + esc(x.code) + '"' + (x.code === V.code ? " selected" : "") + ">" + esc(x.emoji + " " + x.titre) + "</option>"; }).join("") +
      "</select></div>" +
      (lien ? '<p class="hint vt-lien">Page des familles : <a href="' + esc(lien) + '" target="_blank" rel="noopener">' + esc(lien) + "</a></p>" +
        '<div class="acts"><a class="btn" href="' + esc(lien) + '" target="_blank" rel="noopener">Ouvrir la page de commande ↗</a>' +
        '<a class="btn wa" href="https://wa.me/?text=' + encodeURIComponent(txt) + '" target="_blank" rel="noopener">Partager sur WhatsApp</a>' +
        '<a class="btn" href="sms:?&body=' + encodeURIComponent(txt) + '">Partager par SMS</a>' +
        '<button type="button" class="btn" id="vt-copier">Copier le lien</button></div>' : "") +
      (ORGA ? '<div class="acts"><button type="button" class="btn" id="vt-modif">Modifier cette vente</button><button type="button" class="btn pri" id="vt-nouv">+ Nouvelle vente</button>' +
        (dyn ? '<button type="button" class="btn dg" id="vt-arch">Retirer cette vente de la liste</button>' : "") + "</div>" : "") +
      '<div id="vt-form" hidden></div><p class="err" id="vt-err" role="alert"></p>';
    BLOC.hidden = false;
    $("vt-sel").addEventListener("change", function () {
      var c = this.value, x = liste().filter(function (y) { return y.code === c; })[0];
      if (x && x.code !== V.code) location.href = x.suivi;
    });
    var cp = $("vt-copier");
    if (cp) cp.addEventListener("click", function () {
      try { navigator.clipboard.writeText(lien).then(function () { cp.textContent = "Lien copié ✓"; }, function () { cp.textContent = "Copie impossible"; }); } catch (e) { cp.textContent = "Copie impossible"; }
      setTimeout(function () { cp.textContent = "Copier le lien"; }, 2500);
    });
    if ($("vt-modif")) $("vt-modif").addEventListener("click", function () { formulaire(false); });
    if ($("vt-nouv")) $("vt-nouv").addEventListener("click", function () { formulaire(true); });
    if ($("vt-arch")) $("vt-arch").addEventListener("click", archiver);
  }

  function champs(x, nouv) {
    return '<div class="two"><div><label for="vt-titre">Nom de la vente</label><input id="vt-titre" maxlength="80" value="' + esc(x.titre) + '" placeholder="ex. Calendriers 2027"></div>' +
      '<div><label for="vt-emoji">Icône</label><input id="vt-emoji" maxlength="8" value="' + esc(x.emoji) + '" placeholder="🧾"></div></div>' +
      '<div class="two"><div><label for="vt-limite">Date limite des commandes</label><input id="vt-limite" type="date" value="' + esc(x.limite) + '"></div>' +
      '<div><label for="vt-fin">Fin de la vente <small>(facultatif : plus aucune commande en ligne après ce jour)</small></label><input id="vt-fin" type="date" value="' + esc(x.fin) + '"></div></div>' +
      '<div class="two"><div><label for="vt-saison">Année ou saison</label><input id="vt-saison" maxlength="20" value="' + esc(x.saison) + '" placeholder="ex. 2027"></div><div></div></div>' +
      '<label for="vt-etiq">Phrase de date affichée aux familles</label><input id="vt-etiq" maxlength="80" value="' + esc(x.etiquette) + '" placeholder="Remplie d\'après la date limite si vous la laissez vide">' +
      '<label for="vt-pay">Modes de paiement (un par ligne)</label><textarea id="vt-pay" rows="3">' + esc((x.paiements || []).join("\n")) + "</textarea>" +
      '<label for="vt-retrait">Remise / retrait : où et quand les familles récupèrent la commande</label><input id="vt-retrait" maxlength="200" value="' + esc(x.retrait) + '" placeholder="ex. Remis à votre enfant en classe le vendredi 18 décembre">' +
      '<label for="vt-accr">Présentation de la vente</label><textarea id="vt-accr" rows="3" maxlength="600">' + esc(x.accroche) + "</textarea>" +
      (nouv ? "" : '<label for="vt-avert">Avertissement en haut du bon de commande (laisser vide pour aucun)</label><textarea id="vt-avert" rows="2" maxlength="300">' + esc(x.avert) + "</textarea>");
  }
  function lire() {
    var g = function (i) { var e = $(i); return e ? e.value.trim() : ""; };
    var lim = g("vt-limite"), etq = g("vt-etiq");
    if (!etq && lim) etq = "Commande avant le " + K.dateFr(lim);
    return { titre: g("vt-titre").slice(0, 80), emoji: g("vt-emoji").slice(0, 8), limite: /^\d{4}-\d{2}-\d{2}$/.test(lim) ? lim : "", saison: g("vt-saison").slice(0, 20),
      etiquette: etq.slice(0, 80), paiements: g("vt-pay").split("\n").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 8),
      accroche: g("vt-accr").slice(0, 600), fin: /^\d{4}-\d{2}-\d{2}$/.test(g("vt-fin")) ? g("vt-fin") : "", retrait: g("vt-retrait").slice(0, 200), avert: $("vt-avert") ? g("vt-avert").slice(0, 300) : "" };
  }
  function formulaire(nouv) {
    var f = $("vt-form"), cf = (L[V.code] || {}).config || {};
    var x = nouv ? { titre: "", emoji: "🧾", limite: "", saison: "", etiquette: "", paiements: C.paiements || [], accroche: "", avert: "", retrait: "", fin: "" }
      : { titre: V.titre, emoji: V.emoji, limite: V.limite, saison: V.saison, etiquette: V.etiquette, paiements: C.paiements || [], accroche: V.accroche, avert: C.brouillon || "", retrait: ((L[V.code] || {}).config || {}).retrait || "", fin: ((L[V.code] || {}).config || {}).fin || "" };
    f.innerHTML = "<h3>" + (nouv ? "Nouvelle vente" : "Modifier cette vente") + "</h3>" +
      (nouv ? '<p class="hint">La vente est créée fermée et sans article. Ensuite, dans l\'onglet Tarifs : ajoutez les articles (ou chargez un PDF), choisissez le responsable et cochez « Vente ouverte ».</p>' : "") +
      champs(x, nouv) +
      '<div class="acts"><button type="button" class="btn pri" id="vt-ok">' + (nouv ? "Créer la vente" : "Enregistrer") + '</button><button type="button" class="btn" id="vt-annul">Annuler</button></div>';
    f.hidden = false; $("vt-err").textContent = ""; $("vt-titre").focus();
    $("vt-annul").addEventListener("click", function () { f.hidden = true; f.innerHTML = ""; });
    $("vt-ok").addEventListener("click", function () {
      var d = lire(), b = this; $("vt-err").textContent = "";
      if (!d.titre) { $("vt-err").textContent = "Donnez un nom à la vente."; return; }
      if (!d.paiements.length) { $("vt-err").textContent = "Indiquez au moins un mode de paiement."; return; }
      b.disabled = true;
      var p;
      if (nouv) {
        var code = nouveauCode(d.titre);
        d.dyn = true; d.cree = new Date().toISOString();
        p = api("ecrireLot", [[{ k: "V:" + code + "/config", v: d }, { k: "V:" + code + "/reglages", v: { nom: d.titre, ouverte: false, whatsapp: "", prenom: "" } }]])
          .then(function () { location.href = "../suivi-vente/?v=" + code + "#tarifs"; });
      } else {
        Object.keys(cf).forEach(function (k) { if (!(k in d)) d[k] = cf[k]; });
        if (!FIXES[V.code] && C.dynamique) d.dyn = true;
        p = api("ecrireLot", [[{ k: "V:" + V.code + "/config", v: d }]]).then(function () { location.reload(); });
      }
      p.catch(function (e) { b.disabled = false; $("vt-err").textContent = /réservée|Action/.test(e.message) ? "Réservé aux comptes Organisateur et Responsable." : "Non enregistré : " + e.message; });
    });
  }
  /* Code de 2 à 6 lettres, tiré du nom, qui n'existe pas encore (ex. « Calendriers » → CAL). */
  function nouveauCode(titre) {
    var pris = {}; Object.keys(L).forEach(function (c) { pris[c] = 1; }); ["CHO", "TSH", "TOM", "EXE", "VTE"].forEach(function (c) { pris[c] = 1; });
    var l = sans(titre).toUpperCase().replace(/[^A-Z]/g, "") || "VENTE";
    if (l.length < 3) l = (l + "VENTE").slice(0, 5);
    for (var n = 3; n <= 6; n++) { var c = l.slice(0, n); if (c.length === n && !pris[c]) return c; }
    var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", b = l.slice(0, 3);
    for (var i = 0; i < 26; i++) for (var j = 0; j < 26; j++) { var c2 = b + A[i] + A[j]; if (!pris[c2]) return c2; }
    return "V" + Date.now().toString(36).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
  }
  function archiver() {
    var b = $("vt-arch");
    if (b.dataset.arm !== "1") { b.dataset.arm = "1"; b.textContent = "Confirmer : retirer de la liste"; b.classList.add("arm"); setTimeout(function () { b.dataset.arm = ""; b.textContent = "Retirer cette vente de la liste"; b.classList.remove("arm"); }, 4000); return; }
    var cf = (L[V.code] || {}).config || {}, d = {}; Object.keys(cf).forEach(function (k) { d[k] = cf[k]; }); d.archive = true;
    var R = (L[V.code] || {}).reglages || {}, r = {}; Object.keys(R).forEach(function (k) { r[k] = R[k]; }); r.ouverte = false;
    api("ecrireLot", [[{ k: "V:" + V.code + "/config", v: d }, { k: "V:" + V.code + "/reglages", v: r }]]).then(function () { location.href = "../suivi-chocolats/"; },
      function (e) { $("vt-err").textContent = "Non enregistré : " + e.message; });
  }

  if (C.dynamique && !(L[V.code] || {}).config) {
    BLOC.innerHTML = '<h2>Vente introuvable</h2><p class="hint">Aucune vente ne porte le code « ' + esc(V.code) + ' ». Choisissez une vente ci-dessous ou créez-en une.</p>';
    BLOC.hidden = false;
    var keep = BLOC.innerHTML; dessiner(); BLOC.insertAdjacentHTML("afterbegin", keep);
    return;
  }
  dessiner();
  if (location.hash === "#tarifs") { var t = document.querySelector('[data-tab="tarifs"]'); if (t) t.click(); }
})();
