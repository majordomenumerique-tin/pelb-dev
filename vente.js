/* Suivi : réglages de la vente (responsable joignable, vente ouverte ou close). */
(function () {
  "use strict";
  var K = window.KIT, $ = function (i) { return document.getElementById(i); }, cur = {}, db = null, C = [];
  var lien = (K.cfg.liens || {}).commande; if (lien) $("v-lien").href = lien; else $("v-lien").hidden = true;
  function montrer() { if (document.activeElement && /^v-/.test(document.activeElement.id)) return; $("v-prenom").value = cur.prenom || ""; $("v-tel").value = cur.whatsapp ? K.telFr(cur.whatsapp) : ""; $("v-ouverte").checked = cur.ouverte !== false; }
  window.claude.use("db").then(function (d) {
    db = d;
    db.collection("contacts").onSnapshot(function (s) { C = []; s.docs.forEach(function (x) { var c = x.data() || {}; if (c.tel && (c.prenom || c.nom)) { c.id = x.id; C.push(c); } }); $("v-rech").hidden = !C.length; });
    db.collection("vente").onSnapshot(function (s) { s.docs.forEach(function (x) { if (x.id === "reglages") cur = x.data() || {}; }); montrer(); });
  });
  function sans(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function chercher(q) {
    q = sans(q).trim(); if (!q) return [];
    var chif = q.replace(/\D/g, ""), mots = q.split(/\s+/);
    return C.filter(function (c) {
      var t = sans([c.prenom, c.nom, c.eleve].join(" "));
      if (mots.every(function (m) { return t.indexOf(m) >= 0; })) return true;
      return chif.length >= 2 && String(c.tel).replace(/\D/g, "").indexOf(chif) >= 0;
    }).sort(function (a, b) { return String(a.prenom).localeCompare(String(b.prenom), "fr"); }).slice(0, 12);
  }
  function E(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function choisir(id) {
    var c = C.filter(function (x) { return x.id === id; })[0]; if (!c) return;
    $("v-prenom").value = c.prenom || c.nom || ""; $("v-tel").value = K.telFr(c.tel); $("v-q").value = ""; $("v-res").innerHTML = "";
    $("v-err").textContent = ""; $("v-save").focus();
  }
  $("v-q").addEventListener("input", function () {
    var L = chercher(this.value), q = this.value.trim();
    $("v-res").innerHTML = L.length ? L.map(function (c) { return '<button type="button" class="v-it" data-vpick="' + E(c.id) + '"><b>' + E(((c.prenom || "") + " " + (c.nom || "")).trim()) + "</b><span>" + E(K.telFr(c.tel)) + (c.classe ? " · " + E(c.classe) : "") + (c.eleve ? " · parent de " + E(c.eleve) : "") + "</span></button>"; }).join("") : (q ? '<p class="hint">Aucun contact ne correspond. Saisissez le prénom et le numéro ci-dessous.</p>' : "");
  });
  $("v-q").addEventListener("keydown", function (ev) { if (ev.key !== "Enter") return; ev.preventDefault(); var b = $("v-res").querySelector("[data-vpick]"); if (b) choisir(b.getAttribute("data-vpick")); });
  $("v-res").addEventListener("click", function (ev) { var b = ev.target.closest("[data-vpick]"); if (b) choisir(b.getAttribute("data-vpick")); });
  $("v-save").addEventListener("click", function () {
    var tel = $("v-tel").value.trim(), err = $("v-err"); err.textContent = "";
    if (tel && !K.telOk(tel)) { err.textContent = "Numéro à 10 chiffres, ex. 06 12 34 56 78."; return; }
    var v = { nom: cur.nom || K.titre(), ouverte: $("v-ouverte").checked, whatsapp: tel ? K.telIntl(tel) : "", prenom: $("v-prenom").value.trim().slice(0, 40) };
    var b = $("v-save"); b.disabled = true;
    db.collection("vente").doc("reglages").set(v).then(function () { cur = v; b.textContent = "Réglages enregistrés ✓"; setTimeout(function () { b.textContent = "Enregistrer les réglages"; }, 2500); },
      function (e) { err.textContent = e && e.code === "invalid_argument" ? "Réservé aux comptes Responsable et Organisateur." : "Non enregistré, réessayez."; }).then(function () { b.disabled = false; });
  });
})();
