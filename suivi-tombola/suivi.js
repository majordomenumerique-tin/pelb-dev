/* ═══════════════════════════════════════════════════════════════════════════
   KIT « BON DE COMMANDE » — fichier de suivi (page des organisateurs)
   Fichier identique dans toutes les instances : tout se règle dans config.js.
   Les commandes sont enregistrées dans la base partagée de la page (collection
   « orders », réservée aux personnes qui peuvent modifier la page).
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var K = window.KIT, C = K.cfg, V = K.vente, esc = K.esc;
  var $ = function (id) { return document.getElementById(id); };
  var STATUTS = C.statuts || ["Reçue", "Confirmée", "Payée", "Remise", "Annulée"];
  var PAYES = C.statutsPayes || ["Payée", "Remise"];
  var ANNULE = C.statutAnnule || "Annulée";
  var CLASSES = (C.champs && C.champs.classes) || [];
  var PAYS = C.paiements || ["Chèque", "Espèces"];
  var LIENS = C.liens || {};
  var LKEY = "kit-suivi-" + (C.id || "vente");
  var UNITES = (V.unite || ["article", "articles"])[1];
  var LAB = K.lab, LCL = LAB.classe.toLowerCase();
  var S = { orders: {}, shared: false, db: null, canEdit: true, loaded: false, err: false, slow: false, tab: "commandes", q: "", fst: "", fcl: "", editRef: null };
  var queue = {}, dl = null;
  var cart = new K.Cart(), picker = null;

  function toast(m) { var t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove("on"); }, 2600); }
  function val(id) { return $(id).value.trim(); }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim(); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function errMsg(e) {
    if (e && e.code === "invalid_argument") return "Non enregistré : il faut le droit « Peut modifier » sur cette page";
    if (e && e.code === "quota_exceeded") return "Espace plein : exportez puis effacez d'anciennes commandes";
    return "Non enregistré, réessayez";
  }

  /* ── Stockage : base partagée de la page, ou cet appareil si elle n'est pas disponible ── */
  function localLoad() { try { var r = JSON.parse(localStorage.getItem(LKEY) || "{}"); if (r && typeof r === "object") S.orders = r; } catch (e) {} }
  function localSave() { try { localStorage.setItem(LKEY, JSON.stringify(S.orders)); } catch (e) {} }
  function back(ref, prev, now) { if (S.orders[ref] !== now) return; if (prev) S.orders[ref] = prev; else delete S.orders[ref]; render(); }
  function put(o) {
    var prev = S.orders[o.ref];
    o.upd = new Date().toISOString();
    S.orders[o.ref] = o; render();
    if (!S.shared) { localSave(); return Promise.resolve(true); }
    var body = JSON.parse(JSON.stringify(o));
    queue[o.ref] = (queue[o.ref] || Promise.resolve()).then(function () { return S.db.collection("orders").doc(o.ref).set(body); })
      .then(function () { return true; }, function (e) { toast(errMsg(e)); back(o.ref, prev, o); return false; });
    return queue[o.ref];
  }
  function del(ref) {
    var prev = S.orders[ref];
    delete S.orders[ref]; render();
    if (!S.shared) { localSave(); return Promise.resolve(true); }
    queue[ref] = (queue[ref] || Promise.resolve()).then(function () { return S.db.collection("orders").doc(ref).delete(); })
      .then(function () { return true; }, function (e) { toast(errMsg(e)); if (prev && !S.orders[ref]) { S.orders[ref] = prev; render(); } return false; });
    return queue[ref];
  }

  /* ── Calculs ── */
  function tot(o) { return (o.lines || []).reduce(function (t, l) { return t + l.q * l.p; }, 0); }
  function units(o) { return (o.lines || []).reduce(function (t, l) { return t + l.q * (l.u || 1); }, 0); }
  function isActive(o) { return o.st !== ANNULE; }
  function isPaid(o) { return PAYES.indexOf(o.st) >= 0; }
  function all() { return Object.keys(S.orders).map(function (k) { return S.orders[k]; }).sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")) || a.ref.localeCompare(b.ref); }); }
  function dateTxt(iso) { try { return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } }
  function doublons() {
    var maps = [{}, {}], res = {};
    all().forEach(function (o) {
      if (!isActive(o)) return;
      var t = K.telIntl(o.tel); if (t) (maps[0][t] = maps[0][t] || []).push(o.ref);
      if (norm(o.nom) && norm(o.eleve)) { var n = norm(o.nom) + "|" + norm(o.eleve); (maps[1][n] = maps[1][n] || []).push(o.ref); }
    });
    maps.forEach(function (m) {
      Object.keys(m).forEach(function (k) {
        if (m[k].length < 2) return;
        m[k].forEach(function (r) { res[r] = res[r] || []; m[k].forEach(function (x) { if (x !== r && res[r].indexOf(x) < 0) res[r].push(x); }); });
      });
    });
    return res;
  }
  function confUrl(o) {
    var t = "Bonjour" + (o.prenom ? " " + o.prenom : "") + ", votre commande " + o.ref + " (" + K.titre() + ") est bien enregistrée ✅\nMontant : " + K.eur(tot(o)) + "." +
      (C.apres ? "\n" + String(C.apres).replace(/\{ref\}/g, o.ref) : "") + "\nMerci !" + (C.signature ? "\n" + C.signature : "");
    return "https://wa.me/" + K.telIntl(o.tel) + "?text=" + encodeURIComponent(t);
  }

  /* ── Onglet Commandes ── */
  function visible(o) {
    if (S.fst && o.st !== S.fst) return false;
    if (S.fcl && (o.classe || "—") !== S.fcl) return false;
    if (S.q) { var q = norm(S.q); if (norm([o.ref, o.nom, o.prenom, o.eleve, o.tel, o.classe].join(" ")).indexOf(q) < 0 && K.telDigits(o.tel).indexOf(K.telDigits(S.q) || "§") < 0) return false; }
    return true;
  }
  function card(o, dbl) {
    var si = Math.max(0, STATUTS.indexOf(o.st));
    var meta1 = [o.eleve ? esc(LAB.eleve) + " : " + esc(o.eleve) : "", esc(o.classe || ""), o.tel ? (K.telOk(o.tel) ? '<a href="tel:+' + esc(K.telIntl(o.tel)) + '">' + esc(o.tel) + "</a>" : esc(o.tel)) : ""].filter(Boolean).join(" · ");
    var meta2 = [esc(o.pay || ""), o.src === "papier" ? "Bon papier" : (o.src === "web" ? "En ligne" : "WhatsApp"), esc(dateTxt(o.at))].filter(Boolean).join(" · ");
    var nom = ((o.nom || "").toUpperCase() + " " + (o.prenom || "")).trim() || o.eleve || "Sans nom";
    return '<article class="o' + (isActive(o) ? "" : " off") + '" data-ref="' + esc(o.ref) + '">' +
      '<div class="o-head"><div><span class="o-ref">' + esc(o.ref) + "</span><h3>" + esc(nom) + '</h3></div><div class="o-tot">' + K.eurUI(tot(o)) + "</div></div>" +
      (meta1 ? '<div class="o-meta">' + meta1 + "</div>" : "") +
      '<ul class="o-lines">' + (o.lines || []).map(function (l) { return "<li><span>" + l.q + " × " + esc(l.n) + "</span><b>" + K.eur(l.q * l.p) + "</b></li>"; }).join("") + "</ul>" +
      (o.note ? '<div class="o-note">« ' + esc(o.note) + " »</div>" : "") +
      '<div class="o-meta">' + meta2 + "</div>" +
      (dbl ? '<div class="o-warn">Doublon possible avec ' + esc(dbl.join(", ")) + "</div>" : "") +
      (o.alertes && o.alertes.length ? '<div class="o-warn">' + esc(o.alertes.join(" · ")) + "</div>" : "") +
      '<div class="o-acts"><select data-act="st" class="st' + si + '" aria-label="Statut de la commande ' + esc(o.ref) + '">' +
      STATUTS.map(function (s) { return "<option" + (s === o.st ? " selected" : "") + ">" + esc(s) + "</option>"; }).join("") + "</select>" +
      (K.telOk(o.tel) ? '<a class="btn wa" data-act="conf" href="' + esc(confUrl(o)) + '" target="_blank" rel="noopener">Confirmer</a>' : "") +
      '<button type="button" class="btn" data-act="edit">Modifier</button><button type="button" class="btn del" data-act="del">Supprimer</button></div></article>';
  }
  function renderCommandes() {
    var L = all(), act = L.filter(isActive);
    var total = act.reduce(function (t, o) { return t + tot(o); }, 0), paid = act.filter(isPaid).reduce(function (t, o) { return t + tot(o); }, 0);
    var nu = act.reduce(function (t, o) { return t + units(o); }, 0);
    $("k-kpis").innerHTML = "<div><b>" + act.length + "</b><span>commande" + (act.length > 1 ? "s" : "") + "</span></div>" +
      "<div><b>" + nu + "</b><span>" + esc(UNITES) + "</span></div>" +
      "<div><b>" + K.eurUI(total) + "</b><span>total commandé</span></div>" +
      "<div><b>" + K.eurUI(paid) + "</b><span>encaissé</span></div>" +
      '<div class="' + (total - paid > 0 ? "hot" : "") + '"><b>' + K.eurUI(total - paid) + "</b><span>reste à encaisser</span></div>";
    var counts = {}; L.forEach(function (o) { counts[o.st] = (counts[o.st] || 0) + 1; });
    $("k-fst").innerHTML = '<button type="button" class="chip" data-st="" aria-pressed="' + (S.fst === "") + '">Toutes (' + L.length + ")</button>" +
      STATUTS.map(function (s) { return '<button type="button" class="chip" data-st="' + esc(s) + '" aria-pressed="' + (S.fst === s) + '">' + esc(s) + " (" + (counts[s] || 0) + ")</button>"; }).join("");
    var dbl = doublons(), vis = L.filter(visible);
    $("k-list").innerHTML = vis.length ? vis.map(function (o) { return card(o, dbl[o.ref]); }).join("")
      : '<p class="empty">' + (L.length ? "Aucune commande ne correspond à ces filtres." : (S.shared && !S.canEdit ? "Les commandes ne sont visibles que par les organisateurs." : (S.loaded ? "Aucune commande pour l'instant. Collez un message WhatsApp ou saisissez un bon papier." : "Chargement des commandes…"))) + "</p>";
  }

  /* ── Onglet Récap ── */
  function parArticle(act) {
    var m = {}, groups = {};
    act.forEach(function (o) { (o.lines || []).forEach(function (l) { var x = m[l.n] || (m[l.n] = { n: l.n, q: 0, amt: 0, u: 0 }); x.q += l.q; x.amt += l.q * l.p; x.u += l.q * (l.u || 1); }); });
    Object.keys(m).forEach(function (k) {
      var x = m[k], cat = K.findByLabel(k), g, vr = "", rang = 1e9, vo = 0;
      if (cat) {
        rang = cat.a.rang;
        if (cat.a.options.length) { g = cat.a.n; vr = cat.sel.join(" · "); cat.sel.forEach(function (s, i) { vo = vo * 100 + cat.a.options[i].choix.indexOf(s); }); } else g = k;
      } else g = k;
      var G = groups[g] || (groups[g] = { n: g, rang: rang, q: 0, amt: 0, u: 0, vars: [] });
      G.q += x.q; G.amt += x.amt; G.u += x.u;
      if (vr) G.vars.push({ v: vr, q: x.q, amt: x.amt, o: vo });
    });
    return Object.keys(groups).map(function (k) { var G = groups[k]; G.vars.sort(function (a, b) { return a.o - b.o; }); return G; }).sort(function (a, b) { return a.rang - b.rang || a.n.localeCompare(b.n); });
  }
  function parClasse(act) {
    var keys = CLASSES.slice(), m = {};
    act.forEach(function (o) { var c = o.classe || "—"; if (keys.indexOf(c) < 0) keys.push(c); (m[c] = m[c] || []).push(o); });
    return keys.filter(function (c) { return m[c]; }).map(function (c) {
      var L = m[c].slice().sort(function (a, b) { return norm(a.eleve || a.nom).localeCompare(norm(b.eleve || b.nom)); });
      return { c: c, L: L, n: L.length, u: L.reduce(function (t, o) { return t + units(o); }, 0), tot: L.reduce(function (t, o) { return t + tot(o); }, 0), paid: L.filter(isPaid).reduce(function (t, o) { return t + tot(o); }, 0) };
    });
  }
  function renderRecap() {
    var act = all().filter(isActive), G = parArticle(act), Cl = parClasse(act);
    var total = act.reduce(function (t, o) { return t + tot(o); }, 0), nu = act.reduce(function (t, o) { return t + units(o); }, 0);
    var nq = G.reduce(function (t, g) { return t + g.q; }, 0);
    var h = '<h2 class="sec">À commander au fournisseur</h2><p class="hint">Quantités par article, commandes annulées exclues.</p>';
    if (!act.length) h += '<p class="empty">Aucune commande pour l\'instant.</p>';
    else {
      h += '<div class="scroll"><table><thead><tr><th>Article</th><th class="n">Quantité</th><th class="n">Montant</th></tr></thead><tbody>';
      G.forEach(function (g) {
        h += '<tr class="' + (g.vars.length ? "grp" : "") + '"><td>' + esc(g.n) + '</td><td class="n">' + g.q + '</td><td class="n">' + K.eurUI(g.amt) + "</td></tr>";
        g.vars.forEach(function (v) { h += '<tr><td class="sub">' + esc(v.v) + '</td><td class="n">' + v.q + '</td><td class="n">' + K.eurUI(v.amt) + "</td></tr>"; });
      });
      h += '<tr class="tot"><td>Total' + (nu !== nq ? " (" + nu + " " + esc(UNITES) + ")" : "") + '</td><td class="n">' + nq + '</td><td class="n">' + K.eurUI(total) + "</td></tr></tbody></table></div>";
      h += '<h2 class="sec">Par ' + esc(LCL) + '</h2><p class="hint">Pour préparer et distribuer les commandes. Ouvrez une ligne pour voir le détail des commandes.</p>';
      h += '<div class="scroll"><table><thead><tr><th>' + esc(LAB.classe) + '</th><th class="n"><span class="lg">Commandes</span><span class="sm" title="Commandes">Cdes</span></th><th class="n">' + esc(cap(UNITES)) + '</th><th class="n">Total</th><th class="n">Encaissé</th></tr></thead><tbody>' +
        Cl.map(function (c) { return "<tr><td>" + esc(c.c) + '</td><td class="n">' + c.n + '</td><td class="n">' + c.u + '</td><td class="n">' + K.eurUI(c.tot) + '</td><td class="n">' + K.eurUI(c.paid) + "</td></tr>"; }).join("") + "</tbody></table></div>";
      Cl.forEach(function (c) {
        h += "<details><summary>" + esc(c.c) + " — " + c.n + " commande" + (c.n > 1 ? "s" : "") + ", " + K.eurUI(c.tot) + "</summary><ul>" + c.L.map(function (o) {
          return "<li><b>" + esc(o.eleve || (LAB.avecEleve ? LAB.eleve + " non précisé" : "—")) + "</b> (" + esc(((o.nom || "").toUpperCase() + " " + (o.prenom || "")).trim() || "—") + ", " + esc(o.ref) + ") : " +
            (o.lines || []).map(function (l) { return l.q + " × " + esc(l.n); }).join(", ") + " — " + K.eur(tot(o)) + " — " + esc(o.st) + "</li>";
        }).join("") + "</ul></details>";
      });
      var pm = {}, sm = {};
      act.forEach(function (o) { var p = o.pay || "Non précisé"; (pm[p] = pm[p] || { n: 0, t: 0 }).n++; pm[p].t += tot(o); });
      all().forEach(function (o) { (sm[o.st] = sm[o.st] || { n: 0, t: 0 }).n++; sm[o.st].t += tot(o); });
      h += '<h2 class="sec">Paiements et statuts</h2><div class="scroll"><table><thead><tr><th>Mode de paiement</th><th class="n">Commandes</th><th class="n">Montant</th></tr></thead><tbody>' +
        Object.keys(pm).map(function (p) { return "<tr><td>" + esc(p) + '</td><td class="n">' + pm[p].n + '</td><td class="n">' + K.eurUI(pm[p].t) + "</td></tr>"; }).join("") + "</tbody></table></div>" +
        '<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Statut</th><th class="n">Commandes</th><th class="n">Montant</th></tr></thead><tbody>' +
        STATUTS.filter(function (s) { return sm[s]; }).map(function (s) { return "<tr><td>" + esc(s) + '</td><td class="n">' + sm[s].n + '</td><td class="n">' + K.eurUI(sm[s].t) + "</td></tr>"; }).join("") + "</tbody></table></div>";
    }
    $("k-recap").innerHTML = h;
  }

  /* ── Onglet Tarifs ── */
  function renderTarifs() {
    var h = '<h2 class="sec">Tarifs de la vente</h2><p class="hint">' + esc(K.titre()) + (V.limite ? " · date limite : " + esc(K.dateFr(V.limite, { weekday: "long", day: "numeric", month: "long", year: "numeric" })) : "") + "</p>";
    var opt = K.articles.some(function (a) { return a.options.length; });
    h += '<div class="scroll"><table><thead><tr><th>Article</th>' + (opt ? "<th>Choix proposés</th>" : "") + '<th class="n">Prix</th></tr></thead><tbody>';
    K.rayons.forEach(function (r) {
      if (r.nom) h += '<tr class="grp"><td colspan="' + (opt ? 3 : 2) + '">' + esc(r.nom) + "</td></tr>";
      r.articles.forEach(function (a) {
        h += "<tr><td>" + esc(a.n) + (a.d ? '<br><small style="color:var(--mute)">' + esc(a.d) + "</small>" : "") + "</td>" +
          (opt ? "<td>" + a.options.map(function (o) { return "<b>" + esc(o.nom) + "</b> : " + esc(o.choix.join(", ")); }).join("<br>") + "</td>" : "") + '<td class="n">' + K.eur(a.p) + "</td></tr>";
      });
    });
    h += "</tbody></table></div>";
    h += '<p class="hint" style="margin-top:12px">Paiements acceptés : ' + esc(PAYS.join(" · ")) + ". Pour changer un prix, un article ou une date, il faut mettre à jour le fichier de réglages (config.js) du bon de commande et de ce suivi.</p>";
    if (/^https:\/\//.test(LIENS.commande || "")) h += '<div class="acts"><a class="btn pri" href="' + esc(LIENS.commande) + '" target="_blank" rel="noopener">Ouvrir le bon de commande</a><button type="button" class="btn" id="b-cplink">Copier le lien du bon de commande</button></div>';
    $("k-tarifs").innerHTML = h;
    var b = $("b-cplink");
    if (b) b.addEventListener("click", function () { try { navigator.clipboard.writeText(LIENS.commande).then(function () { toast("Lien copié"); }, function () { toast("Copie refusée par le navigateur"); }); } catch (e) { toast("Copie refusée par le navigateur"); } });
  }

  /* ── État (bandeau) ── */
  function renderState() {
    var el = $("k-state"), t = "";
    if (S.shared && !S.canEdit) t = "Ce suivi est réservé aux organisateurs : demandez à être invité sur cette page avec le droit « Peut modifier ».";
    else if (S.err) t = "Les commandes partagées sont indisponibles pour le moment. Rechargez la page dans un instant.";
    else if (S.shared && !S.loaded) t = S.slow ? "Les commandes partagées ne répondent pas encore : ce qui s'affiche peut ne pas être à jour." : "Connexion aux commandes partagées…";
    else if (!S.shared && S.loaded) t = "Mode local : les commandes sont enregistrées sur cet appareil seulement (le partage entre organisateurs n'est pas disponible dans cette vue).";
    el.textContent = t; el.hidden = !t;
    $("k-main").hidden = S.shared && !S.canEdit;
  }
  function render() { renderState(); renderCommandes(); if (S.tab === "recap") renderRecap(); }

  /* ── Import d'un message WhatsApp ── */
  function importer() {
    var arr = K.parse($("paste").value), out = [], bad = 0;
    if (!arr.length) { $("imp-res").innerHTML = '<p class="bad">Aucune commande reconnue. Collez le message complet, à partir de la ligne « COMMANDE … ».</p>'; return; }
    arr.forEach(function (p) {
      if (p.ref.indexOf((V.code || "CMD") + "-") !== 0) { bad++; out.push('<li class="bad">' + esc(p.ref) + " : ce n'est pas une commande de cette vente (n° attendu : " + esc(V.code || "CMD") + "-…)</li>"); return; }
      if (!p.lines.length) { bad++; out.push('<li class="bad">' + esc(p.ref) + " : aucun article lisible, commande non importée</li>"); return; }
      var old = S.orders[p.ref];
      var o = { ref: p.ref, at: old ? old.at : new Date().toISOString(), src: "whatsapp", nom: p.nom, prenom: p.prenom, tel: p.tel, eleve: p.eleve, classe: p.classe, pay: p.pay, note: p.note, lines: p.lines, st: old ? old.st : STATUTS[0] };
      if (p.alertes.length) o.alertes = p.alertes;
      put(o);
      out.push("<li><b>" + esc(p.ref) + "</b> · " + esc((p.nom + " " + p.prenom).trim()) + " · " + K.eur(tot(o)) + (old ? " — mise à jour" : " — ajoutée") + (p.alertes.length ? ' <span class="bad">⚠ ' + esc(p.alertes.join(" · ")) + "</span>" : "") + "</li>");
    });
    $("imp-res").innerHTML = "<ul>" + out.join("") + "</ul>";
    if (!bad) $("paste").value = "";
    toast((arr.length - bad) + " commande" + (arr.length - bad > 1 ? "s importées" : " importée"));
  }

  /* ── Saisie / modification d'une commande ── */
  function formTotal() { $("s-total").textContent = K.eurUI(cart.total()); }
  function openForm(o) {
    S.editRef = o ? o.ref : null;
    $("s-title").textContent = o ? "Modifier la commande " + o.ref : "Saisir un bon papier";
    $("s-hint").textContent = o ? "Corrigez les articles ou les coordonnées, puis « Enregistrer »." : "Recopiez le bon : articles, puis coordonnées. Après « Enregistrer », le formulaire reste ouvert pour le bon suivant.";
    $("s-nom").value = o ? o.nom || "" : ""; $("s-prenom").value = o ? o.prenom || "" : ""; $("s-tel").value = o ? o.tel || "" : "";
    $("s-eleve").value = o ? o.eleve || "" : ""; $("s-note").value = o ? o.note || "" : "";
    if (o) { setSel("s-classe", o.classe || ""); setSel("s-pay", o.pay || PAYS[0]); setSel("s-st", o.st || STATUTS[0]); }
    cart.load(o ? o.lines : []);
    picker.draw(); formTotal(); $("s-err").textContent = "";
    $("p-coller").hidden = true; $("p-saisie").hidden = false;
    $("p-saisie").scrollIntoView({ block: "start" });
  }
  function setSel(id, v) {
    var s = $(id), found = [].some.call(s.options, function (o) { return o.value === v || o.text === v; });
    if (!found && v) { var op = document.createElement("option"); op.textContent = v; s.appendChild(op); }
    s.value = v;
  }
  function newPaperRef() { var r; do { r = K.newRef("P"); } while (S.orders[r]); return r; }
  function saveForm() {
    var lines = cart.toLines();
    if (!lines.length) { $("s-err").textContent = "Ajoutez au moins un article."; return; }
    if (!val("s-nom") && !val("s-eleve")) { $("s-err").textContent = "Indiquez au moins un nom."; return; }
    var old = S.editRef ? S.orders[S.editRef] : null;
    var o = old ? JSON.parse(JSON.stringify(old)) : { ref: newPaperRef(), at: new Date().toISOString(), src: "papier" };
    o.nom = val("s-nom"); o.prenom = val("s-prenom"); o.tel = val("s-tel"); o.eleve = val("s-eleve"); o.classe = $("s-classe").value; o.pay = $("s-pay").value;
    o.st = $("s-st").value; o.note = val("s-note"); o.lines = lines; delete o.alertes;
    put(o).then(function (ok) { if (ok) toast("Commande " + o.ref + (old ? " modifiée" : " enregistrée")); });
    if (old) { $("p-saisie").hidden = true; S.editRef = null; var c = document.querySelector('[data-ref="' + o.ref + '"]'); if (c) c.scrollIntoView({ block: "center" }); return; }
    $("s-nom").value = ""; $("s-prenom").value = ""; $("s-tel").value = ""; $("s-eleve").value = ""; $("s-note").value = ""; $("s-err").textContent = "";
    cart.clear(); picker.draw(); formTotal();
    $("p-saisie").scrollIntoView({ block: "start" });
  }

  /* ── Export ── */
  function rowsCommandes() {
    var R = [["N° commande", "Date", "Origine", "Nom", "Prénom", "Téléphone", LAB.eleve, LAB.classe, "Détail", cap(UNITES), "Total (€)", "Paiement", "Statut", "Remarque"]];
    all().slice().reverse().forEach(function (o) {
      R.push([o.ref, dateTxt(o.at), o.src === "papier" ? "Bon papier" : (o.src === "web" ? "En ligne" : "WhatsApp"), (o.nom || "").toUpperCase(), o.prenom || "", o.tel || "", o.eleve || "", o.classe || "",
        (o.lines || []).map(function (l) { return l.q + " × " + l.n; }).join(" ; "), units(o), tot(o) / 100, o.pay || "", o.st || "", o.note || ""]);
    });
    return R;
  }
  function rowsLignes() {
    var R = [["N° commande", "Nom", LAB.eleve, LAB.classe, "Article", "Quantité", "Prix unitaire (€)", "Montant (€)", "Statut"]];
    all().slice().reverse().forEach(function (o) { (o.lines || []).forEach(function (l) { R.push([o.ref, (o.nom || "").toUpperCase(), o.eleve || "", o.classe || "", l.n, l.q, l.p / 100, l.q * l.p / 100, o.st || ""]); }); });
    return R;
  }
  function rowsRecap() {
    var act = all().filter(isActive), R = [["À commander au fournisseur (commandes annulées exclues)"], ["Article", "Choix", "Quantité", "Montant (€)"]];
    parArticle(act).forEach(function (g) {
      if (!g.vars.length) R.push([g.n, "", g.q, g.amt / 100]);
      else { R.push([g.n, "TOTAL", g.q, g.amt / 100]); g.vars.forEach(function (v) { R.push([g.n, v.v, v.q, v.amt / 100]); }); }
    });
    R.push([], ["Par " + LCL], [LAB.classe, "Commandes", cap(UNITES), "Total (€)", "Encaissé (€)"]);
    parClasse(act).forEach(function (c) { R.push([c.c, c.n, c.u, c.tot / 100, c.paid / 100]); });
    var total = act.reduce(function (t, o) { return t + tot(o); }, 0), paid = act.filter(isPaid).reduce(function (t, o) { return t + tot(o); }, 0);
    R.push([], ["Totaux"], ["Commandes", act.length], ["Total commandé (€)", total / 100], ["Encaissé (€)", paid / 100], ["Reste à encaisser (€)", (total - paid) / 100]);
    return R;
  }
  function rowsTarifs() {
    var R = [["Rayon", "Article", "Choix proposés", "Prix (€)"]];
    K.rayons.forEach(function (r) { r.articles.forEach(function (a) { R.push([r.nom, a.n, a.options.map(function (o) { return o.nom + " : " + o.choix.join(", "); }).join(" | "), a.p / 100]); }); });
    return R;
  }
  function loadXLSX() {
    return new Promise(function (res, rej) {
      if (window.XLSX) return res(window.XLSX);
      var s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
      s.onload = function () { window.XLSX ? res(window.XLSX) : rej(new Error("xlsx")); };
      s.onerror = function () { rej(new Error("xlsx")); };
      document.head.appendChild(s);
    });
  }
  function saveFile(name, blob) {
    if (dl) return dl.save({ filename: name, data: blob });
    return new Promise(function (res) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); res(); }, 100); });
  }
  function fileBase() { return ("Suivi " + K.titre() + (C.org && C.org.nom ? " " + C.org.nom : "")).replace(/[\\/:*?"<>|]/g, "-"); }
  function exporter() {
    var b = $("b-xlsx"); b.disabled = true; b.textContent = "Préparation du fichier…";
    var fin = function () { b.disabled = false; b.textContent = "Exporter en Excel (.xlsx)"; };
    loadXLSX().then(function (X) {
      var wb = X.utils.book_new();
      [["Commandes", rowsCommandes(), [14, 16, 11, 18, 14, 15, 20, 10, 60, 9, 10, 26, 11, 30]], ["Lignes", rowsLignes(), [14, 18, 20, 10, 44, 9, 14, 12, 11]], ["Récap", rowsRecap(), [44, 26, 12, 14, 14]], ["Tarifs", rowsTarifs(), [20, 40, 60, 10]]].forEach(function (s) {
        var ws = X.utils.aoa_to_sheet(s[1]); ws["!cols"] = s[2].map(function (w) { return { wch: w }; }); X.utils.book_append_sheet(wb, ws, s[0]);
      });
      var buf = X.write(wb, { bookType: "xlsx", type: "array" });
      return saveFile(fileBase() + ".xlsx", new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    }).then(function () { toast("Fichier Excel prêt"); fin(); }, function () {
      var csv = "﻿" + rowsCommandes().map(function (r) { return r.map(function (c) { c = typeof c === "number" ? String(c).replace(".", ",") : String(c == null ? "" : c); return /[";\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(";"); }).join("\r\n");
      Promise.resolve(saveFile(fileBase() + ".csv", new Blob([csv], { type: "text/csv" }))).then(function () { toast("Excel indisponible : fichier CSV créé à la place"); }, function () { toast("Export annulé"); }).then(fin);
    });
  }
  function copierTableau() {
    var tsv = rowsCommandes().map(function (r) { return r.map(function (c) { return typeof c === "number" ? String(c).replace(".", ",") : String(c == null ? "" : c).replace(/[\t\n]/g, " "); }).join("\t"); }).join("\n");
    try { navigator.clipboard.writeText(tsv).then(function () { toast("Tableau copié : collez-le dans Excel ou Google Sheets"); }, function () { toast("Copie refusée par le navigateur"); }); } catch (e) { toast("Copie refusée par le navigateur"); }
  }

  /* ── Onglets ── */
  function setTab(t, fromHash) {
    if (["commandes", "recap", "tarifs", "aide"].indexOf(t) < 0) t = "commandes";
    S.tab = t;
    ["commandes", "recap", "tarifs", "aide"].forEach(function (k) { $("tab-" + k).hidden = k !== t; });
    [].forEach.call(document.querySelectorAll(".tabs button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.tab === t)); });
    if (t === "recap") renderRecap();
    if (!fromHash) { try { history.replaceState(null, "", "#" + t); } catch (e) { location.hash = t; } window.scrollTo(0, 0); }
  }

  /* ── Démarrage ── */
  function init() {
    K.dress();
    $("k-title").textContent = K.titre();
    if (/^https:\/\//.test(LIENS.commande || "")) { var l = $("k-cmdlink"); l.href = LIENS.commande; l.hidden = false; }
    $("k-fcl").innerHTML = '<option value="">' + esc(LAB.classeTous) + "</option>" + CLASSES.map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("");
    $("k-fcl").hidden = !CLASSES.length;
    $("k-fcl").setAttribute("aria-label", "Filtrer : " + LCL);
    $("l-s-eleve").textContent = LAB.eleve; $("l-s-classe").textContent = LAB.classe;
    $("f-s-eleve").hidden = !LAB.avecEleve; $("f-s-classe").hidden = !LAB.avecClasse;
    $("s-classe").innerHTML = '<option value="">—</option>' + CLASSES.map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("");
    $("s-pay").innerHTML = PAYS.map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("");
    $("s-st").innerHTML = STATUTS.map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("");
    picker = K.picker($("s-pick"), cart, formTotal);
    renderTarifs();

    document.querySelector(".tabs").addEventListener("click", function (ev) { var b = ev.target.closest("button[data-tab]"); if (b) setTab(b.dataset.tab); });
    window.addEventListener("hashchange", function () { setTab(location.hash.slice(1), true); });
    $("b-coller").addEventListener("click", function () { var p = $("p-coller"); p.hidden = !p.hidden; $("p-saisie").hidden = true; $("imp-res").innerHTML = ""; if (!p.hidden) $("paste").focus(); });
    $("b-impx").addEventListener("click", function () { $("p-coller").hidden = true; });
    $("b-imp").addEventListener("click", importer);
    $("b-saisie").addEventListener("click", function () { if (!$("p-saisie").hidden && !S.editRef) { $("p-saisie").hidden = true; return; } openForm(null); });
    $("b-savex").addEventListener("click", function () { $("p-saisie").hidden = true; S.editRef = null; });
    $("b-save").addEventListener("click", saveForm);
    $("k-q").addEventListener("input", function (ev) { S.q = ev.target.value; renderCommandes(); });
    $("k-fcl").addEventListener("change", function (ev) { S.fcl = ev.target.value; renderCommandes(); });
    $("k-fst").addEventListener("click", function (ev) { var b = ev.target.closest("[data-st]"); if (!b) return; S.fst = b.dataset.st; renderCommandes(); });
    $("k-list").addEventListener("change", function (ev) {
      if (ev.target.dataset.act !== "st") return;
      var o = S.orders[ev.target.closest("[data-ref]").dataset.ref]; if (!o) return;
      var n = JSON.parse(JSON.stringify(o)); n.st = ev.target.value;
      put(n).then(function (ok) { if (ok) toast(n.ref + " : " + n.st); });
    });
    $("k-list").addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-act]"); if (!b || b.dataset.act === "st") return;
      var o = S.orders[b.closest("[data-ref]").dataset.ref]; if (!o) return;
      if (b.dataset.act === "edit") openForm(o);
      else if (b.dataset.act === "conf") { if (o.st === STATUTS[0] && STATUTS[1]) { var n = JSON.parse(JSON.stringify(o)); n.st = STATUTS[1]; setTimeout(function () { put(n); }, 300); } }
      else if (b.dataset.act === "del") {
        if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.classList.add("arm"); b.textContent = "Confirmer ?"; setTimeout(function () { if (b.isConnected) { b.dataset.ok = ""; b.classList.remove("arm"); b.textContent = "Supprimer"; } }, 5000); return; }
        del(o.ref).then(function (ok) { if (ok) toast("Commande " + o.ref + " supprimée"); });
      }
    });
    $("b-xlsx").addEventListener("click", exporter);
    $("b-tsv").addEventListener("click", copierTableau);
    $("b-wipe").addEventListener("click", function () {
      var b = $("b-wipe"), n = Object.keys(S.orders).length;
      if (!n) { toast("Aucune commande à effacer"); return; }
      if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.classList.add("arm"); b.textContent = "Confirmer : effacer " + n + " commande" + (n > 1 ? "s" : "") + " pour tout le monde"; setTimeout(function () { b.dataset.ok = ""; b.classList.remove("arm"); b.textContent = "Effacer toutes les commandes"; }, 8000); return; }
      b.dataset.ok = ""; b.classList.remove("arm"); b.textContent = "Effacer toutes les commandes";
      var refs = Object.keys(S.orders), chain = Promise.resolve();
      refs.forEach(function (r) { chain = chain.then(function () { return del(r); }); });
      chain.then(function () { toast(n + " commande" + (n > 1 ? "s effacées" : " effacée")); });
    });

    if (location.hash.length > 1) setTab(location.hash.slice(1), true);
    render();

    if (!(window.claude && window.claude.use)) { localLoad(); S.loaded = true; render(); return; }
    var timer = setTimeout(function () { if (!S.loaded) { S.slow = true; renderState(); } }, 10000);
    Promise.resolve(window.claude.use("downloads")).then(function (d) { dl = d || null; }, function () {});
    Promise.resolve(window.claude.use("db")).then(function (db) {
      if (!db) { clearTimeout(timer); localLoad(); S.loaded = true; render(); return; }
      S.db = db; S.shared = true; renderState();
      Promise.resolve(window.claude.use("user")).then(function (u) { return u ? u.canEdit() : true; }).then(function (ok) { S.canEdit = ok !== false; }, function () { S.canEdit = true; }).then(function () {
        if (!S.canEdit) { clearTimeout(timer); S.loaded = true; render(); return; }   /* simple lecteur : les commandes restent fermées */
        db.collection("orders").onSnapshot(function (snap) {
          var m = {};
          snap.docs.forEach(function (d) { var v = d.data(); if (v && typeof v.ref === "string") m[d.id] = JSON.parse(JSON.stringify(v)); });
          S.orders = m;
          if (!snap.metadata.fromCache) { S.loaded = true; S.slow = false; clearTimeout(timer); }
          render();
        }, function () { clearTimeout(timer); S.err = true; render(); });
      });
    }, function () { clearTimeout(timer); localLoad(); S.loaded = true; render(); });
  }
  init();
})();
