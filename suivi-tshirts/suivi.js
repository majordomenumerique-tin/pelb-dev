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
    var meta1 = [o.eleve ? esc(LAB.eleve) + " : " + esc(o.eleve) : "", esc(o.classe || ""), o.tel ? (K.telOk(o.tel) ? '<a href="tel:+' + esc(K.telIntl(o.tel)) + '">' + esc(o.tel) + "</a>" : esc(o.tel)) : "", o.mail ? '<a href="mailto:' + esc(o.mail) + '">' + esc(o.mail) + "</a>" : ""].filter(Boolean).join(" · ");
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
      (o.pj && o.pj.id ? '<button type="button" class="btn" data-act="bon" title="Voir le bon reçu : ' + esc(o.pj.nom || '') + '">📎 Bon</button>' : "") +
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
    renderClients();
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

  /* ── Clients de la vente (récap) et base de contacts des familles (C:clients/, toutes ventes) ── */
  var VCODE = (C.vente && C.vente.code) || C.id || "vente";
  function normTel(t) { var d = K.telIntl(t || ""); return d.length >= 9 ? d.slice(-9) : ""; }
  function normTxt(t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function cleClient(o) {
    var t = normTel(o.tel); if (t) return "t" + t;
    var m = String(o.mail || "").trim().toLowerCase(); if (m) return "m" + m.replace(/[^a-z0-9]+/g, "-");
    var n = normTxt((o.nom || "") + " " + (o.prenom || "")), e = normTxt(o.eleve); return "n" + (n + "-" + e).replace(/ /g, "-").slice(0, 60);
  }
  function clientsDeLaVente() {
    var G = {};
    all().filter(isActive).forEach(function (o) {
      var k = cleClient(o), g = G[k] || (G[k] = { k: k, nom: "", prenom: "", tel: "", mail: "", eleves: [], classes: [], cmds: [], tot: 0, paid: 0 });
      if (!g.nom && o.nom) { g.nom = o.nom; g.prenom = o.prenom || ""; }
      if (!g.tel && o.tel) g.tel = o.tel; if (!g.mail && o.mail) g.mail = o.mail;
      if (o.eleve && g.eleves.indexOf(o.eleve) < 0) g.eleves.push(o.eleve); if (o.classe && g.classes.indexOf(o.classe) < 0) g.classes.push(o.classe);
      g.cmds.push(o); g.tot += tot(o); if (isPaid(o)) g.paid += tot(o);
    });
    return Object.keys(G).map(function (k) { return G[k]; }).sort(function (a, b) { return (a.nom || a.eleves[0] || "").localeCompare(b.nom || b.eleves[0] || ""); });
  }
  function texteClient(g) {
    var p = (g.prenom || "").trim(), L = [];
    L.push("Bonjour" + (p ? " " + p : "") + " 🙂");
    L.push("Voici le récapitulatif de votre commande « " + K.titre() + " » :");
    g.cmds.forEach(function (o) {
      L.push(""); L.push("Commande " + o.ref + (o.eleve ? " – " + o.eleve : ""));
      (o.lines || []).forEach(function (l) { L.push("🔹 " + l.q + " × " + l.n + " — " + K.eur(l.q * l.p)); });
      L.push("Total : " + K.eur(tot(o)) + (isPaid(o) ? " – réglé ✅" : " – à régler" + (o.pay ? " (" + o.pay + ")" : "")));
    });
    if (g.cmds.length > 1) { L.push(""); L.push("Total général : " + K.eur(g.tot) + (g.tot - g.paid > 0 ? " · reste à régler : " + K.eur(g.tot - g.paid) : " · tout est réglé ✅")); }
    if (C.retrait) { L.push(""); L.push("📦 Retrait : " + C.retrait); }
    L.push(""); L.push("Merci pour votre soutien ! 🙏"); L.push("L’équipe PELB");
    return L.join("\n");
  }
  function liensClient(g) {
    var t = texteClient(g), sujet = K.titre() + " – votre commande", h = "";
    h += K.telOk(g.tel) ? '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(K.telIntl(g.tel)) + "?text=" + encodeURIComponent(t) + '">WhatsApp</a>' : '<button type="button" class="btn" disabled>WhatsApp</button>';
    h += K.telOk(g.tel) ? '<a class="btn" href="sms:+' + esc(K.telIntl(g.tel)) + "?&body=" + encodeURIComponent(t) + '">SMS</a>' : '<button type="button" class="btn" disabled>SMS</button>';
    h += g.mail ? '<a class="btn" href="mailto:' + esc(g.mail) + "?subject=" + encodeURIComponent(sujet) + "&body=" + encodeURIComponent(t) + '">Mail</a>' : '<button type="button" class="btn" disabled title="Pas d’e-mail : ajoutez-le avec « Modifier »">Mail</button>';
    return h;
  }
  function renderClients() {
    var G = clientsDeLaVente(), box = $("k-clients"); if (!box) return;
    if (!G.length) { box.innerHTML = "<h2>Clients</h2><p class=\"hint\">Aucune commande pour l’instant.</p>"; return; }
    var sansTel = G.filter(function (g) { return !K.telOk(g.tel); }).length;
    box.innerHTML = "<h2>Clients (" + G.length + ")</h2><p class=\"hint\">Envoyez à chaque personne le récapitulatif de sa commande (articles, total, réglé ou non" + (C.retrait ? ", retrait" : "") + "). Le message s’ouvre prêt à envoyer." + (sansTel ? " " + sansTel + " client" + (sansTel > 1 ? "s" : "") + " sans téléphone valide." : "") + "</p>" +
      '<div class="cl-list">' + G.map(function (g) {
        var reste = g.tot - g.paid;
        return '<div class="cl-row"><div class="cl-txt"><b>' + esc(((g.nom || "").toUpperCase() + " " + g.prenom).trim() || g.eleves[0] || "Sans nom") + "</b>" +
          (g.eleves.length ? " · élève : " + esc(g.eleves.join(", ")) : "") + (g.classes.length ? " · " + esc(g.classes.join(", ")) : "") +
          '<div class="cl-meta">' + [g.tel ? esc(g.tel) : "pas de téléphone", g.mail ? esc(g.mail) : "", g.cmds.length + " commande" + (g.cmds.length > 1 ? "s" : "") + " · " + K.eurUI(g.tot) + (reste > 0 ? ' · <span class="cl-due">reste ' + K.eurUI(reste) + "</span>" : " · réglé ✓")].filter(Boolean).join(" · ") + "</div></div>" +
          '<div class="cl-acts">' + liensClient(g) + "</div></div>";
      }).join("") + "</div>";
  }
  /* Base de contacts : mise à jour (sans doublon) à partir des commandes de cette vente ; n'écrit que ce qui change. */
  var SYNC_T = null, SYNC_EN = false;
  function clientsSyncPlus() { if (!S.shared || typeof window.PELB_API !== "function") return; clearTimeout(SYNC_T); SYNC_T = setTimeout(clientsSync, 2500); }
  function chercherContact(B, g) {
    var t = normTel(g.tel), m = String(g.mail || "").trim().toLowerCase(), n = normTxt(g.nom + " " + g.prenom), e = g.eleves.map(normTxt);
    var ks = Object.keys(B);
    return ks.filter(function (k) { var c = B[k]; return t && normTel(c.tel) === t; })[0] || ks.filter(function (k) { var c = B[k]; return m && String(c.mail || "").toLowerCase() === m; })[0] ||
      ks.filter(function (k) { var c = B[k]; return n && normTxt((c.nom || "") + " " + (c.prenom || "")) === n && (c.eleves || []).some(function (x) { return e.indexOf(normTxt(x)) >= 0; }); })[0] || null;
  }
  var DEJA = {};
  function clientsSync() {
    if (SYNC_EN) return; var B = window.PELB_CLIENTS || (window.PELB_CLIENTS = {}), ops = [];
    clientsDeLaVente().forEach(function (g) {
      var k = chercherContact(B, g) || "C:clients/" + g.k, old = B[k], c = old ? JSON.parse(JSON.stringify(old)) : { cree: new Date().toISOString(), eleves: [], classes: [], ventes: {} };
      if (!c.nom && g.nom) c.nom = g.nom; if (!c.prenom && g.prenom) c.prenom = g.prenom; if (!c.tel && g.tel) c.tel = g.tel; if (!c.mail && g.mail) c.mail = g.mail;
      g.eleves.forEach(function (x) { if (c.eleves.indexOf(x) < 0) c.eleves.push(x); }); g.classes.forEach(function (x) { if (c.classes.indexOf(x) < 0) c.classes.push(x); });
      c.ventes = c.ventes || {}; c.ventes[VCODE] = { titre: K.titre(), cmds: g.cmds.map(function (o) { return o.ref; }), total: g.tot };
      var a = JSON.stringify(Object.assign({}, old || {}, { maj: "" })), b = JSON.stringify(Object.assign({}, c, { maj: "" }));
      if (a !== b) {
        if (window.PELB_ROLE !== "responsable") { if (DEJA[k] === b) return; DEJA[k] = b; c.maj = new Date().toISOString(); ops.push({ k: k, v: c }); return; }   /* hors Responsables : pas de copie locale (une fiche 🔒 reste invisible) */
        c.maj = new Date().toISOString(); B[k] = c; ops.push({ k: k, v: c });
      }
    });
    if (!ops.length) { contactsSync(); return; }
    SYNC_EN = true;
    var lots = []; for (var i = 0; i < ops.length; i += 100) lots.push(ops.slice(i, i + 100));
    lots.reduce(function (p, L) { return p.then(function () { return window.PELB_API("ecrireLot", [L]); }); }, Promise.resolve())
      .then(function () { SYNC_EN = false; if (S.tab === "contacts") renderContacts(); contactsSync(); }, function () { SYNC_EN = false; });
  }
  function contactsListe() {
    var B = window.PELB_CLIENTS || {};
    return Object.keys(B).map(function (k) { var c = B[k]; c.__k = k; return c; }).sort(function (a, b) { return ((a.nom || "") + (a.eleves || [""])[0]).localeCompare((b.nom || "") + (b.eleves || [""])[0]); });
  }
  var estResp = function () { return window.PELB_ROLE === "responsable"; };
  var verrouille = function (c) { return c && /^(true|1)$/.test(String(c.resp)); };
  function renderLock() {
    var box = $("ct-lock"); if (!box) return;
    var on = verrouille(window.PELB_CLIENTS_ACC);
    box.innerHTML = estResp() ? '<label class="ct-acc"><input type="checkbox" id="ct-acc"' + (on ? " checked" : "") + '> 🔒 Base de contacts visible uniquement par les Responsables</label><p class="hint">Fiche par fiche : bouton 🔒 sur chaque contact. Les fiches verrouillées n’apparaissent pas pour les organisateurs.</p>' : "";
  }
  function basculer(k, on) {
    var c = window.PELB_CLIENTS[k]; if (!c) return;
    var v = JSON.parse(JSON.stringify(c)); delete v.__k; v.resp = on ? "true" : "";
    window.PELB_API("ecrireLot", [[{ k: k, v: v }]]).then(function () { window.PELB_CLIENTS[k] = v; renderContacts(); toast(on ? "Contact réservé aux Responsables" : "Contact visible par l’équipe"); contactsSync(); }, function (e) { toast(e && e.message || "Échec"); });
  }
  function renderContacts() {
    renderLock();
    var q = normTxt($("ct-q").value), L = contactsListe().filter(function (c) { return !q || normTxt([c.nom, c.prenom, c.tel, c.mail].concat(c.eleves || [], c.classes || []).join(" ")).indexOf(q) >= 0; });
    $("ct-list").innerHTML = '<p class="hint">' + L.length + " contact" + (L.length > 1 ? "s" : "") + (q ? " trouvé" + (L.length > 1 ? "s" : "") : " dans la base") + "</p>" + '<div class="cl-list">' + L.map(function (c) {
      var vs = Object.keys(c.ventes || {}).map(function (v) { return c.ventes[v].titre || v; });
      return '<div class="cl-row"><div class="cl-txt"><b>' + esc(((c.nom || "").toUpperCase() + " " + (c.prenom || "")).trim() || (c.eleves || [])[0] || "Sans nom") + (verrouille(c) ? " 🔒" : "") + "</b>" +
        ((c.eleves || []).length ? " · élève : " + esc(c.eleves.join(", ")) : "") + ((c.classes || []).length ? " · " + esc(c.classes.join(", ")) : "") +
        '<div class="cl-meta">' + [c.tel ? '<a href="tel:+' + esc(K.telIntl(c.tel)) + '">' + esc(c.tel) + "</a>" : "", c.mail ? '<a href="mailto:' + esc(c.mail) + '">' + esc(c.mail) + "</a>" : "", vs.length ? "ventes : " + esc(vs.join(", ")) : ""].filter(Boolean).join(" · ") + "</div></div>" +
        '<div class="cl-acts">' + (K.telOk(c.tel) ? '<a class="btn wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(K.telIntl(c.tel)) + '">WhatsApp</a><a class="btn" href="sms:+' + esc(K.telIntl(c.tel)) + '">SMS</a>' : "") + (c.mail ? '<a class="btn" href="mailto:' + esc(c.mail) + '">Mail</a>' : "") + (estResp() ? '<button type="button" class="btn" data-lock="' + esc(c.__k) + '" title="' + (verrouille(c) ? "Rendre visible à l’équipe" : "Réserver aux Responsables") + '">' + (verrouille(c) ? "🔓 Déverrouiller" : "🔒 Responsables") + "</button>" : "") + "</div></div>";
    }).join("") + "</div>";
  }
  /* Coordonnées de l'Outil PELB : ajout automatique des familles clientes (toutes ventes), sans doublon ; réservé aux Responsables (seuls à écrire les coordonnées). */
  var CSYNC = false;
  function contactsSync() {
    if (CSYNC || !estResp() || typeof window.PELB_API !== "function") return;
    var B = window.PELB_CLIENTS || {}, CT = window.PELB_CONTACTS || (window.PELB_CONTACTS = {}), ops = [];
    var ord = Math.max.apply(null, [0].concat(Object.keys(CT).map(function (k) { return Number(CT[k].ord) || 0; })));
    Object.keys(B).forEach(function (k) {
      var c = B[k]; if (!c) return;
      var t = normTel(c.tel), m = String(c.mail || "").trim().toLowerCase(), n = normTxt((c.nom || "") + " " + (c.prenom || "")), els = (c.eleves || []).map(normTxt);
      var ks = Object.keys(CT), hit = ks.filter(function (x) { return t && normTel(CT[x].tel) === t; })[0] || ks.filter(function (x) { return m && String(CT[x].mail || "").trim().toLowerCase() === m; })[0] ||
        ks.filter(function (x) { var o = CT[x]; return n && normTxt((o.nom || "") + " " + (o.prenom || "")) === n && els.some(function (e) { return e && normTxt(o.eleve).indexOf(e) >= 0; }); })[0];
      var eleve = (c.eleves || []).join(", "), classe = (c.classes || []).join(", ");
      if (hit) {
        var o = CT[hit], v = JSON.parse(JSON.stringify(o)), ch = false;
        [["tel", c.tel], ["mail", c.mail], ["eleve", eleve], ["classe", classe], ["prenom", c.prenom], ["nom", c.nom]].forEach(function (p) { if (!String(v[p[0]] || "").trim() && p[1]) { v[p[0]] = String(p[1]); ch = true; } });
        if (verrouille(c) && !verrouille(v)) { v.resp = "true"; ch = true; }
        if (ch) { CT[hit] = v; ops.push({ k: hit, v: v }); }
      } else {
        if (!t && !m) return;   /* sans téléphone ni e-mail : rien d'utile à ajouter */
        var id = "C:contacts/cl-" + k.slice(10).replace(/[^a-z0-9-]/gi, "").slice(0, 40);
        if (CT[id]) return;
        var nv = { nom: String(c.nom || ""), prenom: String(c.prenom || ""), eleve: eleve, classe: classe, tel: String(c.tel || ""), mail: String(c.mail || ""), role: "Parent (commande)", resp: verrouille(c) ? "true" : "", ord: ++ord };
        CT[id] = nv; ops.push({ k: id, v: nv });
      }
    });
    if (!ops.length) return;
    CSYNC = true;
    var lots = []; for (var i = 0; i < ops.length; i += 100) lots.push(ops.slice(i, i + 100));
    lots.reduce(function (p, L) { return p.then(function () { return window.PELB_API("ecrireLot", [L]); }); }, Promise.resolve())
      .then(function () { CSYNC = false; }, function () { CSYNC = false; });
  }
  function exporterContacts() {
    var L = contactsListe();
    loadLib("exceljs.min.js", "ExcelJS").then(function (EX) {
      var wb = new EX.Workbook(), ws = wb.addWorksheet("Contacts", { views: [{ showGridLines: false, state: "frozen", ySplit: 1 }] });
      ws.columns = [{ header: "Nom", width: 20 }, { header: "Prénom", width: 16 }, { header: "Téléphone", width: 16 }, { header: "E-mail", width: 28 }, { header: "Élève(s)", width: 28 }, { header: "Classe(s)", width: 14 }, { header: "Ventes", width: 30 }];
      L.forEach(function (c) { ws.addRow([(c.nom || "").toUpperCase(), c.prenom || "", c.tel || "", c.mail || "", (c.eleves || []).join(", "), (c.classes || []).join(", "), Object.keys(c.ventes || {}).map(function (v) { return c.ventes[v].titre || v; }).join(", ")]); });
      ws.getRow(1).eachCell(function (x) { x.font = { name: "Arial", bold: true }; x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFE6D2" } }; });
      return wb.xlsx.writeBuffer();
    }).then(function (b) { return saveFile("Contacts familles PELB.xlsx", new Blob([b], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); }).then(function () { toast("Contacts exportés"); }, function () { toast("Export impossible"); });
  }
  function render() { renderState(); renderCommandes(); if (S.tab === "recap") renderRecap(); if (S.tab === "contacts") renderContacts(); clientsSyncPlus(); }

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
    $("s-nom").value = o ? o.nom || "" : ""; $("s-prenom").value = o ? o.prenom || "" : ""; $("s-tel").value = o ? o.tel || "" : ""; $("s-mail").value = o ? o.mail || "" : "";
    $("s-eleve").value = o ? o.eleve || "" : ""; $("s-note").value = o ? o.note || "" : "";
    if (o) { setSel("s-classe", o.classe || ""); setSel("s-pay", o.pay || PAYS[0]); setSel("s-st", o.st || STATUTS[0]); }
    cart.load(o ? o.lines : []);
    picker.draw(); formTotal(); $("s-err").textContent = "";
    $("p-coller").hidden = true; $("p-saisie").hidden = false;
    bonReset(o && o.pj);
    $("p-saisie").scrollIntoView({ block: "start" });
  }
  /* ── Bon reçu joint (PDF ou photo) : rangé sur le Drive par le serveur, montré à côté du formulaire ── */
  var BON = null, BONURL = "";
  function bonApi() { return typeof window.PELB_API === "function" && S.shared; }
  function vueBon(url, type, nom) {
    var v = $("s-vue"); if (BONURL && BONURL !== url) URL.revokeObjectURL(BONURL); BONURL = url;
    if (!url) { v.hidden = true; v.innerHTML = ""; $("p-saisie").classList.remove("avec-bon"); return; }
    v.innerHTML = '<div class="k-vue-h">📎 ' + esc(nom || "Bon reçu") + "</div>" + (/^image\//.test(type) ? '<img alt="Bon de commande reçu" src="' + url + '">' : '<iframe title="Bon de commande reçu" src="' + url + '"></iframe>');
    v.hidden = false; $("p-saisie").classList.add("avec-bon");
  }
  function bonReset(pj, garderFile) {
    BON = null; $("s-bon").value = ""; $("s-bonz").hidden = !bonApi();
    if (!garderFile) FILEQ = [];
    $("s-ia").hidden = true; iaInfo("");
    if (bonApi() && IA === null) { IA = false; window.PELB_API("bonIAEtat", []).then(function (r) { IA = !!(r && r.actif); if (BON) $("s-ia").hidden = !IA; }, function () {}); }
    $("s-bon-x").hidden = true; $("s-bon-nom").textContent = pj && pj.id ? "Bon déjà joint : " + (pj.nom || "") + " (choisir un fichier pour le remplacer)" : "";
    vueBon("");
    if (pj && pj.id && bonApi()) lireBon(pj).then(function (u) { if ($("p-saisie").hidden || !u) return; vueBon(u, pj.type, pj.nom); }, function () {});
  }
  function compresser(f) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return Promise.resolve(f);
    return new Promise(function (res) {
      var im = new Image(), u = URL.createObjectURL(f);
      im.onload = function () {
        var k = Math.min(1, 2000 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { res(b && b.size < f.size ? new File([b], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f); }, "image/jpeg", 0.82);
      };
      im.onerror = function () { URL.revokeObjectURL(u); res(f); };
      im.src = u;
    });
  }
  var IA = null, FILEQ = [], FILEN = 0;
  function iaInfo(h, ton) { var e = $("s-ia-info"); e.innerHTML = h || ""; e.hidden = !h; e.className = "k-ia" + (ton ? " " + ton : ""); }
  /* Un PDF de plusieurs pages = plusieurs bons : on le découpe page par page et on les propose l'un après l'autre. */
  function decouper(f) {
    if (f.type !== "application/pdf") return Promise.resolve([f]);
    return Promise.all([loadLib("pdf-lib.min.js", "PDFLib"), f.arrayBuffer()]).then(function (r) {
      var P = r[0];
      return P.PDFDocument.load(r[1], { ignoreEncryption: true }).then(function (src) {
        var n = src.getPageCount(); if (n < 2) return [f];
        var base = f.name.replace(/\.pdf$/i, ""), out = [], chain = Promise.resolve();
        for (var i = 0; i < n; i++) (function (i) {
          chain = chain.then(function () { return P.PDFDocument.create(); }).then(function (d) {
            return d.copyPages(src, [i]).then(function (pp) { d.addPage(pp[0]); return d.save(); });
          }).then(function (b) { out.push(new File([b], base + " – page " + (i + 1) + ".pdf", { type: "application/pdf" })); });
        })(i);
        return chain.then(function () { return out; });
      });
    }).catch(function () { return [f]; });
  }
  function choisirBon(f) {
    if (!f) return;
    if (f.type === "application/pdf" && !f.__page) {
      decouper(f).then(function (L) {
        L.forEach(function (x) { x.__page = true; });
        FILEN = L.length; FILEQ = L.slice(1); choisirBon(L[0]);
      });
      return;
    }
    if (!/^(application\/pdf|image\/)/.test(f.type)) { $("s-err").textContent = "Format accepté : PDF ou photo."; return; }
    compresser(f).then(function (g) {
      if (g.size > 10 * 1024 * 1024) { $("s-err").textContent = "Fichier trop lourd (10 Mo maximum)."; return; }
      BON = g; $("s-err").textContent = ""; $("s-bon-nom").textContent = g.name + " · " + Math.max(1, Math.round(g.size / 1024)) + " Ko"; $("s-bon-x").hidden = false;
      vueBon(URL.createObjectURL(g), g.type, g.name);
      var rang = FILEN > 1 ? " · bon " + (FILEN - FILEQ.length) + "/" + FILEN : "";
      $("s-bon-nom").textContent = g.name + " · " + Math.max(1, Math.round(g.size / 1024)) + " Ko" + rang;
      $("s-ia").hidden = !IA;
      if (IA) lireAuto();
    });
  }
  /* Un PDF scanné est converti en image (page 1, haute définition) avant lecture : l'IA lit alors exactement ce qu'on voit. */
  function enImage(f) {
    if (f.type !== "application/pdf") return Promise.resolve(f);
    return loadLib("pdf.min.js", "pdfjsLib").then(function (L) {
      if (L.GlobalWorkerOptions && !L.GlobalWorkerOptions.workerSrc) L.GlobalWorkerOptions.workerSrc = libBase() + "pdf.worker.min.js";
      return f.arrayBuffer().then(function (buf) { return L.getDocument({ data: new Uint8Array(buf) }).promise; });
    }).then(function (doc) { return doc.getPage(1); }).then(function (pg) {
      var v0 = pg.getViewport({ scale: 1 }), k = Math.min(3, 2200 / Math.max(v0.width, v0.height)), v = pg.getViewport({ scale: k });
      var c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height);
      var ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      return pg.render({ canvasContext: ctx, viewport: v }).promise.then(function () {
        return new Promise(function (res) { c.toBlob(function (b) { res(new File([b], "bon.jpg", { type: "image/jpeg" })); }, "image/jpeg", 0.88); });
      });
    });
  }
  function lireAuto() {
    var f = BON; if (!f) return;
    var noms = K.articles.map(function (a) { return a.n; }), classes = [].map.call($("s-classe").options, function (o) { return o.value; }).filter(Boolean);
    var bt = $("s-ia"); bt.disabled = true; bt.textContent = "✨ Lecture en cours…"; iaInfo("✨ Lecture du bon en cours… (5 à 15 secondes)");
    var fin = function () { bt.disabled = false; bt.textContent = "✨ Relire automatiquement"; };
    enImage(f).then(function (img) { return b64De(img).then(function (b) { return window.PELB_API("bonLireIA", [b, img.type, noms, classes]); }); }).then(function (r) {
      fin();
      if (BON !== f) return;
      var L = (r && r.bons) || [];
      if (!L.length) { iaInfo("Aucun bon reconnu sur ce fichier : saisissez-le à la main.", "warn"); return; }
      appliquerBon(L[0], L.length);
      var z = $("s-ia-info"); if (z.getBoundingClientRect().top < 0 || z.getBoundingClientRect().top > innerHeight) z.scrollIntoView({ block: "center", behavior: "smooth" });
    }, function (e) { fin(); iaInfo("Lecture automatique impossible : " + esc((e && e.message) || "réessayez") + ". Saisissez le bon à la main.", "warn"); });
  }

  /* ── Lot de bons : un PDF de classe (une page = un bon) ou plusieurs photos, lus en série puis enregistrés d'un coup ── */
  var LOT = [];
  function lotEtat(h, ton) { var e = $("l-etat"); e.innerHTML = h || ""; e.hidden = !h; e.className = "k-ia" + (ton ? " " + ton : ""); }
  function doublon(c) {
    var nom = (c.nom + " " + c.prenom).trim().toLowerCase(), el = c.eleve.trim().toLowerCase();
    return all().filter(function (o) { return isActive(o) && tot(o) === c.tot && ((nom && ((o.nom || "") + " " + (o.prenom || "")).trim().toLowerCase() === nom) || (el && (o.eleve || "").trim().toLowerCase() === el)); }).map(function (o) { return o.ref; });
  }
  function lotCharger(files) {
    files = [].slice.call(files || []); if (!files.length) return;
    LOT = []; $("l-list").innerHTML = ""; $("l-acts").hidden = true; lotEtat("Préparation des bons…");
    Promise.all(files.map(function (f) { return /^image\//.test(f.type) ? compresser(f).then(function (g) { return [g]; }) : decouper(f); })).then(function (LL) {
      [].concat.apply([], LL).forEach(function (f, i) { LOT.push({ i: i, f: f, etat: "attente", url: URL.createObjectURL(f) }); });
      lotRendre(); $("l-acts").hidden = false; lotLire();
    });
  }
  function lotLire() {
    var noms = K.articles.map(function (a) { return a.n; }), classes = [].map.call($("s-classe").options, function (o) { return o.value; }).filter(Boolean);
    var file = LOT.slice(), actifs = 0, fini = 0;
    function suivant() {
      if (!file.length) return; var it = file.shift(); actifs++; it.etat = "lecture"; lotRendre();
      enImage(it.f).then(function (img) { it.img = URL.createObjectURL(img); return b64De(img).then(function (b) { return window.PELB_API("bonLireIA", [b, img.type, noms, classes]); }); }).then(function (r) {
        var L = (r && r.bons) || [];
        if (!L.length) { it.etat = "vide"; it.coche = false; }
        else { it.c = bonVersCommande(L[0]); if (L.length > 1) it.c.doutes.push(L.length + " bons sur cette page : seul le premier est pris"); it.dbl = doublon(it.c); if (it.dbl.length) it.c.doutes.push("doublon possible avec " + it.dbl.join(", ")); it.etat = "pret"; it.coche = !it.dbl.length && !it.c.ecart && it.c.lines.length > 0; }
      }, function (e) { it.etat = "erreur"; it.err = (e && e.message) || "lecture impossible"; it.coche = false; }).then(function () {
        actifs--; fini++; lotRendre(); lotEtat("Lecture : " + fini + " / " + LOT.length + " bons" + (fini === LOT.length ? " — terminé. Vérifiez la liste, puis « Enregistrer les bons cochés »." : "…"), fini === LOT.length ? "ok" : "");
        suivant();
      });
    }
    lotEtat("Lecture : 0 / " + LOT.length + " bons…"); for (var k = 0; k < Math.min(3, LOT.length); k++) suivant();
  }
  function lotRendre() {
    $("l-list").innerHTML = LOT.map(function (it) {
      var c = it.c, h = '<div class="l-row' + (it.etat === "fait" ? " done" : "") + '" data-l="' + it.i + '">' +
        '<a class="l-vig" href="#" data-lv="' + it.i + '" title="Agrandir le bon">' + (it.img || /^image\//.test(it.f.type) ? '<img alt="" src="' + (it.img || it.url) + '">' : '<span>PDF</span>') + "</a><div class=\"l-txt\"><b>Bon " + (it.i + 1) + "</b>";
      if (it.etat === "attente" || it.etat === "lecture") h += ' · <span class="hint" style="margin:0">' + (it.etat === "lecture" ? "lecture en cours…" : "en attente") + "</span>";
      else if (it.etat === "erreur") h += ' · <span class="l-ko">' + esc(it.err) + "</span>";
      else if (it.etat === "vide") h += ' · <span class="l-ko">aucun bon reconnu sur cette page</span>';
      else if (c) {
        h += " · " + esc(((c.nom || "").toUpperCase() + " " + c.prenom).trim() || "Sans nom") + (c.eleve ? " · élève : " + esc(c.eleve) : "") + (c.classe ? " · " + esc(c.classe) : "") + (c.tel ? " · " + esc(c.tel) : "") +
          '<div class="l-art">' + (c.lines.map(function (l) { return l.q + " × " + esc(l.n); }).join(" · ") || "—") + " — <b>" + K.eurUI(c.tot) + "</b> · " + esc(c.st) + "</div>" +
          (c.doutes.length ? '<div class="l-warn">⚠️ ' + c.doutes.map(esc).join(" · ") + "</div>" : "");
        if (it.etat === "fait") h += '<div class="l-ok">✓ Enregistré : ' + esc(it.ref) + (it.pjErr ? " (bon non joint : " + esc(it.pjErr) + ")" : " 📎") + "</div>";
        if (it.etat === "corrige") h += '<div class="l-ok">→ ouvert dans le formulaire pour correction</div>';
      }
      h += '</div><div class="l-act">';
      if (it.etat === "pret") h += '<label><input type="checkbox" data-lc="' + it.i + '"' + (it.coche ? " checked" : "") + "> Enregistrer</label>";
      if (it.etat === "pret" || it.etat === "vide" || it.etat === "erreur") h += '<button type="button" class="btn" data-lf="' + it.i + '">Corriger</button>';
      return h + "</div></div>";
    }).join("");
    var n = LOT.filter(function (it) { return it.etat === "pret" && it.coche; }).length;
    $("l-save").disabled = !n; $("l-save").textContent = n > 1 ? "Enregistrer les " + n + " bons cochés" : n ? "Enregistrer le bon coché" : "Enregistrer les bons cochés";
  }
  function lotCorriger(it) {
    it.etat = "corrige"; lotRendre();
    openForm(null); $("p-lot").hidden = true;
    var f = it.f; f.__page = true; FILEQ = []; FILEN = 0;
    BON = f; $("s-bon-nom").textContent = f.name; $("s-bon-x").hidden = false; vueBon(URL.createObjectURL(f), f.type, f.name);
    $("s-ia").hidden = !IA; if (it.c) appliquerBon({ articles: [], doutes: [] }, 1), (function () { var c = it.c; cart.load(c.lines); picker.draw(); formTotal(); $("s-nom").value = c.nom; $("s-prenom").value = c.prenom; $("s-tel").value = c.tel; $("s-mail").value = c.mail || ""; $("s-eleve").value = c.eleve; if (c.classe) $("s-classe").value = c.classe; if (c.pay) $("s-pay").value = c.pay; $("s-st").value = c.st; $("s-note").value = c.note; iaInfo("Bon " + (it.i + 1) + " du lot : corrigez puis « Enregistrer »." + (c.doutes.length ? "<br>⚠️ À vérifier : " + c.doutes.map(esc).join(" · ") : ""), "warn"); })();
    else lireAuto();
  }
  function lotEnregistrer() {
    var L = LOT.filter(function (it) { return it.etat === "pret" && it.coche; }); if (!L.length) return;
    $("l-save").disabled = true; var n = 0;
    L.reduce(function (p, it) {
      return p.then(function () {
        var c = it.c, o = { ref: newPaperRef(), at: new Date().toISOString(), src: "papier", nom: c.nom, prenom: c.prenom, tel: c.tel, mail: c.mail, eleve: c.eleve, classe: c.classe, pay: c.pay, st: c.st, note: c.note + " · lot", lines: c.lines };
        lotEtat("Enregistrement " + (++n) + " / " + L.length + "…");
        return put(o).then(function (ok) {
          if (!ok) { it.etat = "erreur"; it.err = "non enregistré"; return; }
          it.etat = "fait"; it.ref = o.ref;
          return envoyerBon(o.ref, it.f).then(function (pj) { var x = JSON.parse(JSON.stringify(S.orders[o.ref] || o)); x.pj = pj; return put(x); }, function (e) { it.pjErr = (e && e.message) || "erreur"; });
        }).then(lotRendre);
      });
    }, Promise.resolve()).then(function () { lotEtat("✓ " + L.length + " commande" + (L.length > 1 ? "s" : "") + " enregistrée" + (L.length > 1 ? "s" : "") + " avec leur bon.", "ok"); lotRendre(); });
  }
  function choixOption(id, test) { var o = [].find.call($(id).options, function (x) { return x.value && test(x.value); }); if (o) $(id).value = o.value; return !!o; }
  /* Bon lu par l'IA -> champs d'une commande (articles du catalogue, classe, paiement, statut) + liste des points à vérifier. */
  function bonVersCommande(b) {
    var prix = {}; K.articles.forEach(function (a) { prix[a.n] = a; });
    var lines = (b.articles || []).filter(function (x) { return prix[x.nom] && x.quantite > 0; }).map(function (x) { var a = prix[x.nom]; return { n: a.n, q: x.quantite, p: a.p, u: a.u || 1 }; });
    var opts = function (id) { return [].map.call($(id).options, function (o) { return o.value; }).filter(Boolean); };
    var doutes = (b.doutes || []).slice(), cl = String(b.classe || "").toUpperCase().replace(/\s+/g, ""), classe = "";
    if (cl) {
      var vis = opts("s-classe").filter(function (v) { return v.toUpperCase().replace(/\s+/g, "") === cl || v.toUpperCase().split(/[\/ -]+/).indexOf(cl) >= 0; });
      if (vis.length) { classe = vis[0]; if (vis.length > 1) doutes.push("classe « " + b.classe + " » : plusieurs classes possibles, vérifiez"); }
      else doutes.push("classe écrite « " + b.classe + " » introuvable dans la liste");
    }
    var pays = opts("s-pay"), pay = pays[0] || "";
    if (b.paiement === "especes") pay = pays.filter(function (v) { return /esp/i.test(v); })[0] || pay;
    else if (b.paiement === "cheque") pay = pays.filter(function (v) { return /ch[eè]que/i.test(v); })[0] || pay;
    var stPaye = STATUTS.filter(function (x) { return /pay/i.test(x); })[0];
    var tot = lines.reduce(function (t, l) { return t + l.q * l.p; }, 0), ecrit = parseFloat(String(b.total_ecrit || "").replace(/[^\d,.]/g, "").replace(",", "."));
    var notes = ["Lu automatiquement" + (b.paye ? ", « payé » mentionné sur le bon" : "")], ecart = false;
    if (ecrit && Math.abs(ecrit * 100 - tot) > 1) { ecart = true; notes.push("total écrit " + String(b.total_ecrit).trim() + " ≠ articles " + K.eur(tot)); doutes.push("le total écrit sur le bon (" + b.total_ecrit + ") ne correspond pas aux articles (" + K.eur(tot) + ")"); }
    if (!lines.length) doutes.push("aucun article reconnu");
    return { lines: lines, nom: b.nom || "", prenom: b.prenom || "", tel: b.telephone || "", mail: b.email || "", eleve: b.eleve || "", classe: classe, pay: pay,
      st: b.paye && stPaye ? stPaye : STATUTS[0], note: notes.join(" · "), doutes: doutes, ecart: ecart, tot: tot };
  }
  function appliquerBon(b, nb) {
    var c = bonVersCommande(b), doutes = c.doutes;
    cart.load(c.lines); picker.draw(); formTotal();
    $("s-nom").value = c.nom; $("s-prenom").value = c.prenom; $("s-tel").value = c.tel; $("s-mail").value = c.mail; $("s-eleve").value = c.eleve;
    if (c.classe) $("s-classe").value = c.classe; if (c.pay) $("s-pay").value = c.pay; $("s-st").value = c.st; $("s-note").value = c.note;
    if (nb > 1) doutes.push(nb + " bons détectés sur ce fichier : seul le premier est rempli");
    iaInfo("✨ Formulaire rempli depuis le bon : <b>vérifiez chaque champ, puis « Enregistrer »</b>." + (doutes.length ? '<br>⚠️ À vérifier : ' + doutes.map(esc).join(" · ") : ""), doutes.length ? "warn" : "ok");
  }

  function b64De(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(",")[1] || ""); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  function envoyerBon(ref, f) {
    return b64De(f).then(function (b) { return window.PELB_API("bonJoindre", [ref, f.name, f.type, b]); });
  }
  var BONCACHE = {};
  function lireBon(pj) {
    if (BONCACHE[pj.id]) return Promise.resolve(BONCACHE[pj.id]);
    return window.PELB_API("bonLire", [pj.id]).then(function (r) {
      var bin = atob(r.b64), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      return (BONCACHE[pj.id] = URL.createObjectURL(new Blob([a], { type: r.type || pj.type })));
    });
  }
  function voirBon(o) {
    var m = $("k-bonm"), c = $("k-bonm-c"); $("k-bonm-t").textContent = "Bon de " + (((o.nom || "") + " " + (o.prenom || "")).trim() || o.ref) + " · " + o.ref;
    c.innerHTML = '<p class="hint">Chargement du bon…</p>'; m.hidden = false;
    lireBon(o.pj).then(function (u) {
      c.innerHTML = /^image\//.test(o.pj.type) ? '<img alt="Bon de commande reçu" src="' + u + '">' : '<iframe title="Bon de commande reçu" src="' + u + '"></iframe>';
      var dl = $("k-bonm-dl"); dl.href = u; dl.download = o.ref + " – " + (o.pj.nom || "bon");
    }, function (e) { c.innerHTML = '<p class="err">' + esc((e && e.message) || "Bon introuvable") + "</p>"; });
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
    o.nom = val("s-nom"); o.prenom = val("s-prenom"); o.tel = val("s-tel"); o.mail = val("s-mail"); o.eleve = val("s-eleve"); o.classe = $("s-classe").value; o.pay = $("s-pay").value;
    o.st = $("s-st").value; o.note = val("s-note"); o.lines = lines; delete o.alertes;
    var bon = BON; BON = null;
    put(o).then(function (ok) {
      if (ok) toast("Commande " + o.ref + (old ? " modifiée" : " enregistrée") + (bon ? " · envoi du bon…" : ""));
      if (!ok || !bon || !bonApi()) return;
      envoyerBon(o.ref, bon).then(function (pj) {
        var n = JSON.parse(JSON.stringify(S.orders[o.ref] || o)); n.pj = pj; return put(n).then(function (ok2) { if (ok2) toast("📎 Bon joint à la commande " + o.ref); });
      }, function (e) { toast("Commande enregistrée, mais le bon n’a pas pu être joint : " + ((e && e.message) || "réessayez avec « Modifier »")); });
    });
    if (old) { $("p-saisie").hidden = true; S.editRef = null; vueBon(""); var c = document.querySelector('[data-ref="' + o.ref + '"]'); if (c) c.scrollIntoView({ block: "center" }); return; }
    $("s-nom").value = ""; $("s-prenom").value = ""; $("s-tel").value = ""; $("s-mail").value = ""; $("s-eleve").value = ""; $("s-note").value = ""; $("s-err").textContent = ""; bonReset(null, true);
    cart.clear(); picker.draw(); formTotal();
    if (FILEQ.length) { var nx = FILEQ.shift(); choisirBon(nx); toast("Bon suivant : " + (FILEN - FILEQ.length) + "/" + FILEN); }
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
  /* ── Exports : Excel mis en forme, bon fournisseur PDF, partage ── */
  var XD = { F: "Arial", INK: "FF3A3A3A", SOFT: "FF7F7F7F", CREAM: "FFFBF7EF", LINE: "FFE3DCCB", HEAD: "FFEFE6D2" };
  function libBase() { var s = document.querySelector('script[src*="suivi.js"]'); return new URL("../lib/", s ? s.src : location.href).href; }
  function loadLib(file, glob) {
    return new Promise(function (res, rej) {
      if (window[glob]) return res(window[glob]);
      var s = document.createElement("script"); s.src = libBase() + file;
      s.onload = function () { window[glob] ? res(window[glob]) : rej(new Error(file)); }; s.onerror = function () { rej(new Error(file)); };
      document.head.appendChild(s);
    });
  }
  function logoPng() {
    var u = (window.ACCES && ACCES.logo) || "../logo.png";
    return fetch(new URL(u, location.href).href).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(function () { return null; });
  }
  function dateJour() { return new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); }
  function orgNom() { return "PELB – Parents d’élèves de l’école Louise de Bettignies · Parmain"; }
  function recapData() {
    var act = all().filter(isActive), G = parArticle(act), Cl = parClasse(act);
    return { act: act, G: G, Cl: Cl, total: act.reduce(function (t, o) { return t + tot(o); }, 0), nq: G.reduce(function (t, g) { return t + g.q; }, 0), paid: act.filter(isPaid).reduce(function (t, o) { return t + tot(o); }, 0) };
  }
  function buildXlsx() {
    return Promise.all([loadLib("exceljs.min.js", "ExcelJS"), logoPng()]).then(function (r) {
      var EX = r[0], logo = r[1], R = recapData(), wb = new EX.Workbook(), img = logo ? wb.addImage({ buffer: logo, extension: "png" }) : null;
      wb.creator = "PELB";
      var EUR = '#,##0.00 "€"', thin = { style: "thin", color: { argb: XD.LINE } }, BOX = { top: thin, bottom: thin, left: thin, right: thin };
      function feuille(nom, titre, entetes, lignes, largeurs, formats, totalRow) {
        var ws = wb.addWorksheet(nom, { views: [{ showGridLines: false, state: "frozen", ySplit: 5 }], pageSetup: { orientation: largeurs.length > 6 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
        ws.getColumn(1).width = 2;
        largeurs.forEach(function (w, i) { ws.getColumn(i + 2).width = w; });
        ws.getRow(1).height = 26; ws.getRow(2).height = 16; ws.getRow(3).height = 16;
        /* logo PELB en haut à droite du tableau, titre à gauche */
        if (img !== null) { var tw = 0, lastCol = largeurs.length + 1; largeurs.forEach(function (w) { tw += w; }); ws.addImage(img, { tl: { col: Math.max(lastCol - 1 + 1 - Math.min(1, 9 / largeurs[largeurs.length - 1]), 2), row: 0.1 }, ext: { width: 52, height: 52 } }); }
        var c0 = 2;
        var t = ws.getCell(1, c0); t.value = titre; t.font = { name: XD.F, size: 16, bold: true, color: { argb: XD.INK } };
        var s = ws.getCell(2, c0); s.value = orgNom(); s.font = { name: XD.F, size: 10, color: { argb: XD.SOFT } };
        var d = ws.getCell(3, c0); d.value = K.titre() + " · export du " + dateJour(); d.font = { name: XD.F, size: 10, italic: true, color: { argb: XD.SOFT } };
        var hr = ws.getRow(5); hr.height = 22;
        entetes.forEach(function (h, i) { var c = hr.getCell(i + 2); c.value = h; c.font = { name: XD.F, size: 10, bold: true, color: { argb: XD.INK } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XD.HEAD } }; c.border = BOX; c.alignment = { vertical: "middle", horizontal: formats[i] ? "right" : "left", wrapText: true }; });
        lignes.forEach(function (L, j) {
          var row = ws.getRow(6 + j);
          L.forEach(function (v, i) { var c = row.getCell(i + 2); c.value = v; c.font = { name: XD.F, size: 10, color: { argb: XD.INK } }; c.border = BOX; c.alignment = { vertical: "middle", horizontal: formats[i] ? "right" : "left", wrapText: i === 0 || String(v || "").length > 40 }; if (formats[i] && formats[i] !== "n") c.numFmt = formats[i]; if (j % 2) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XD.CREAM } }; });
        });
        if (totalRow) {
          var tr = ws.getRow(6 + lignes.length); tr.height = 20;
          totalRow.forEach(function (v, i) { var c = tr.getCell(i + 2); c.value = v; c.font = { name: XD.F, size: 11, bold: true, color: { argb: XD.INK } }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: XD.HEAD } }; c.border = { top: { style: "medium", color: { argb: XD.INK } }, bottom: thin, left: thin, right: thin }; c.alignment = { vertical: "middle", horizontal: formats[i] ? "right" : "left" }; if (formats[i] && formats[i] !== "n") c.numFmt = formats[i]; });
        }
        ws.autoFilter = { from: { row: 5, column: 2 }, to: { row: 5, column: 1 + entetes.length } };
        return ws;
      }
      var prix = {}; K.articles.forEach(function (a) { prix[a.n] = a.p; });
      feuille("Bon fournisseur", "À commander au fournisseur", ["Article", "Prix unitaire", "Quantité", "Montant"],
        R.G.map(function (g) { return [g.n, prix[g.n] != null ? prix[g.n] / 100 : null, g.q, g.amt / 100]; }), [46, 14, 11, 14], [0, EUR, "n", EUR],
        ["Total (" + R.act.length + " commandes)", null, R.nq, R.total / 100]);
      feuille("Par classe", "Commandes par " + LCL, [LAB.classe, "Commandes", cap(UNITES), "Total", "Encaissé", "Reste à encaisser"],
        R.Cl.map(function (c) { return [c.c, c.n, c.u, c.tot / 100, c.paid / 100, (c.tot - c.paid) / 100]; }), [22, 13, 12, 14, 14, 18], [0, "n", "n", EUR, EUR, EUR],
        ["Total", R.act.length, R.Cl.reduce(function (t, c) { return t + c.u; }, 0), R.total / 100, R.paid / 100, (R.total - R.paid) / 100]);
      var RC = rowsCommandes(); RC.shift();
      feuille("Commandes", "Détail des commandes", ["N°", "Date", "Origine", "Nom", "Prénom", "Téléphone", LAB.eleve, LAB.classe, "Détail", cap(UNITES), "Total", "Paiement", "Statut", "Remarque"],
        RC, [13, 15, 11, 18, 13, 15, 24, 11, 48, 9, 11, 22, 10, 36], [0, 0, 0, 0, 0, 0, 0, 0, 0, "n", EUR, 0, 0, 0]);
      var RL = rowsLignes(); RL.shift();
      feuille("Lignes", "Une ligne par article commandé", ["N°", "Nom", LAB.eleve, LAB.classe, "Article", "Quantité", "Prix unitaire", "Montant", "Statut"],
        RL, [13, 18, 24, 11, 40, 10, 13, 12, 11], [0, 0, 0, 0, 0, "n", EUR, EUR, 0]);
      return wb.xlsx.writeBuffer();
    }).then(function (buf) { return new File([buf], fileBase() + ".xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }); });
  }
  function buildPdf() {
    return Promise.all([loadLib("pdf-lib.min.js", "PDFLib"), logoPng()]).then(function (r) {
      var P = r[0], logo = r[1], R = recapData(), q = {}, m = {};
      R.G.forEach(function (g) { q[g.n] = g.q; m[g.n] = g.amt; });
      return P.PDFDocument.create().then(function (doc) {
        return Promise.all([doc.embedFont(P.StandardFonts.Helvetica), doc.embedFont(P.StandardFonts.HelveticaBold), doc.embedFont(P.StandardFonts.TimesRomanBold), logo ? doc.embedPng(logo).catch(function () { return null; }) : null]).then(function (f) {
          var H = f[0], HB = f[1], TB = f[2], LG = f[3], pg = doc.addPage([595.28, 841.89]), W = 595.28;
          var ink = P.rgb(0.16, 0.12, 0.1), mute = P.rgb(0.45, 0.42, 0.4), gold = P.rgb(0.72, 0.53, 0.32), line = P.rgb(0.35, 0.32, 0.3);
          var clean = function (s) { return String(s == null ? "" : s).replace(/[‘’]/g, "'").replace(/[^\x20-\x7E -ÿ€–—×Œœ…]/g, ""); };
          var txt = function (s, x, y, o) { o = o || {}; var fo = o.f || H, sz = o.s || 9; s = clean(s); var w = fo.widthOfTextAtSize(s, sz); pg.drawText(s, { x: o.al === "r" ? x - w : o.al === "c" ? x - w / 2 : x, y: y, size: sz, font: fo, color: o.c || ink }); };
          var eur = function (c) { return (c / 100).toFixed(2).replace(".", ",") + " €"; };
          var V0 = C.fournisseur || {}, titre = V0.titre || ("BON DE COMMANDE – " + K.titre()).toUpperCase(), marque = V0.marque || "";
          var hs = titre.split("").join(" ");
          txt(hs, W / 2, 800, { f: HB, s: 9, al: "c" });
          if (marque) txt(marque, W / 2, 772, { f: TB, s: 26, al: "c" });
          [[60, 806], [W - 70, 790], [110, 776], [W - 120, 812]].forEach(function (p) { pg.drawText("*", { x: p[0], y: p[1], size: 14, font: HB, color: gold }); });
          if (LG) { var d = LG.scale(46 / LG.height); pg.drawImage(LG, { x: W - 40 - d.width, y: 758, width: d.width, height: d.height }); }
          pg.drawRectangle({ x: 40, y: 682, width: W - 80, height: 66, borderColor: line, borderWidth: 0.8 });
          txt("Commande groupée passée par : " + orgNom(), 50, 732, { f: HB, s: 9.5 });
          txt("Récapitulatif de " + R.act.length + " commande" + (R.act.length > 1 ? "s" : "") + " (" + R.nq + " " + UNITES + ", commandes annulées exclues)", 50, 716, { s: 9 });
          txt("Vente : " + K.titre() + "   ·   édité le " + dateJour(), 50, 700, { s: 9, c: mute });
          var A = K.articles, half = Math.ceil(A.length / 2), cols = [A.slice(0, half), A.slice(half)], top = 668, rh = Math.min(36, (top - 120) / half), st = [0, 0];
          cols.forEach(function (L, k) {
            var x0 = 40 + k * ((W - 80) / 2 + 4), cw = (W - 80) / 2 - 4, qx = x0 + cw - 82, tx = x0 + cw - 52;
            txt("Qté", qx + 15, top + 4, { f: HB, s: 7.5, al: "c" }); txt("Total TTC", tx + 26, top + 4, { f: HB, s: 7.5, al: "c" });
            L.forEach(function (a, i) {
              var y = top - (i + 1) * rh, qq = q[a.n] || 0, mm = m[a.n] || 0; st[k] += mm;
              pg.drawRectangle({ x: x0, y: y, width: cw - 86, height: rh - 3, borderColor: line, borderWidth: 0.6 });
              pg.drawRectangle({ x: qx, y: y, width: 30, height: rh - 3, borderColor: line, borderWidth: 0.6, color: qq ? P.rgb(0.99, 0.96, 0.9) : undefined });
              pg.drawRectangle({ x: tx, y: y, width: 52, height: rh - 3, borderColor: line, borderWidth: 0.6, color: qq ? P.rgb(0.99, 0.96, 0.9) : undefined });
              var nm = clean(a.n), sz = 9; while (HB.widthOfTextAtSize(nm, sz) > cw - 96 && sz > 6.5) sz -= 0.25;
              txt(nm, x0 + cw - 92, y + rh - 13, { f: HB, s: sz, al: "r" });
              if (a.d) { var dd = clean(a.d), s2 = 6.8; while (H.widthOfTextAtSize(dd, s2) > cw - 96 && s2 > 5) s2 -= 0.2; txt(dd, x0 + cw - 92, y + rh - 22, { s: s2, c: mute, al: "r" }); }
              txt(eur(a.p), x0 + cw - 92, y + 4, { f: HB, s: 8, al: "r" });
              if (qq) { txt(String(qq), qx + 15, y + rh / 2 - 5, { f: HB, s: 11, al: "c" }); txt(eur(mm), tx + 48, y + rh / 2 - 4, { f: HB, s: 8.5, al: "r" }); }
            });
          });
          var yb = top - half * rh - 28, hw = (W - 80) / 2 - 4;
          [0, 1].forEach(function (k) {
            var x0 = 40 + k * (hw + 8);
            pg.drawRectangle({ x: x0, y: yb, width: hw - 58, height: 22, borderColor: line, borderWidth: 0.8 });
            pg.drawRectangle({ x: x0 + hw - 54, y: yb, width: 54, height: 22, borderColor: line, borderWidth: 0.8 });
            txt("SOUS-TOTAL " + (k + 1), x0 + hw - 66, yb + 7, { f: HB, s: 9.5, al: "r" }); txt(eur(st[k]), x0 + hw - 4, yb + 7, { f: HB, s: 9, al: "r" });
          });
          var yt = yb - 30;
          pg.drawRectangle({ x: 40, y: yt, width: W - 80 - 62, height: 24, borderColor: line, borderWidth: 1 });
          pg.drawRectangle({ x: W - 40 - 58, y: yt, width: 58, height: 24, borderColor: line, borderWidth: 1.2, color: P.rgb(0.99, 0.96, 0.9) });
          txt("MONTANT TOTAL DE LA COMMANDE (SOUS-TOTAL 1 + SOUS-TOTAL 2)", 50, yt + 8, { f: HB, s: 10 });
          txt(eur(R.total), W - 44, yt + 8, { f: HB, s: 10, al: "r" });
          txt("Document généré par l'outil PELB à partir des " + R.act.length + " commandes enregistrées. Prix de vente TTC.", W / 2, 30, { s: 7, c: mute, al: "c" });
          return doc.save();
        });
      });
    }).then(function (b) { return new File([b], ("Bon fournisseur " + K.titre()).replace(/[\\/:*?"<>|]/g, "-") + ".pdf", { type: "application/pdf" }); });
  }
  function avecBouton(id, label, fn) {
    var b = $(id); b.disabled = true; b.textContent = "Préparation…";
    return fn().then(function (x) { b.disabled = false; b.textContent = label; return x; }, function (e) { b.disabled = false; b.textContent = label; toast("Échec de la préparation du fichier"); throw e; });
  }
  function exporter() { avecBouton("b-xlsx", "Exporter en Excel (.xlsx)", buildXlsx).then(function (f) { return saveFile(f.name, f); }).then(function () { toast("Fichier Excel prêt"); }, function () {}); }
  function exporterPdf() { avecBouton("b-pdf", "Bon fournisseur (PDF)", buildPdf).then(function (f) { return saveFile(f.name, f); }).then(function () { toast("Bon de commande PDF prêt"); }, function () {}); }
  function texteRecap() {
    var R = recapData();
    return "🍫 " + K.titre() + " – récapitulatif des commandes\n" + R.act.length + " commandes · " + R.nq + " " + UNITES + " · " + K.eur(R.total) + " (encaissé : " + K.eur(R.paid) + ")\n\nÀ commander au fournisseur :\n" +
      R.G.map(function (g) { return "🔹 " + g.q + " × " + g.n + " — " + K.eur(g.amt); }).join("\n") + "\n\nPar " + LCL + " :\n" + R.Cl.map(function (c) { return "• " + c.c + " : " + c.n + " cde" + (c.n > 1 ? "s" : "") + ", " + K.eur(c.tot); }).join("\n");
  }
  /* Partage : les fichiers sont préparés à l'ouverture du menu, pour que le clic sur WhatsApp/SMS/Mail
     déclenche la feuille de partage immédiatement (le navigateur l'exige). */
  var SHAREF = null, SHAREP = null;
  function preparerPartage() {
    SHAREF = null; var bt = [].slice.call(document.querySelectorAll("[data-share]")); bt.forEach(function (b) { b.disabled = true; });
    $("k-share-h").textContent = "Préparation de l’Excel et du PDF…";
    SHAREP = Promise.all([buildXlsx(), buildPdf()]).then(function (F) {
      SHAREF = F; bt.forEach(function (b) { b.disabled = false; });
      $("k-share-h").textContent = "Prêt : choisissez où envoyer l’Excel et le PDF.";
    }, function () { $("k-share-h").textContent = "Préparation impossible, réessayez."; });
  }
  function partager(canal) {
    var F = SHAREF; if (!F) return;
    var t = texteRecap(), titre = K.titre() + " – récapitulatif";
    var lots = [F, F.filter(function (f) { return /pdf$/.test(f.type); })], lot = null;
    if (navigator.canShare) lots.some(function (L) { try { if (navigator.canShare({ files: L })) { lot = L; return true; } } catch (e) {} return false; });
    if (lot) {
      navigator.share({ files: lot, title: titre, text: t }).then(function () { toast(lot.length < F.length ? "PDF partagé (l’Excel n’est pas accepté par ce partage : utilisez « Exporter en Excel »)" : "Partagé"); },
        function (e) { if (e && e.name === "AbortError") return; secours(canal, F, t, titre); });
      return;
    }
    secours(canal, F, t, titre);
  }
  function secours(canal, F, t, titre) {
    F.reduce(function (p, f) { return p.then(function () { return saveFile(f.name, f); }); }, Promise.resolve()).then(function () {
      var u = canal === "wa" ? "https://wa.me/?text=" + encodeURIComponent(t) : canal === "sms" ? "sms:?&body=" + encodeURIComponent(t) : "mailto:?subject=" + encodeURIComponent(titre) + "&body=" + encodeURIComponent(t);
      window.open(u, canal === "wa" ? "_blank" : "_self");
      toast("Excel et PDF téléchargés : joignez-les au message qui s’ouvre");
    });
  }
  function copierTableau() {
    var tsv = rowsCommandes().map(function (r) { return r.map(function (c) { return typeof c === "number" ? String(c).replace(".", ",") : String(c == null ? "" : c).replace(/[\t\n]/g, " "); }).join("\t"); }).join("\n");
    try { navigator.clipboard.writeText(tsv).then(function () { toast("Tableau copié : collez-le dans Excel ou Google Sheets"); }, function () { toast("Copie refusée par le navigateur"); }); } catch (e) { toast("Copie refusée par le navigateur"); }
  }

  /* ── Onglets ── */
  function setTab(t, fromHash) {
    if (["commandes", "recap", "contacts", "tarifs", "aide"].indexOf(t) < 0) t = "commandes";
    S.tab = t;
    ["commandes", "recap", "contacts", "tarifs", "aide"].forEach(function (k) { $("tab-" + k).hidden = k !== t; });
    [].forEach.call(document.querySelectorAll(".tabs button"), function (b) { b.setAttribute("aria-pressed", String(b.dataset.tab === t)); });
    if (t === "recap") renderRecap();
    if (t === "contacts") renderContacts();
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
    $("b-savex").addEventListener("click", function () { $("p-saisie").hidden = true; S.editRef = null; BON = null; vueBon(""); });
    $("s-bon").addEventListener("change", function () { choisirBon(this.files && this.files[0]); });
    $("s-ia").addEventListener("click", lireAuto);
    $("ct-q").addEventListener("input", renderContacts);
    $("ct-xlsx").addEventListener("click", exporterContacts);
    $("ct-list").addEventListener("click", function (ev) { var b = ev.target.closest("[data-lock]"); if (!b) return; var c = window.PELB_CLIENTS[b.dataset.lock]; basculer(b.dataset.lock, !verrouille(c)); });
    $("ct-lock").addEventListener("change", function (ev) { if (ev.target.id !== "ct-acc") return; var on = ev.target.checked;
      window.PELB_API("ecrireLot", [[{ k: "C:clients/_acces", v: { resp: on ? "true" : "" } }]]).then(function () { window.PELB_CLIENTS_ACC = { resp: on ? "true" : "" }; toast(on ? "Base de contacts réservée aux Responsables" : "Base de contacts visible par les organisateurs"); }, function (e) { ev.target.checked = !on; toast(e && e.message || "Échec"); }); });
    $("b-lot").addEventListener("click", function () { var p = $("p-lot"); p.hidden = !p.hidden; if (!p.hidden) { $("p-saisie").hidden = true; $("p-coller").hidden = true; p.scrollIntoView({ block: "start" }); } });
    $("l-file").addEventListener("change", function () { lotCharger(this.files); this.value = ""; });
    $("l-close").addEventListener("click", function () { $("p-lot").hidden = true; });
    $("l-save").addEventListener("click", lotEnregistrer);
    $("l-list").addEventListener("change", function (ev) { var c = ev.target.closest("[data-lc]"); if (!c) return; LOT[+c.dataset.lc].coche = c.checked; lotRendre(); });
    $("l-list").addEventListener("click", function (ev) {
      var f = ev.target.closest("[data-lf]"); if (f) { lotCorriger(LOT[+f.dataset.lf]); return; }
      var v = ev.target.closest("[data-lv]"); if (v) { ev.preventDefault(); var it = LOT[+v.dataset.lv]; var m = $("k-bonm"), c = $("k-bonm-c"); $("k-bonm-t").textContent = "Bon " + (it.i + 1) + " du lot"; c.innerHTML = /^image\//.test(it.f.type) ? '<img alt="" src="' + it.url + '">' : '<iframe title="Bon" src="' + it.url + '"></iframe>'; var dl = $("k-bonm-dl"); dl.href = it.url; dl.download = it.f.name; m.hidden = false; }
    });
    (function verifIA(n) {
      if (!bonApi()) { if (n < 60) setTimeout(function () { verifIA(n + 1); }, 1000); return; }
      window.PELB_API("bonIAEtat", []).then(function (r) { IA = !!(r && r.actif); $("b-lot").hidden = !IA; }, function () {});
    })(0);
    $("s-bon-x").addEventListener("click", function () { FILEQ = []; FILEN = 0; $("s-ia").hidden = true; iaInfo("");  BON = null; $("s-bon").value = ""; $("s-bon-nom").textContent = ""; this.hidden = true; vueBon(""); });
    $("k-bonm-x").addEventListener("click", function () { $("k-bonm").hidden = true; });
    $("k-bonm").addEventListener("click", function (ev) { if (ev.target === this) this.hidden = true; });
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") $("k-bonm").hidden = true; });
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
      else if (b.dataset.act === "bon") voirBon(o);
      else if (b.dataset.act === "conf") { if (o.st === STATUTS[0] && STATUTS[1]) { var n = JSON.parse(JSON.stringify(o)); n.st = STATUTS[1]; setTimeout(function () { put(n); }, 300); } }
      else if (b.dataset.act === "del") {
        if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.classList.add("arm"); b.textContent = "Confirmer ?"; setTimeout(function () { if (b.isConnected) { b.dataset.ok = ""; b.classList.remove("arm"); b.textContent = "Supprimer"; } }, 5000); return; }
        del(o.ref).then(function (ok) { if (ok) toast("Commande " + o.ref + " supprimée"); });
      }
    });
    $("b-xlsx").addEventListener("click", exporter);
    $("b-pdf").addEventListener("click", exporterPdf);
    $("b-share").addEventListener("click", function () { var m = $("k-sharem"); m.hidden = !m.hidden; if (!m.hidden) preparerPartage(); });
    [].forEach.call(document.querySelectorAll("[data-share]"), function (b) { b.addEventListener("click", function () { $("k-sharem").hidden = true; partager(b.dataset.share); }); });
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
