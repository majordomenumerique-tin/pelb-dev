/* ═══════════════════════════════════════════════════════════════════════════
   KIT « BON DE COMMANDE » — cœur commun aux pages Commande et Suivi
   Ce fichier est identique dans toutes les instances : ne pas le modifier.
   Tout ce qui change d'une vente à l'autre se règle dans config.js.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var C = window.KIT_CONFIG || {};
  var V = C.vente || {};
  /* Responsable de la vente choisi par un organisateur : la page Commande l'écrit elle-même dans son
     index.html (bloc « kit-local ») ; il remplace alors le numéro « whatsapp » de config.js. */
  C.whatsappDefaut = String(C.whatsapp || "").replace(/\D/g, "");
  C.responsable = "";
  try {
    var elLocal = document.getElementById("kit-local"), loc = elLocal ? JSON.parse(elLocal.textContent || "null") : null;
    if (loc && typeof loc === "object") {
      var wl = String(loc.whatsapp || "").replace(/\D/g, "");
      if (/^\d{9,15}$/.test(wl)) { C.whatsapp = wl; C.responsable = String(loc.prenom || "").replace(/[<>]/g, "").trim().slice(0, 40); }
    }
  } catch (e) {}
  var K = (window.KIT = { cfg: C, vente: V, MAXQ: 99 });

  K.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var esc = K.esc;

  /* ── Argent : tout est calculé en centimes (16,20 € → 1620) pour éviter les erreurs d'arrondi ── */
  K.cents = function (p) {
    var n = Number(String(p).replace(/[\s  ]/g, "").replace(",", "."));
    return isFinite(n) ? Math.round(n * 100) : 0;
  };
  K.eur = function (c) {
    var neg = c < 0; c = Math.abs(Math.round(c));
    var e = Math.floor(c / 100), r = c % 100;
    return (neg ? "-" : "") + e + (r ? "," + (r < 10 ? "0" : "") + r : "") + " €";
  };
  K.eurUI = function (c) { return K.eur(c).replace(/\B(?=(\d{3})+(?!\d))/g, " "); };

  /* ── Catalogue (rayons → articles → options) ── */
  K.rayons = (C.catalogue || []).map(function (r, ri) {
    return {
      nom: r.rayon || "", note: r.note || "",
      articles: (r.articles || []).map(function (a, ai) {
        return {
          id: ri + "." + ai, rang: ri * 1000 + ai, n: String(a.n), d: a.d || "", p: K.cents(a.p), u: a.u || 1,
          options: (a.options || []).map(function (o) { return { nom: o.nom, choix: o.choix.slice() }; })
        };
      })
    };
  });
  K.articles = [];
  K.rayons.forEach(function (r) { r.articles.forEach(function (a) { K.articles.push(a); }); });
  K.byId = function (id) { for (var i = 0; i < K.articles.length; i++) if (K.articles[i].id === id) return K.articles[i]; return null; };
  K.label = function (a, sel) { return a.n + (sel && sel.length ? " · " + sel.join(" · ") : ""); };
  /* Retrouve l'article du catalogue à partir du libellé d'une ligne (« T-shirt enfant · Rouge · 5/6 ans »). */
  K.findByLabel = function (label) {
    label = String(label || "").trim();
    var best = null;
    K.articles.forEach(function (a) {
      if (!a.options.length) { if (label === a.n && (!best || a.n.length > best.a.n.length)) best = { a: a, sel: [] }; return; }
      if (label.indexOf(a.n + " · ") !== 0) return;
      var sel = label.slice(a.n.length + 3).split(" · ");
      if (sel.length !== a.options.length) return;
      for (var i = 0; i < sel.length; i++) if (a.options[i].choix.indexOf(sel[i]) < 0) return;
      if (!best || a.n.length > best.a.n.length) best = { a: a, sel: sel };
    });
    return best;
  };
  K.unite = function (n) { var u = V.unite || ["article", "articles"]; return n + " " + (n > 1 ? u[1] : u[0]); };

  /* ── Panier ── */
  function Cart() { this.lines = []; this.seq = 0; }
  Cart.prototype.find = function (key) { for (var i = 0; i < this.lines.length; i++) if (this.lines[i].key === key) return this.lines[i]; return null; };
  Cart.prototype.qOf = function (key) { var l = this.find(key); return l ? l.q : 0; };
  Cart.prototype.add = function (a, sel, dq) {
    sel = sel || [];
    var key = a.id + "|" + sel.join("|"), l = this.find(key);
    if (!l) { l = { key: key, aid: a.id, rang: a.rang, seq: this.seq++, n: K.label(a, sel), v: sel.join(" · "), p: a.p, u: a.u, q: 0 }; this.lines.push(l); }
    return this.setQ(key, l.q + dq);
  };
  Cart.prototype.setQ = function (key, q) {
    var l = this.find(key); if (!l) return 0;
    l.q = Math.max(0, Math.min(K.MAXQ, q | 0));
    if (!l.q) this.lines.splice(this.lines.indexOf(l), 1);
    return l.q;
  };
  Cart.prototype.sorted = function () { return this.lines.slice().sort(function (x, y) { return x.rang - y.rang || x.seq - y.seq; }); };
  Cart.prototype.total = function () { return this.lines.reduce(function (t, l) { return t + l.q * l.p; }, 0); };
  Cart.prototype.count = function () { return this.lines.reduce(function (t, l) { return t + l.q * (l.u || 1); }, 0); };
  Cart.prototype.clear = function () { this.lines = []; };
  Cart.prototype.toLines = function () { return this.sorted().map(function (l) { return { n: l.n, q: l.q, p: l.p, u: l.u || 1 }; }); };
  /* Recharge des lignes enregistrées ({n,q,p,u}). Les libellés inconnus du catalogue sont gardés « hors catalogue ». */
  Cart.prototype.load = function (lines, prixCatalogue) {
    var self = this; this.lines = [];
    (lines || []).forEach(function (l) {
      if (!l || !(l.q > 0)) return;
      var m = K.findByLabel(l.n), q = Math.max(1, Math.min(K.MAXQ, l.q | 0));
      if (m) self.lines.push({ key: m.a.id + "|" + m.sel.join("|"), aid: m.a.id, rang: m.a.rang, seq: self.seq++, n: l.n, v: m.sel.join(" · "), p: prixCatalogue || l.p == null ? m.a.p : l.p, u: prixCatalogue ? m.a.u : (l.u || m.a.u), q: q });
      else if (!prixCatalogue) self.lines.push({ key: "x|" + l.n, aid: "x", rang: 1e9, seq: self.seq++, n: String(l.n), v: "", p: l.p | 0, u: l.u || 1, q: q, hors: true });
    });
  };
  K.Cart = Cart;

  /* ── Sélecteur d'articles (commun au bon de commande et à la saisie d'un bon papier) ── */
  K.picker = function (root, cart, onChange) {
    function step(key, q, name) {
      return '<div class="k-step"><button type="button" data-k="' + esc(key) + '" data-d="-1" aria-label="Retirer : ' + esc(name) + '"' + (q ? "" : " disabled") + '>−</button>' +
        '<output aria-live="polite">' + q + '</output>' +
        '<button type="button" data-k="' + esc(key) + '" data-d="1" aria-label="Ajouter : ' + esc(name) + '">+</button></div>';
    }
    function simple(a) {
      var key = a.id + "|", q = cart.qOf(key);
      return '<div class="k-row' + (q ? " on" : "") + '" data-a="' + a.id + '"><div class="k-info"><div class="k-name">' + esc(a.n) + '</div>' +
        (a.d ? '<div class="k-desc">' + esc(a.d) + '</div>' : "") + '<div class="k-price">' + K.eur(a.p) + '</div></div>' +
        step(key, q, a.n) + '<div class="k-sub">' + (q ? K.eur(q * a.p) : "") + '</div></div>';
    }
    function withOptions(a) {
      var lines = cart.sorted().filter(function (l) { return l.aid === a.id; });
      return '<div class="k-art" data-a="' + a.id + '"><div class="k-arthead"><div class="k-info"><div class="k-name">' + esc(a.n) + '</div>' +
        (a.d ? '<div class="k-desc">' + esc(a.d) + '</div>' : "") + '</div><div class="k-price big">' + K.eur(a.p) + '</div></div>' +
        '<div class="k-choose">' + a.options.map(function (o, i) {
          return '<label class="k-sel"><span>' + esc(o.nom) + '</span><select data-o="' + i + '"><option value="">Choisir</option>' +
            o.choix.map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("") + "</select></label>";
        }).join("") + '<button type="button" class="k-add" data-add="' + a.id + '">Ajouter</button></div>' +
        '<p class="k-err" role="alert"></p>' +
        lines.map(function (l) {
          return '<div class="k-row k-var on"><div class="k-info"><div class="k-name">' + esc(l.v) + '</div></div>' + step(l.key, l.q, l.n) +
            '<div class="k-sub">' + K.eur(l.q * l.p) + '</div></div>';
        }).join("") + '</div>';
    }
    function hors() {
      var lines = cart.lines.filter(function (l) { return l.hors; });
      if (!lines.length) return "";
      return '<section class="k-rayon"><h3>Hors catalogue</h3>' + lines.map(function (l) {
        return '<div class="k-row on" data-a="x"><div class="k-info"><div class="k-name">' + esc(l.n) + '</div><div class="k-price">' + K.eur(l.p) + '</div></div>' +
          step(l.key, l.q, l.n) + '<div class="k-sub">' + K.eur(l.q * l.p) + '</div></div>';
      }).join("") + '</section>';
    }
    function art(a) { return a.options.length ? withOptions(a) : simple(a); }
    function draw() {
      root.innerHTML = K.rayons.map(function (r) {
        return '<section class="k-rayon">' + (r.nom ? "<h3>" + esc(r.nom) + "</h3>" : "") + (r.note ? '<p class="k-note">' + esc(r.note) + "</p>" : "") +
          r.articles.map(art).join("") + "</section>";
      }).join("") + '<div data-hors="1">' + hors() + "</div>";
    }
    function refresh(aid) {
      if (aid === "x") { var h = root.querySelector("[data-hors]"); if (h) h.innerHTML = hors(); return; }
      var a = K.byId(aid), el = root.querySelector('[data-a="' + aid + '"]'); if (!a || !el) return;
      var keep = [].map.call(el.querySelectorAll("select"), function (s) { return s.value; });
      var tmp = document.createElement("div"); tmp.innerHTML = art(a);
      var neu = tmp.firstChild; el.replaceWith(neu);
      [].forEach.call(neu.querySelectorAll("select"), function (s, i) { if (keep[i] != null) s.value = keep[i]; });
    }
    root.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"); if (!b || !root.contains(b)) return;
      if (b.dataset.k != null) {
        var key = b.dataset.k, l = cart.find(key), aid = key.split("|")[0], d = +b.dataset.d;
        if (!l && d > 0 && aid !== "x") cart.add(K.byId(aid), [], 1); else if (l) cart.setQ(key, l.q + d);
        refresh(aid);
        var again = root.querySelector('button[data-k="' + (window.CSS && CSS.escape ? CSS.escape(key) : key) + '"][data-d="' + d + '"]');
        if (again && !again.disabled) again.focus({ preventScroll: true });
        onChange();
      } else if (b.dataset.add) {
        var a = K.byId(b.dataset.add), box = b.closest(".k-art"), sels = box.querySelectorAll("select"), sel = [], miss = null;
        [].forEach.call(sels, function (s, i) { if (!s.value && !miss) miss = a.options[i].nom; sel.push(s.value); });
        if (miss) { box.querySelector(".k-err").textContent = "Choisissez d'abord : " + miss.toLowerCase() + "."; return; }
        cart.add(a, sel, 1);
        refresh(a.id);
        onChange();
      }
    });
    root.addEventListener("change", function (ev) {
      if (ev.target.tagName === "SELECT") { var e = ev.target.closest(".k-art"); if (e) e.querySelector(".k-err").textContent = ""; }
    });
    draw();
    return { draw: draw };
  };

  /* ── Numéro de commande ── */
  K.newRef = function (lettre) {
    var a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = (V.code || "CMD") + "-" + (lettre || "");
    for (var k = 0; k < 4; k++) r += a[Math.floor(Math.random() * a.length)];
    return r;
  };

  /* ── Téléphone ── */
  K.telDigits = function (v) { return String(v || "").replace(/[\s.\-()]/g, ""); };
  K.telOk = function (v) { return /^(\+33|0033|0)[1-9]\d{8}$/.test(K.telDigits(v)); };
  K.telIntl = function (v) { var d = K.telDigits(v); if (!d) return ""; if (d.indexOf("+") === 0) return d.slice(1); if (d.indexOf("00") === 0) return d.slice(2); if (d.charAt(0) === "0") return "33" + d.slice(1); return d; };
  /* Numéro lisible : « 33612345678 » → « 06 12 34 56 78 » (les autres formats restent tels quels, précédés de +) */
  K.telFr = function (v) { var d = K.telIntl(v); if (/^33[1-9]\d{8}$/.test(d)) return ("0" + d.slice(2)).replace(/(\d\d)(?=\d)/g, "$1 "); return d ? "+" + d : ""; };

  /* ── Dates ── */
  K.dateFr = function (iso, opt) { try { return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", opt || { weekday: "long", day: "numeric", month: "long" }); } catch (e) { return iso; } };
  K.passee = function (iso) { if (!iso) return false; var d = new Date(iso + "T23:59:59"); return !isNaN(d) && d < new Date(); };

  /* ── Libellés réglables (config.js > champs) : repris dans le message, le bon et le suivi ── */
  var CH = C.champs || {};
  K.lab = {
    eleve: CH.eleveCourt || "Élève",
    classe: CH.classeLabel || "Classe",
    classeTous: CH.classeTous || ((CH.classeLabel || "Classe") + " : tout"),
    avecEleve: CH.eleve !== false,
    avecClasse: !!(CH.classes && CH.classes.length)
  };
  var cle = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim(); };

  /* ── Message de commande (WhatsApp / SMS) ── */
  K.entete = function () { return (V.emoji || "🧾") + " COMMANDE " + String(V.titre || "").toUpperCase() + (C.org && C.org.nom ? " " + String(C.org.nom).toUpperCase() : ""); };
  K.message = function (o) {
    var one = function (s) { return String(s || "").replace(/\s*\n\s*/g, " ").trim(); };
    var lines = (o.lines || []).filter(function (l) { return l.q > 0; });
    var total = lines.reduce(function (t, l) { return t + l.q * l.p; }, 0);
    var out = [K.entete() + " — " + o.ref];
    lines.forEach(function (l) { out.push("• " + l.q + " × " + l.n + " (" + K.eur(l.p) + ") = " + K.eur(l.q * l.p)); });
    out.push("TOTAL : " + K.eur(total), "");
    out.push("Nom : " + one(o.nom).toUpperCase(), "Prénom : " + one(o.prenom), "Tél : " + one(o.tel));
    if (one(o.eleve)) out.push(K.lab.eleve + " : " + one(o.eleve));
    if (one(o.classe)) out.push(K.lab.classe + " : " + one(o.classe));
    out.push("Paiement : " + one(o.pay));
    if (one(o.note)) out.push("Remarque : " + one(o.note));
    if (C.pied) out.push("", String(C.pied).replace(/\{ref\}/g, o.ref));
    return out.join("\n");
  };

  /* ── Lecture d'un ou plusieurs messages de commande collés (opération inverse de K.message) ── */
  K.parse = function (text) {
    text = String(text || "").replace(/\r/g, "");
    var re = /COMMANDE\s[^\n]*?[—–-]\s*([A-Z]{2,6}-[A-Z0-9]{3,8})\b/g, marks = [], m;
    while ((m = re.exec(text))) marks.push({ i: m.index, ref: m[1] });
    return marks.map(function (mk, idx) {
      var block = text.slice(mk.i, idx + 1 < marks.length ? marks[idx + 1].i : text.length);
      var o = { ref: mk.ref, lines: [], nom: "", prenom: "", tel: "", eleve: "", classe: "", pay: "", note: "", annonce: null, alertes: [] };
      block.split("\n").forEach(function (raw, li) {
        var s = raw.trim(); if (!s || li === 0) return;
        var a = /^[•*\-–]\s*(\d{1,3})\s*[×xX]\s*(.+)\s\((\d+(?:[.,]\d{1,2})?)\s*€\)\s*=/.exec(s);
        if (a) {
          var name = a[2].trim(), cat = K.findByLabel(name);
          o.lines.push({ n: name, q: Math.max(1, Math.min(K.MAXQ, +a[1])), p: K.cents(a[3]), u: cat ? cat.a.u : 1 });
          if (!cat) o.alertes.push("Article hors catalogue : " + name);
          return;
        }
        var t = /^TOTAL\s*:\s*(\d+(?:[.,]\d{1,2})?)/i.exec(s);
        if (t) { o.annonce = K.cents(t[1]); return; }
        var f = /^([^:]{2,40}?)\s*:\s*(.*)$/.exec(s);
        if (f) {
          var k = cle(f[1]), v = f[2].trim();
          if (k === "nom") o.nom = v; else if (k === "prenom") o.prenom = v; else if (k === "tel" || k === "telephone") o.tel = v;
          else if (k === cle(K.lab.eleve) || k === "eleve") o.eleve = v; else if (k === cle(K.lab.classe) || k === "classe") o.classe = v;
          else if (k === "paiement") o.pay = v; else if (k === "remarque") o.note = v;
        }
      });
      var total = o.lines.reduce(function (t2, l) { return t2 + l.q * l.p; }, 0);
      if (!o.lines.length) o.alertes.push("Aucun article lisible dans ce message");
      if (o.annonce != null && o.annonce !== total) o.alertes.push("Le total du message (" + K.eur(o.annonce) + ") ne correspond pas aux lignes (" + K.eur(total) + ")");
      return o;
    });
  };

  /* ── Habillage commun : couleurs de la vente, logo ── */
  K.dress = function () {
    var st = document.documentElement.style;
    if (V.couleur) st.setProperty("--main", V.couleur);
    if (V.couleur2) st.setProperty("--main2", V.couleur2);
    if (V.accent) st.setProperty("--acc", V.accent);
    var logo = document.getElementById("k-logo");
    if (logo && C.org && C.org.logo) { logo.src = C.org.logo; logo.alt = "Logo " + (C.org.nom || ""); logo.hidden = false; }
  };
  K.titre = function () { return (V.titre || "Bon de commande") + (V.saison ? " " + V.saison : ""); };
})();
