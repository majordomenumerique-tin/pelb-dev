/* ═══════════════════════════════════════════════════════════════════════════
   KIT « BON DE COMMANDE » — page Commande (celle que les familles ouvrent)
   Fichier identique dans toutes les instances : tout se règle dans config.js.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var K = window.KIT, C = K.cfg, V = K.vente, esc = K.esc;
  var $ = function (id) { return document.getElementById(id); };
  var store = (function () { try { return window.localStorage; } catch (e) { return null; } })();
  var KEY = "kit-cmd-" + (C.id || "vente");
  var CH = C.champs || {};
  var FIELDS = ["nom", "prenom", "tel", "eleve", "classe", "pay", "note"];
  var WA = String(C.whatsapp || "").replace(/\D/g, "");
  var QUI = C.organisateur || "l'organisateur";
  var cart = new K.Cart(), ref = null, shown = false, picker = null;
  /* Envoi direct : la commande est enregistrée par le serveur de l'association (window.PELB_EXEC), sans passer par WhatsApp. */
  var EXEC = window.PELB_EXEC || "", DIRECT = !!EXEC, envoi = false, close = false, pasEncore = false;
  function post(a, args) {
    return fetch(EXEC, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ a: a, args: args }), credentials: "omit", redirect: "follow" })
      .then(function (r) { return r.json(); }, function () { throw new Error("Connexion impossible : vérifiez le réseau, puis réessayez."); })
      .then(function (o) { if (!o || !o.ok) throw new Error(String((o && o.e) || "Réponse illisible").replace(/^Error:\s*/, "")); return o.r; });
  }

  /* Illustrations du bandeau (une par type de vente ; « cadeau » par défaut) */
  var ART = {
    chocolat: function () {
      var sq = "";
      for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) sq += '<rect x="' + (52 + c * 33) + '" y="' + (36 + r * 26) + '" width="29" height="22" rx="5" fill="#96603c"/>';
      return '<svg viewBox="0 0 200 200"><g transform="rotate(-12 100 100)"><rect x="48" y="34" width="116" height="150" rx="12" fill="#000" opacity=".22"/>' +
        '<rect x="42" y="26" width="116" height="150" rx="12" fill="#7b4a2c"/>' + sq +
        '<path d="M42 112h116v52a12 12 0 0 1-12 12H54a12 12 0 0 1-12-12z" fill="var(--acc)"/><path d="M42 112h116v10H42z" fill="#fff" opacity=".4"/>' +
        '<circle cx="100" cy="148" r="14" fill="#fff" opacity=".55"/></g></svg>';
    },
    tshirt: function () {
      return '<svg viewBox="0 0 200 200"><path d="M74 40l26 12 26-12 50 28-18 38-20-10v84H62V96l-20 10-18-38z" fill="#000" opacity=".2" transform="translate(5 7)"/>' +
        '<path d="M74 40l26 12 26-12 50 28-18 38-20-10v84H62V96l-20 10-18-38z" fill="#fff"/>' +
        '<path d="M74 40q26 30 52 0" fill="none" stroke="var(--acc)" stroke-width="9" stroke-linecap="round"/>' +
        '<circle cx="100" cy="118" r="25" fill="var(--acc)"/><circle cx="100" cy="118" r="13" fill="#fff" opacity=".6"/></svg>';
    },
    ticket: function () {
      return '<svg viewBox="0 0 200 200"><g transform="rotate(-12 100 100)"><path d="M22 62h160v24a14 14 0 0 0 0 28v24H22v-24a14 14 0 0 0 0-28z" fill="#000" opacity=".2" transform="translate(5 7)"/>' +
        '<path d="M22 62h160v24a14 14 0 0 0 0 28v24H22v-24a14 14 0 0 0 0-28z" fill="var(--acc)"/>' +
        '<line x1="68" y1="70" x2="68" y2="130" stroke="#14213f" stroke-width="4" stroke-dasharray="8 7"/>' +
        '<path d="M45 84l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#fff"/>' +
        '<rect x="84" y="82" width="78" height="12" rx="6" fill="#14213f" opacity=".85"/><rect x="84" y="104" width="52" height="12" rx="6" fill="#14213f" opacity=".45"/></g></svg>';
    },
    cadeau: function () {
      return '<svg viewBox="0 0 200 200"><rect x="40" y="84" width="130" height="96" rx="10" fill="#000" opacity=".2" transform="translate(5 7)"/>' +
        '<rect x="40" y="84" width="120" height="92" rx="10" fill="#fff"/><rect x="30" y="62" width="140" height="34" rx="9" fill="var(--acc)"/>' +
        '<rect x="90" y="62" width="20" height="114" fill="#14213f" opacity=".8"/>' +
        '<path d="M100 62c-34-40-58-12-40 0zM100 62c34-40 58-12 40 0z" fill="#14213f" opacity=".8"/></svg>';
    }
  };

  /* {tel} dans les textes de config.js = le numéro WhatsApp, écrit lisiblement */
  function tx(t) { return String(t || "").replace(/\{tel\}/g, WA ? K.telFr(WA) + (C.responsable ? " (" + C.responsable + ")" : "") : QUI); }
  function val(id) { var e = $(id); return e ? e.value.trim() : ""; }
  function order() { return { ref: ref, lines: cart.toLines(), nom: val("nom"), prenom: val("prenom"), tel: val("tel"), eleve: val("eleve"), classe: val("classe"), pay: val("pay"), note: val("note") }; }

  function save() {
    if (!store) return;
    var o = { ref: ref, lines: cart.toLines(), f: {} };
    FIELDS.forEach(function (f) { o.f[f] = $(f).value; });
    try { store.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  function load() {
    var o = null;
    try { o = JSON.parse((store && store.getItem(KEY)) || "null"); } catch (e) {}
    if (o && typeof o.ref === "string" && o.ref.indexOf((V.code || "CMD") + "-") === 0) ref = o.ref;
    if (!ref) ref = K.newRef();
    if (!o) return;
    cart.load(o.lines, true);
    FIELDS.forEach(function (f) { if (o.f && typeof o.f[f] === "string") $(f).value = o.f[f]; });
  }

  function errors() {
    var e = {};
    if (!cart.lines.length) e.cart = "Ajoutez au moins un article.";
    if (!val("nom")) e.nom = "Indiquez votre nom.";
    if (!val("prenom")) e.prenom = "Indiquez votre prénom.";
    if (!K.telOk(val("tel"))) e.tel = "Numéro à 10 chiffres, ex. 06 12 34 56 78.";
    if (CH.eleve !== false && !CH.eleveFacultatif && !val("eleve")) e.eleve = "Ce champ est nécessaire pour retrouver votre commande.";
    if ((CH.classes || []).length && !val("classe")) e.classe = "Choisissez la classe.";
    return e;
  }

  function render() {
    var total = cart.total(), n = cart.count(), lines = cart.sorted();
    $("k-total").textContent = K.eurUI(total); $("k-total2").textContent = K.eurUI(total);
    $("k-count").textContent = K.unite(n);
    var rc = $("k-recap");
    rc.hidden = !lines.length;
    rc.innerHTML = lines.length ? '<h3>Votre sélection</h3><ul>' + lines.map(function (l) {
      return "<li><span>" + l.q + " × " + esc(l.n) + "</span><b>" + K.eur(l.q * l.p) + "</b></li>";
    }).join("") + "</ul>" : "";
    var e = errors(), ok = !Object.keys(e).length;
    ["cart", "nom", "prenom", "tel", "eleve", "classe"].forEach(function (k) { var el = $("e-" + k); if (el) el.textContent = shown ? (e[k] || "") : ""; });
    var send = $("k-send"), msg = ok ? K.message(order()) : "";
    send.setAttribute("aria-disabled", ok ? "false" : "true");
    send.href = ok && !DIRECT ? "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg) : "#";
    save();
  }

  function waUrl() { return "https://wa.me/" + WA + "?text=" + encodeURIComponent(K.message(order())); }
  function envoyerDirect() {
    if (envoi) return;
    var send = $("k-send"), lab = $("k-sendlab"), o = order();
    envoi = true; send.setAttribute("aria-busy", "true"); lab.textContent = "Envoi en cours…";
    post("commande", [{ v: V.code, ref: o.ref, nom: o.nom, prenom: o.prenom, tel: o.tel, eleve: o.eleve, classe: o.classe, pay: o.pay, note: o.note, lines: o.lines }]).then(function (r) {
      if (r.ref && r.ref !== ref) { ref = r.ref; save(); }
      var titre = { nouveau: "Commande enregistrée ✅", deja: "Commande déjà enregistrée ✅", maj: "Commande mise à jour ✅", fige: "Commande déjà prise en compte" }[r.etat] || "Commande enregistrée ✅";
      var t = r.etat === "fige" ? "Votre commande n° " + ref + " a déjà été traitée (" + (r.statut || "en cours") + ") : elle n'a pas été modifiée. Pour la changer, contactez " + QUI + "."
        : "Votre commande n° " + ref + " (" + K.eur(r.total) + ") est bien arrivée chez " + QUI + ". " + tx(C.apres).replace(/\{ref\}/g, ref);
      finDirect(titre, t, true);
    }, function (e) {
      finDirect("Commande non enregistrée", (e && e.message ? e.message : "L'envoi a échoué.") + " Votre commande est toujours sur cette page : réessayez avec le bouton en bas" + (WA ? ", ou envoyez-la par WhatsApp." : "."), false);
    }).then(function () { envoi = false; send.removeAttribute("aria-busy"); lab.textContent = "Envoyer ma commande"; });
  }
  function finDirect(titre, texte, ok) {
    $("k-donetitle").textContent = titre; $("k-donetxt").textContent = texte;
    $("k-done").classList.toggle("ko", !ok);
    $("k-msg").textContent = K.message(order()); $("k-msg").hidden = ok;
    var w = $("k-wa"); if (WA) { w.href = waUrl(); w.textContent = ok ? "Garder une copie dans WhatsApp" : "Envoyer par WhatsApp"; w.hidden = false; } else w.hidden = true;
    $("k-copy").hidden = ok; $("k-sms").hidden = true;
    $("k-done").hidden = false;
    setTimeout(function () { $("k-done").scrollIntoView({ behavior: "smooth", block: "center" }); }, 200);
  }
  function done() {
    var msg = K.message(order());
    $("k-msg").textContent = msg;
    var t = WA ? "WhatsApp s'est ouvert avec votre commande : appuyez sur « Envoyer » dans WhatsApp. "
      : "WhatsApp s'est ouvert avec votre commande : choisissez " + QUI + " comme destinataire, puis appuyez sur « Envoyer ». ";
    t += "Votre commande porte le n° " + ref + ". " + tx(C.apres).replace(/\{ref\}/g, ref);
    if (WA) t += " Si WhatsApp ne s'est pas ouvert, copiez le message ci-dessous et envoyez-le par WhatsApp ou par SMS au " + tx("{tel}") + ".";
    $("k-donetxt").textContent = t.trim();
    var sms = $("k-sms");
    if (WA) { sms.href = "sms:+" + WA + "?&body=" + encodeURIComponent(msg); sms.hidden = false; }
    $("k-done").hidden = false;
    setTimeout(function () { $("k-done").scrollIntoView({ behavior: "smooth", block: "center" }); }, 400);
  }


  /* ══════════════════════════════════════════════════════════════════════════
     ORGANISATEURS — liste de personnes et choix du responsable de la vente
     Affiché seulement aux personnes qui peuvent modifier la page. La liste (nom, prénom,
     téléphone) est gardée dans la base privée de la page, collection « equipe », réservée
     aux organisateurs. Seuls le prénom et le numéro du responsable choisi sont écrits dans
     la page : elle se republie elle-même, et toutes les familles reçoivent la nouvelle version.
     ══════════════════════════════════════════════════════════════════════════ */
  var O = { db: null, art: null, people: {}, loaded: false, edit: null, busy: false, pick: undefined };
  var DEF = C.whatsappDefaut || "";
  var MARK = "%%KIT" + "_LOCAL%%";

  function oErr(m) { $("o-err").textContent = m || ""; }
  function toast(m) { var t = $("toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove("on"); }, 3600); }
  function pFull(p) { return ((p.prenom || "") + " " + (p.nom || "").toUpperCase()).trim(); }
  function pSort(p) { return ((p.nom || "") + " " + (p.prenom || "")).trim().toLowerCase(); }
  function people() { return Object.keys(O.people).map(function (id) { var p = O.people[id]; p.id = id; return p; }).sort(function (a, b) { return pSort(a).localeCompare(pSort(b), "fr"); }); }
  function current() { var L = people(); for (var i = 0; i < L.length; i++) if (K.telOk(L[i].tel) && K.telIntl(L[i].tel) === WA) return L[i]; return null; }

  function askHtml(p) {
    return '<div class="o-ask"><p><b>' + (p ? "Les commandes arriveront sur le WhatsApp de " + esc(pFull(p)) + " (" + esc(K.telFr(p.tel)) + ")." : "Les commandes arriveront de nouveau sur le numéro par défaut" + (DEF ? " (" + esc(K.telFr(DEF)) + ")" : "") + ".") + "</b></p>" +
      (p ? '<p class="hint">Sur le bon de commande, les familles verront ' + (p.prenom ? "« " + esc(p.prenom) + " » et " : "") + "ce numéro. Pensez à inviter cette personne sur le suivi des commandes, avec le droit « Peut modifier ».</p>" : "") +
      (p && /v[ée]rifier/i.test(p.note || "") ? '<p class="err">Fiche notée « ' + esc(p.note) + " » : vérifiez le numéro avant de confirmer.</p>" : "") +
      '<div class="acts"><button type="button" class="btn pri" data-o="yes"' + (O.busy ? " disabled" : "") + ">" + (O.busy ? "Enregistrement…" : "Confirmer") + '</button><button type="button" class="btn" data-o="no"' + (O.busy ? " disabled" : "") + ">Annuler</button></div></div>";
  }
  function rowOrga(p, sel) {
    var on = '<span class="o-on">Reçoit les commandes</span>', id = p ? p.id : "", ask = O.pick === id;
    if (!p) return '<div class="o-p' + (sel ? " sel" : "") + (ask ? " ask" : "") + '" data-row=""><div class="o-who"><b>Numéro par défaut</b><small>' + (DEF ? esc(K.telFr(DEF)) : "aucun numéro : la famille choisit le destinataire dans WhatsApp") + "</small></div>" +
      (ask ? askHtml(null) : sel ? on : '<button type="button" class="btn small pri" data-o="pick" data-id="">Choisir</button>') + "</div>";
    var ok = K.telOk(p.tel);
    return '<div class="o-p' + (sel ? " sel" : "") + (ask ? " ask" : "") + '" data-row="' + esc(id) + '"><div class="o-who"><b>' + esc(pFull(p) || "Sans nom") + "</b><small>" + esc(ok ? K.telFr(p.tel) : (p.tel ? p.tel + " (numéro à corriger)" : "pas de numéro")) + (p.note ? " · " + esc(p.note) : "") + "</small></div>" +
      (ask ? askHtml(p) : (sel ? on : (ok ? '<button type="button" class="btn small pri" data-o="pick" data-id="' + esc(id) + '">Choisir</button>' : "")) +
      '<button type="button" class="btn small" data-o="edit" data-id="' + esc(id) + '">Modifier</button><button type="button" class="btn small del" data-o="del" data-id="' + esc(id) + '">Supprimer</button>') + "</div>";
  }
  function drawOrga() {
    var cur = current(), isDef = WA === DEF, L = people();
    $("o-now").textContent = "Responsable : " + (isDef ? (DEF ? "numéro par défaut (" + K.telFr(DEF) + ")" : "aucun numéro") : (cur ? pFull(cur) : (C.responsable || "numéro hors liste")) + " (" + K.telFr(WA) + ")");
    var h = rowOrga(null, isDef);
    L.forEach(function (p) { h += rowOrga(p, !isDef && cur === p); });
    if (!O.loaded) h += '<p class="hint">Chargement de la liste…</p>';
    else if (!L.length) h += '<p class="hint">La liste est vide : ajoutez les personnes qui peuvent être responsables de cette vente.</p>';
    $("o-list").innerHTML = h;
  }
  function openOrga(open) {
    $("o-body").hidden = !open; $("o-bar").setAttribute("aria-expanded", String(open)); $("o-chg").textContent = open ? "Fermer" : "Changer";
    if (open) $("k-orga").scrollIntoView({ block: "start" });
  }
  function closeForms() { $("o-form").hidden = true; $("o-import").hidden = true; $("o-acts").hidden = false; O.edit = null; }

  /* Le responsable est écrit dans la page : on reconstruit index.html à partir de son modèle (shell.js) et la page se republie. */
  function shell() {
    return new Promise(function (res, rej) {
      if (window.KIT_SHELL) return res(window.KIT_SHELL);
      var sc = document.createElement("script"); sc.src = "shell.js";
      sc.onload = function () { window.KIT_SHELL ? res(window.KIT_SHELL) : rej({ code: "shell" }); };
      sc.onerror = function () { rej({ code: "shell" }); };
      document.head.appendChild(sc);
    });
  }
  function publier(local) {
    if (O.busy) return;
    if (!O.art) { oErr("Le changement n'est pas possible depuis cette vue : ouvrez le bon de commande depuis son lien, en étant connecté."); return; }
    O.busy = true; oErr(""); drawOrga();
    shell().then(function (tpl) {
      if (tpl.indexOf(MARK) < 0) throw { code: "shell" };
      var html = tpl.split(MARK).join(JSON.stringify(local).replace(/</g, "\\u003c"));
      try { sessionStorage.setItem(KEY + "-orga", local ? (local.prenom || "ok") : "defaut"); } catch (e) {}
      return O.art.publish(html);
    }).then(function () { toast("Enregistré : la page se met à jour…"); }, function (e) {
      O.busy = false; try { sessionStorage.removeItem(KEY + "-orga"); } catch (x) {}
      var c = e && e.code;
      if (c === "conflict") return;   /* quelqu'un vient de publier : la page se recharge sur sa version */
      drawOrga();
      oErr(c === "not_writer" || c === "not_granted" || c === "not_declared" || c === "capability_disabled" || c === "capability_removed" || c === "consent_required"
        ? "Changement refusé : il faut être invité sur cette page avec le droit « Peut modifier »."
        : c === "rate_limited" ? "Trop de changements d'affilée : réessayez dans une minute." : "Non enregistré, réessayez dans un instant.");
    });
  }
  function askPick(id) {
    if (O.busy || (id && !O.people[id])) return;
    closeForms(); oErr(""); O.pick = id; drawOrga();
    var r = document.querySelector('#o-list [data-row="' + id + '"]'); if (r) r.scrollIntoView({ block: "nearest" });
  }
  function confirmPick() {
    var p = O.pick ? O.people[O.pick] : null;
    if (O.pick === undefined || (O.pick && !p)) return;
    publier(p ? { whatsapp: K.telIntl(p.tel), prenom: String(p.prenom || "").trim().slice(0, 40) } : null);
  }

  /* Liste des personnes (base privée de la page) */
  function dbErr(e) { oErr(e && e.code === "invalid_argument" ? "Non enregistré : il faut le droit « Peut modifier » sur cette page." : "Non enregistré, réessayez."); }
  function newId() { return "P" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function openForm(id) {
    var p = id ? O.people[id] : null; closeForms(); oErr(""); O.pick = undefined; drawOrga(); O.edit = id || "new";
    $("o-nom").value = p ? p.nom : ""; $("o-prenom").value = p ? p.prenom : ""; $("o-tel").value = p ? p.tel : ""; $("o-note").value = p ? p.note : "";
    $("o-form").hidden = false; $("o-acts").hidden = true; $("o-form").scrollIntoView({ block: "nearest" }); $("o-nom").focus();
  }
  function savePerson() {
    var p = { nom: val("o-nom").slice(0, 60), prenom: val("o-prenom").slice(0, 60), tel: val("o-tel").slice(0, 30), note: val("o-note").slice(0, 120) };
    if (!p.nom && !p.prenom) { oErr("Indiquez un nom ou un prénom."); return; }
    if (!K.telOk(p.tel)) { oErr("Numéro à 10 chiffres, ex. 06 12 34 56 78."); return; }
    if (!O.db) { oErr("La liste n'est pas disponible dans cette vue."); return; }
    var id = O.edit && O.edit !== "new" ? O.edit : newId(), old = O.people[id];
    O.people[id] = p; closeForms(); drawOrga();
    O.db.collection("equipe").doc(id).set(p).then(function () { toast("Personne enregistrée"); }, function (e) { if (old) O.people[id] = old; else delete O.people[id]; drawOrga(); dbErr(e); });
  }
  function delPerson(id, btn) {
    if (btn.dataset.ok !== "1") { btn.dataset.ok = "1"; btn.classList.add("arm"); btn.textContent = "Confirmer ?"; setTimeout(function () { if (btn.isConnected) { btn.dataset.ok = ""; btn.classList.remove("arm"); btn.textContent = "Supprimer"; } }, 6000); return; }
    if (!O.db) return;
    var old = O.people[id]; delete O.people[id]; drawOrga();
    O.db.collection("equipe").doc(id).delete().then(function () { toast("Personne supprimée de la liste"); }, function (e) { if (old) O.people[id] = old; drawOrga(); dbErr(e); });
  }
  /* « Nom ; Prénom ; Téléphone », un tableau collé, ou « Prénom NOM – … – 06 12 34 56 78 » */
  function parseLigne(line) {
    var m = /(?:\+33|0033|0)\s*[1-9](?:[\s.\-]?\d{2}){4}/.exec(line); if (!m) return null;
    var rest = line.slice(0, m.index) + " ; " + line.slice(m.index + m[0].length), nom = "", prenom = "";
    var cols = rest.split(/[;\t]/).map(function (x) { return x.trim(); }).filter(Boolean);
    var court = function (x) { return !/\d/.test(x) && x.split(/\s+/).length <= 3 && !/\s[–—-]\s/.test(x); };
    if (cols.length >= 2 && court(cols[0]) && court(cols[1])) { nom = cols[0]; prenom = cols[1]; }
    else {
      var words = rest.split(/\s[–—-]\s|[;\t,]/)[0].trim().split(/\s+/).filter(Boolean), up = [], lo = [];
      words.forEach(function (w) { (w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase() ? up : lo).push(w); });
      if (up.length && lo.length) { nom = up.join(" "); prenom = lo.join(" "); }
      else if (words.length >= 2) { prenom = words[0]; nom = words.slice(1).join(" "); }
      else nom = words.join(" ");
    }
    return { nom: nom.slice(0, 60), prenom: prenom.slice(0, 60), tel: m[0].trim(), note: "" };
  }
  function importer() {
    if (!O.db) { oErr("La liste n'est pas disponible dans cette vue."); return; }
    var seen = {}, add = [], skip = 0;
    people().forEach(function (p) { if (K.telOk(p.tel)) seen[K.telIntl(p.tel)] = 1; });
    $("o-paste").value.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var p = parseLigne(line); if (!p || !K.telOk(p.tel) || (!p.nom && !p.prenom)) { skip++; return; }
      var t = K.telIntl(p.tel); if (seen[t]) { skip++; return; } seen[t] = 1; add.push(p);
    });
    if (!add.length) { oErr(skip ? "Aucune nouvelle personne : lignes sans numéro valide, ou déjà dans la liste." : "Collez au moins une ligne."); return; }
    var chain = Promise.resolve(), ko = 0;
    add.slice(0, 200).forEach(function (p) { var id = newId() + add.indexOf(p).toString(36); O.people[id] = p; chain = chain.then(function () { return O.db.collection("equipe").doc(id).set(p); }).then(null, function () { ko++; delete O.people[id]; }); });
    $("o-paste").value = ""; closeForms(); drawOrga();
    chain.then(function () { drawOrga(); if (ko) oErr(ko + " personne(s) non enregistrée(s) : il faut le droit « Peut modifier » sur cette page."); else toast(add.length + " personne" + (add.length > 1 ? "s ajoutées" : " ajoutée") + (skip ? " · " + skip + " ligne" + (skip > 1 ? "s ignorées" : " ignorée") : "")); });
  }

  function initOrga() {
    try { var f = sessionStorage.getItem(KEY + "-orga"); if (f) { sessionStorage.removeItem(KEY + "-orga"); toast(f === "defaut" ? "Enregistré : les commandes arrivent sur le numéro par défaut." : "Enregistré : les commandes arrivent maintenant sur le WhatsApp du responsable choisi."); } } catch (e) {}
    if (!(window.claude && window.claude.use)) return;
    Promise.resolve(window.claude.use("user")).then(function (u) { return u ? u.canEdit() : false; }).then(function (ok) {
      if (ok !== true) return;
      $("k-orga").hidden = false; drawOrga();
      if (location.hash === "#responsable") openOrga(true);
      window.addEventListener("hashchange", function () { if (location.hash === "#responsable") openOrga(true); });
      $("o-bar").addEventListener("click", function () { openOrga($("o-body").hidden); });
      $("o-add").addEventListener("click", function () { openForm(null); });
      $("o-imp").addEventListener("click", function () { closeForms(); oErr(""); O.pick = undefined; drawOrga(); $("o-import").hidden = false; $("o-acts").hidden = true; $("o-paste").focus(); });
      $("o-impx").addEventListener("click", closeForms); $("o-cancel").addEventListener("click", closeForms);
      $("o-save").addEventListener("click", savePerson); $("o-impok").addEventListener("click", importer);
      $("o-list").addEventListener("click", function (ev) {
        var b = ev.target.closest("[data-o]"); if (!b) return;
        var a = b.dataset.o, id = b.dataset.id;
        if (a === "pick") askPick(id); else if (a === "yes") confirmPick(); else if (a === "no") { if (!O.busy) { O.pick = undefined; drawOrga(); } }
        else if (a === "edit") openForm(id); else if (a === "del") delPerson(id, b);
      });
      Promise.resolve(window.claude.use("artifact")).then(function (a) { O.art = a || null; }, function () {});
      Promise.resolve(window.claude.use("db")).then(function (db) {
        if (!db) { O.loaded = true; drawOrga(); oErr("La liste n'est pas disponible dans cette vue."); return; }
        O.db = db;
        db.collection("equipe").onSnapshot(function (snap) {
          var m = {};
          snap.docs.forEach(function (d) { var v = d.data(); if (v && typeof v === "object") m[d.id] = { nom: String(v.nom || ""), prenom: String(v.prenom || ""), tel: String(v.tel || ""), note: String(v.note || "") }; });
          O.people = m; if (!snap.metadata.fromCache) O.loaded = true; drawOrga();
        }, function () { O.loaded = true; drawOrga(); oErr("La liste est indisponible pour le moment."); });
      }, function () {});
    }, function () {});
  }

  function textes() {
    $("k-steps").innerHTML = (C.etapes || []).map(function (e) { return "<div><dt>" + esc(e[0]) + "</dt><dd>" + esc(tx(e[1])) + "</dd></div>"; }).join("");
    $("k-legal").textContent = tx(C.rgpd);
    var d = $("k-dest");
    if (DIRECT) { d.textContent = "Votre commande est enregistrée directement auprès de " + QUI + "." + (WA ? " Une question ? WhatsApp : " + (C.responsable ? C.responsable + ", " : "") + K.telFr(WA) + "." : ""); d.hidden = false; }
    else if (WA) { d.textContent = "Les commandes sont reçues sur WhatsApp par " + (C.responsable ? C.responsable + " (" + QUI + ")" : QUI) + ", au " + K.telFr(WA) + "."; d.hidden = false; }
  }
  function init() {
    K.dress();
    $("k-org").textContent = C.org ? (C.org.long || C.org.nom || "") : "";
    $("k-title").textContent = K.titre();
    $("k-intro").textContent = V.accroche || "";
    if (V.etiquette) { $("k-tag").textContent = V.etiquette; $("k-tag").hidden = false; }
    $("k-art").innerHTML = (ART[V.dessin] || ART.cadeau)();
    var w = [];
    if (C.brouillon) w.push(C.brouillon);
    if (K.passee(V.limite)) w.push("La date limite était le " + K.dateFr(V.limite) + ". Pour une commande tardive, demandez d'abord à " + QUI + ".");
    if (w.length) { $("k-warn").textContent = w.join(" "); $("k-warn").hidden = false; }
    if (CH.eleve === false) $("f-eleve").hidden = true;
    else { $("l-eleve").textContent = typeof CH.eleve === "string" ? CH.eleve : "Élève (prénom et nom)"; if (CH.eleveEx) $("eleve").placeholder = CH.eleveEx; }
    var cls = CH.classes || [];
    if (!cls.length) $("f-classe").hidden = true;
    else {
      $("l-classe").textContent = CH.classeLabel || "Classe";
      $("classe").innerHTML = '<option value="">Choisir</option>' + cls.map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("");
    }
    $("pay").innerHTML = (C.paiements || ["Chèque", "Espèces"]).map(function (o) { return "<option>" + esc(o) + "</option>"; }).join("");
    textes();
    if (DIRECT) {
      $("k-sendlab").textContent = "Envoyer ma commande"; $("k-sendic").style.display = "none"; $("k-send").removeAttribute("target");
      (window.KIT_VENTE ? Promise.resolve(window.KIT_VENTE) : post("vente", [V.code])).then(function (v) {
        if (/^\d{9,15}$/.test(v.whatsapp || "")) { WA = v.whatsapp; C.responsable = String(v.prenom || "").replace(/[<>]/g, "").slice(0, 40); }
        close = v.ouverte === false; pasEncore = !!v.pasEncore;
        if (close) { var b = $("k-warn"); b.textContent = (pasEncore ? "Cette vente n'est pas encore ouverte : les commandes en ligne seront possibles bientôt. " : "Cette vente est close : les commandes en ligne ne sont plus enregistrées. ") + (b.hidden ? "" : b.textContent); b.hidden = false; }
        textes();
      }, function () {});
    }

    load();
    picker = K.picker($("k-pick"), cart, function () {
      var b = $("k-total"); b.classList.add("pop"); setTimeout(function () { b.classList.remove("pop"); }, 200);
      render();
    });
    FIELDS.forEach(function (f) { $(f).addEventListener("input", render); $(f).addEventListener("change", render); });

    $("k-send").addEventListener("click", function (ev) {
      shown = true; render();
      if ($("k-send").getAttribute("aria-disabled") === "true") {
        ev.preventDefault();
        var first = document.querySelector(".err:not(:empty)");
        if (first) first.parentElement.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (DIRECT) { ev.preventDefault(); if (close) { if (pasEncore) finDirect("Vente pas encore ouverte", "Cette vente n'est pas encore ouverte : les commandes en ligne seront possibles bientôt. Pour toute question, contactez " + QUI + ".", false); else finDirect("Vente close", "Cette vente est close : les commandes en ligne ne sont plus enregistrées. Pour une commande tardive, contactez " + QUI + ".", false); return; } envoyerDirect(); return; }
      done();
    });
    $("k-copy").addEventListener("click", function () {
      var b = $("k-copy");
      try {
        navigator.clipboard.writeText(K.message(order())).then(function () { b.textContent = "Message copié ✓"; }, function () { b.textContent = "Sélectionnez le texte ci-dessus pour le copier"; });
      } catch (e) { b.textContent = "Sélectionnez le texte ci-dessus pour le copier"; }
    });
    $("k-new").addEventListener("click", function () {
      cart.clear(); ref = K.newRef(); shown = false;
      $("note").value = ""; $("k-done").hidden = true; $("k-copy").textContent = "Copier le message"; $("k-donetitle").textContent = "Dernière étape";
      picker.draw(); render();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    render();
    initOrga();
  }
  init();
})();
