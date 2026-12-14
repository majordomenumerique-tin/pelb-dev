/* ═══════════════════════════════════════════════════════════════════════════
   ACCÈS PAR COMPTES — connexion (identifiant + code), rôles, base partagée
   Modèle Le Loft / ASVO. Cette couche s'ajoute à une page écrite pour Claude :
   elle remplace window.claude (base, téléchargements, droits) par le serveur PELB.
   Réglages de la page : window.ACCES = { titre, sous, logo, lire:[préfixes], ns:{collection:préfixe},
   sync:[clés localStorage partagées], barre:"sélecteur où poser le bouton du compte" }.
   Les scripts de la page à lancer après la connexion portent type="text/plain" data-app.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  "use strict";
  var A = window.ACCES || {}, EXEC = window.PELB_EXEC || "";
  var $ = function (i) { return document.getElementById(i); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ls = null; try { ls = window.localStorage; ls.getItem("x"); } catch (x) { ls = null; }
  var lsGet = ls ? ls.getItem.bind(ls) : function () { return null; }, lsSet = ls ? ls.setItem.bind(ls) : function () {}, lsRem = ls ? ls.removeItem.bind(ls) : function () {};
  var T = lsGet("pelbJeton");
  function memJeton(j) { T = j; if (j) lsSet("pelbJeton", j); else lsRem("pelbJeton"); }
  var ME = null, REV = 0, LAST = {}, started = false, mine = {};
  var ROLES = { responsable: "Responsable", organisateur: "Organisateur", lecture: "Consultation", information: "Information (familles)" };
  var INSCR = false, INVIT = (function () { try { return (new URLSearchParams(location.search).get("invit") || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20); } catch (x) { return ""; } })();
  var NS = A.ns || {}, SYNC = A.sync || [], LIRE = A.lire || ["L:", "C:"];
  function pre(c) { return NS[c] || ("C:" + c + "/"); }

  var CSS = "body.locked>*:not(#acc):not(#atoast):not(#dev-bandeau):not(#pelb-app){display:none!important}#acc{display:none}body.locked #acc{display:block;min-height:100vh;padding:32px 16px;background:#f3f5fb;color:#14213f;font:16px/1.5 Nunito,system-ui,sans-serif}" +
    ".acard{max-width:420px;margin:0 auto;background:#fff;border:1px solid #d8deee;border-radius:18px;padding:24px 22px;box-shadow:0 8px 28px rgba(20,33,63,.12)}" +
    ".acard .alogo{display:flex;align-items:center;gap:12px;margin-bottom:14px}.acard .alogo img{width:56px;height:56px;object-fit:contain}.acard h1{font:800 22px Nunito,system-ui,sans-serif;margin:0}.acard h2,.apan h2{font:800 19px Nunito,system-ui,sans-serif;margin:14px 0 4px}" +
    ".acard label,.apan label{display:block;font-weight:700;font-size:14px;margin:12px 0 4px}.acard input,.apan input,.apan select{width:100%;box-sizing:border-box;font:16px Nunito,system-ui,sans-serif;min-height:46px;padding:0 12px;border-radius:10px;border:1px solid #c9d1e6;background:#f6f8fd;color:#14213f}" +
    ".abtn{display:flex;align-items:center;justify-content:center;width:100%;margin-top:14px;min-height:46px;border-radius:12px;border:1px solid #c9d1e6;background:#fff;color:#14213f;font:800 15px Nunito,system-ui,sans-serif;cursor:pointer;text-decoration:none;padding:0 14px;box-sizing:border-box}.abtn.pri{background:#2b54c8;border-color:#2b54c8;color:#fff}.abtn:disabled{opacity:.6}" +
    ".aaide{font-size:13.5px;color:#56617d;margin:10px 0 0}.amsg{margin-top:12px;padding:10px 12px;border-radius:10px;font-weight:700;font-size:14px}.amsg:empty{display:none}.amsg.err{background:#fde7e7;color:#8a1111}.amsg.ok{background:#e3f6ea;color:#11592c}.amsg.info{background:#f0f3fa;color:#56617d}" +
    ".ubtn{margin-left:auto;flex:none;display:inline-flex;align-items:center;gap:6px;border:1px solid #c9d1e6;background:#fff;color:#14213f;border-radius:999px;padding:6px 12px;font:700 14px Nunito,system-ui,sans-serif;min-height:38px;cursor:pointer;white-space:nowrap}.ubtn small{color:#56617d;font-weight:600}.ubtn.flot{position:fixed;right:10px;top:10px;z-index:35;box-shadow:0 3px 10px rgba(0,0,0,.15)}" +
    ".syncb{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:45;background:#14213f;color:#fff;border-radius:999px;padding:10px 16px;font:700 14px Nunito,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);display:flex;gap:10px;align-items:center;white-space:nowrap}.syncb button{background:#ffd23f;color:#14213f;border:0;border-radius:999px;padding:6px 12px;font:800 13px Nunito,system-ui,sans-serif;cursor:pointer}" +
    ".aov{position:fixed;inset:0;z-index:60;background:rgba(10,20,45,.55);display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:24px 12px;font:16px/1.5 Nunito,system-ui,sans-serif}.apan{background:#fff;color:#14213f;border-radius:18px;max-width:620px;width:100%;padding:20px;box-shadow:0 12px 40px rgba(0,0,0,.3)}" +
    ".apan .ahead{display:flex;justify-content:space-between;align-items:center;gap:10px}.apan .ahead h2{margin:0}.apan h3{margin:20px 0 6px;font:800 16px Nunito,system-ui,sans-serif}.alist{display:grid;gap:8px;margin-top:10px}.aitem{border:1px solid #d8deee;border-radius:12px;padding:10px 12px;background:#f6f8fd}.aitem b{font-size:15px}.aitem small{display:block;color:#56617d;font-size:13px;margin-top:2px}.aitem .r{color:#b42318;font-weight:700}" +
    ".aacts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.aacts button{border:1px solid #c9d1e6;background:#fff;color:#14213f;border-radius:999px;padding:5px 12px;font:700 13px Nunito,system-ui,sans-serif;min-height:34px;cursor:pointer}.aacts .dg{color:#b42318;border-color:#e7b4b0}.aacts .arm{background:#b42318;color:#fff}" +
    ".acode{font:800 38px ui-monospace,monospace;letter-spacing:8px;text-align:center;background:#f6f8fd;border:2px dashed #2b54c8;border-radius:12px;padding:12px;margin:10px 0}.ugrid{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}@media(max-width:520px){.ugrid{grid-template-columns:1fr}}" +
    ".roles{font-size:13.5px;color:#56617d;margin:6px 0 0;padding-left:18px}.jl{font-size:13px;border-bottom:1px solid #d8deee;padding:6px 0}.jl small{color:#56617d}" +
    "#atoast{position:fixed;left:50%;transform:translateX(-50%);bottom:70px;z-index:70;background:#14213f;color:#fff;border-radius:12px;padding:10px 16px;font:700 14px Nunito,system-ui,sans-serif;display:none;max-width:90vw}#atoast.on{display:block}" +
    "#uret{flex:none}.top-in>.brand{min-width:0}.top-in>.brand>div{min-width:0;overflow-wrap:anywhere}@media(max-width:400px){.top-in>.brand b{font-size:16px!important;line-height:1.15}}@media(max-width:700px){.ubtn small,.ubtn .unom{display:none}#uret{padding:6px 10px!important;font-size:13px!important}}.ainscr{margin-top:16px;padding:12px;border:1px dashed #b9c4e4;border-radius:12px;background:#f6f8ff}.ainscr .abtn{margin-top:8px}.ainv{margin:12px 0;padding:12px;border-radius:12px;background:#f6f8ff;border:1px solid #d8deee}.ainv h3{margin-top:0}.afam{margin-top:14px}.afam summary{cursor:pointer;font-weight:800;padding:8px 0}a.abtn{display:block;text-align:center;text-decoration:none;box-sizing:border-box}.abtn.wa{background:#1fa855;color:#fff;border-color:#1fa855}";

  function appel(a, args, ok, ko) {
    if (!EXEC) return ko("Le serveur n'est pas encore relié à cette page.");
    var x = new XMLHttpRequest(); x.open("POST", EXEC, true); x.setRequestHeader("Content-Type", "text/plain;charset=utf-8"); x.withCredentials = false;
    x.onload = function () { var o; try { o = JSON.parse(x.responseText); } catch (e) { return ko("Réponse du serveur illisible, réessayez."); } if (o.ok) ok(o.r); else ko(String(o.e).replace(/^Error:\s*/, "")); };
    x.onerror = function () { ko("Connexion au serveur impossible : vérifiez le réseau et réessayez."); };
    x.send(JSON.stringify({ a: a, args: args || [] }));
  }
  function run(fn, args) {
    return new Promise(function (res, rej) {
      appel("api", [T, fn, args || []], res, function (m) {
        if (m.indexOf("SESSION:") >= 0) { memJeton(null); if (started) { toast("Session expirée : reconnexion…"); setTimeout(function () { location.reload(); }, 1200); } else { document.body.classList.add("locked"); ecranConnexion(m.replace(/^.*SESSION:\s*/, "")); } }
        rej(new Error(m));
      });
    });
  }
  window.PELB_APPEL = appel;
  window.PELB_API = function (fn, args) { return run(fn, args); };
  function msg(id, t, k) { var m = $(id); if (m) { m.className = "amsg " + (k || ""); m.textContent = t || ""; } }
  function body(h) { $("abody").innerHTML = h; }
  function toast(t) { var el = $("atoast"); if (!el) return; el.textContent = t; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove("on"); }, 3400); }

  /* ---------- Écrans de connexion ---------- */
  function lancer() {
    var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
    var d = document.createElement("div"); d.id = "acc";
    d.innerHTML = '<div class="acard"><div class="alogo">' + (A.logo ? '<img alt="" src="' + esc(A.logo) + '">' : "") + "<div><h1>" + esc(A.titre || "Accès") + '</h1><p class="aaide" style="margin:0">' + esc(A.sous || "") + '</p></div></div><div id="abody"><p class="aaide">Chargement…</p></div></div>';
    document.body.insertBefore(d, document.body.firstChild);
    var t = document.createElement("div"); t.id = "atoast"; t.setAttribute("role", "status"); document.body.appendChild(t);
    document.body.classList.add("locked");
    /* Déjà connecté : on charge directement les données (un échange de moins avec le serveur). */
    if (T) return demarrer();
    appel("etatAcces", [], function (o) { INSCR = !!o.inscription; if (o.init) return ecranInit(); if (INSCR && INVIT) return ecranInscription(); ecranConnexion(); },
      function (m) { body('<div class="amsg err">' + esc(m) + '</div><button class="abtn pri" onclick="location.reload()">Réessayer</button>'); });
  }
  function ecranConnexion(info) {
    ME = null;
    body("<h2>Connexion</h2>" + (info ? '<div class="amsg err">' + esc(info) + "</div>" : "") + '<label for="li">Identifiant</label><input id="li" autocomplete="username" autocapitalize="none" spellcheck="false"><label for="lc">Code personnel</label><input id="lc" type="password" inputmode="numeric" autocomplete="current-password" maxlength="12"><button class="abtn pri" id="lb">Se connecter</button><div id="lm" class="amsg"></div><p class="aaide">Votre identifiant et votre code vous sont remis par un Responsable de l’association. Code oublié : demandez-lui un nouveau code. Après 5 codes faux, le compte est bloqué 15 minutes.</p>' + (INSCR ? '<div class="ainscr"><b>Parent d’élève ?</b> Créez vous-même votre accès pour suivre les infos de l’association.<button class="abtn" id="lins">Créer mon accès famille</button></div>' : ""));
    if ($("lins")) $("lins").onclick = function () { ecranInscription(); };
    $("lb").onclick = seConnecter; $("lc").onkeydown = function (e) { if (e.key === "Enter") seConnecter(); }; $("li").onkeydown = function (e) { if (e.key === "Enter") $("lc").focus(); };
    setTimeout(function () { try { $("li").focus(); } catch (x) {} }, 50);
  }
  function seConnecter() {
    var b = $("lb"); b.disabled = true; msg("lm", "Vérification…", "info");
    appel("connexion", [$("li").value, $("lc").value], function (o) { memJeton(o.jeton); demarrer(); }, function (m) { b.disabled = false; msg("lm", m, "err"); });
  }
  function ecranInscription() {
    var idAuto = function () { if ($("fi").dataset.t) return; var p = $("fp").value, n = $("fn").value; $("fi").value = (p + (n ? "." + n : "")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.]+/g, "").slice(0, 30); };
    body('<h2>Créer mon accès famille</h2><p class="aaide">Cet accès permet de suivre les infos de l’association : prochains événements, messages, bons de commande. Le code d’invitation figure dans le message reçu de l’association.</p>' +
      '<label for="fv">Code d’invitation</label><input id="fv" autocapitalize="characters" spellcheck="false" value="' + esc(INVIT) + '">' +
      '<div class="ugrid"><div><label for="fp">Prénom</label><input id="fp" autocomplete="given-name"></div><div><label for="fn">Nom</label><input id="fn" autocomplete="family-name"></div></div>' +
      '<label for="fi">Identifiant (à retenir)</label><input id="fi" autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="prenom.nom">' +
      '<label for="fc">Code personnel (6 à 12 chiffres, à retenir)</label><input id="fc" type="password" inputmode="numeric" maxlength="12" autocomplete="new-password"><label for="fc2">Confirmer le code</label><input id="fc2" type="password" inputmode="numeric" maxlength="12" autocomplete="new-password">' +
      '<button class="abtn pri" id="fb">Créer mon accès</button><div id="fm" class="amsg"></div><button class="abtn" id="fx">J’ai déjà un accès : me connecter</button>' +
      '<p class="aaide">Vos prénom et nom servent seulement à l’association pour savoir qui a un accès. Ils ne sont montrés à personne d’autre.</p>');
    $("fp").oninput = idAuto; $("fn").oninput = idAuto; $("fi").oninput = function () { $("fi").dataset.t = "1"; };
    $("fx").onclick = function () { ecranConnexion(); };
    $("fb").onclick = function () {
      if ($("fc").value !== $("fc2").value) return msg("fm", "Les deux codes ne correspondent pas.", "err");
      var b = $("fb"); b.disabled = true; msg("fm", "Création…", "info");
      appel("inscription", [$("fv").value, $("fp").value, $("fn").value, $("fi").value, $("fc").value], function () {
        appel("connexion", [$("fi").value, $("fc").value], function (o) { memJeton(o.jeton); demarrer(); }, function (m) { b.disabled = false; msg("fm", m, "err"); });
      }, function (m) { b.disabled = false; msg("fm", m, "err"); });
    };
    setTimeout(function () { try { $(INVIT ? "fp" : "fv").focus(); } catch (x) {} }, 50);
  }
  function ecranInit() {
    body('<h2>Première installation</h2><p class="aaide">Aucun compte n’existe encore. Créez le compte du premier Responsable ; les autres comptes se créent ensuite depuis l’outil (bouton à votre nom › Comptes et rôles).</p><div class="ugrid"><div><label>Prénom</label><input id="ip"></div><div><label>Nom</label><input id="in"></div></div><label>Identifiant (ex. prenom.nom)</label><input id="ii" autocapitalize="none" spellcheck="false"><label>Code personnel (6 à 12 chiffres)</label><input id="ic" type="password" inputmode="numeric" maxlength="12"><label>Confirmer le code</label><input id="ic2" type="password" inputmode="numeric" maxlength="12"><button class="abtn pri" id="ib">Créer mon compte Responsable</button><div id="im" class="amsg"></div>');
    $("ib").onclick = function () {
      if ($("ic").value !== $("ic2").value) return msg("im", "Les deux codes ne correspondent pas.", "err");
      msg("im", "Création…", "info");
      appel("initialiser", [$("ip").value, $("in").value, $("ii").value, $("ic").value], function () {
        appel("connexion", [$("ii").value, $("ic").value], function (o) { memJeton(o.jeton); demarrer(); }, function (m) { msg("im", m, "err"); });
      }, function (m) { msg("im", m, "err"); });
    };
  }

  /* ---------- Données ---------- */
  var COLL = {}, SUBS = {};
  function collDe(k) { for (var c in COLL) if (k.indexOf(pre(c)) === 0) return c; return null; }
  function ranger(docs) {
    /* répartit les rubriques reçues : collections (base) et clés localStorage partagées */
    var parColl = {}, loc = {};
    Object.keys(NS).forEach(function (c) { parColl[c] = {}; });
    Object.keys(docs).forEach(function (k) {
      var m = /^L:([^:]+)(?::(.*))?$/.exec(k);
      if (m) { if (SYNC.indexOf(m[1]) < 0) return; if (m[2] == null) loc[m[1]] = { tout: docs[k] }; else { loc[m[1]] = loc[m[1]] || { obj: {} }; if (loc[m[1]].obj) loc[m[1]].obj[m[2]] = docs[k]; } return; }
      var c = null; Object.keys(NS).forEach(function (n) { if (k.indexOf(NS[n]) === 0) c = n; });
      if (!c) { var mm = /^C:([a-z]+)\/(.+)$/.exec(k); if (mm) c = mm[1]; }
      if (!c) return;
      parColl[c] = parColl[c] || {}; parColl[c][k.slice(pre(c).length)] = docs[k];
    });
    return { coll: parColl, loc: loc };
  }
  function decoupe(key, raw) {
    /* valeur localStorage → rubriques : un objet simple est découpé par clé, le reste est gardé entier */
    var out = {}, v; try { v = JSON.parse(raw); } catch (x) { return out; }
    if (v && typeof v === "object" && !Array.isArray(v)) Object.keys(v).forEach(function (s) { if (v[s] != null && !/[\s]/.test(s)) out["L:" + key + ":" + s] = v[s]; });
    else if (v != null) out["L:" + key] = v;
    return out;
  }
  function etatLocal() { var out = {}; SYNC.forEach(function (k) { var raw = lsGet(k); if (raw == null) return; var d = decoupe(k, raw); Object.keys(d).forEach(function (x) { out[x] = d[x]; }); }); return out; }

  function demarrer() {
    if (started) return location.reload();
    body('<p class="aaide">Chargement des données…</p>');
    run("lire", [LIRE]).then(function (o) {
      ME = o.moi; REV = o.rev;
      /* Compte famille : il n'a accès qu'à la page des infos. */
      if (ME.role === "information" && A.infos) { location.replace(A.infos); return; }
      Object.keys(o.docs).forEach(function (k) { LAST[k] = JSON.stringify(o.docs[k]); });
      var R = ranger(o.docs); COLL = R.coll;
      /* Modifications faites hors ligne ou non envoyées (marque pelbDirty) : on les garde et on les envoie, au lieu de les écraser */
      var dirty = lsGet("pelbDirty") === "1", garder = {};
      if (dirty && ME.role !== "lecture") { var cur0 = etatLocal(); Object.keys(cur0).forEach(function (k) { if (LAST[k] !== JSON.stringify(cur0[k])) garder[k.split(":")[1]] = 1; }); }
      SYNC.forEach(function (k) { if (garder[k]) return; var l = R.loc[k]; if (!l) lsRem(k); else lsSet(k, JSON.stringify(l.obj || l.tout)); });
      if (!Object.keys(garder).length) lsRem("pelbDirty");
      document.body.classList.remove("locked"); started = true;
      if (Object.keys(garder).length) setTimeout(envoyer, 400);
      if (ME.role === "lecture") document.body.classList.add("ro");
      if (typeof A.avant === "function") { try { A.avant(o.docs, ME); } catch (x) { console.error(x); } }
      [].forEach.call(document.querySelectorAll('script[type="text/plain"][data-app]'), function (s) {
        var n = document.createElement("script"); if (s.dataset.src) { n.src = s.dataset.src; n.async = false; } else n.text = s.textContent; s.parentNode.replaceChild(n, s);
      });
      barreUtilisateur(); setInterval(verifier, 15000);
      try { var sy = sessionStorage.getItem("pelbScroll"); if (sy) { sessionStorage.removeItem("pelbScroll"); setTimeout(function () { window.scrollTo(0, +sy || 0); }, 600); } } catch (x) {}
      document.addEventListener("visibilitychange", function () { if (!document.hidden) verifier(); });
    }).catch(function (e) { if (String(e.message).indexOf("SESSION") < 0 && !ME) body('<div class="amsg err">' + esc(e.message) + '</div><button class="abtn pri" onclick="location.reload()">Réessayer</button>'); });
  }

  /* ---------- Envoi des modifications des clés partagées ---------- */
  var tmr = null, pending = false, sending = false;
  function planifier() { pending = true; lsSet("pelbDirty", "1"); clearTimeout(tmr); tmr = setTimeout(envoyer, 700); }
  function envoyer() {
    if (!started || !ME) return; if (sending) { planifier(); return; } pending = false;
    var cur = etatLocal(), ops = [];
    Object.keys(cur).forEach(function (k) { var s = JSON.stringify(cur[k]); if (LAST[k] !== s) ops.push({ k: k, v: cur[k], s: s }); });
    Object.keys(LAST).forEach(function (k) { if (/^L:/.test(k) && !(k in cur)) ops.push({ k: k, v: null }); });
    if (!ops.length) return;
    if (ME.role === "lecture") { toast("Compte en consultation : vos modifications ne sont pas enregistrées"); return; }
    sending = true; etat("Enregistrement…");
    run("ecrireLot", [ops.map(function (o) { return { k: o.k, v: o.v }; })]).then(function (r) {
      ops.forEach(function (o) { if (o.v == null) delete LAST[o.k]; else LAST[o.k] = o.s; }); REV = r.rev; mine[r.rev] = 1; sending = false; etat("");
      if (!pending) lsRem("pelbDirty");
    }).catch(function (e) { sending = false; etat(""); toast("Non enregistré : " + e.message); });
  }
  if (ls && SYNC.length) {
    var fSet = function (k, v) { lsSet(k, v); if (started && SYNC.indexOf(k) >= 0) planifier(); };
    var fRem = function (k) { lsRem(k); if (started && SYNC.indexOf(k) >= 0) planifier(); };
    try { ls.setItem = fSet; ls.removeItem = fRem; } catch (x) {}
    /* Safari (iPhone, iPad, Mac) ignore le remplacement direct : on intercepte aussi au niveau du prototype */
    if (ls.setItem !== fSet) {
      try {
        var pS = Storage.prototype.setItem, pR = Storage.prototype.removeItem;
        Storage.prototype.setItem = function (k, v) { if (this === ls) return fSet(String(k), String(v)); return pS.call(this, k, v); };
        Storage.prototype.removeItem = function (k) { if (this === ls) return fRem(String(k)); return pR.call(this, k); };
      } catch (x) {}
    }
    /* Filet de sécurité : toute différence entre l'état local et le dernier état envoyé part toutes les 3 s et à la fermeture */
    var verifLocal = function () { if (!started || !ME || sending || pending || ME.role === "lecture") return; var cur = etatLocal(), diff = false;
      Object.keys(cur).forEach(function (k) { if (LAST[k] !== JSON.stringify(cur[k])) diff = true; });
      if (diff) { lsSet("pelbDirty", "1"); envoyer(); } };
    setInterval(verifLocal, 3000);
    document.addEventListener("visibilitychange", function () { if (document.hidden) verifLocal(); });
    window.addEventListener("pagehide", verifLocal);
  }
  window.addEventListener("beforeunload", function (e) { if (pending || sending) { envoyer(); e.preventDefault(); e.returnValue = ""; } });

  /* ---------- Base : même forme que la base d'une page Claude ---------- */
  /* « mien » : identifiant du document que cette page vient d'écrire elle-même (marqué « écriture en cours », comme dans la base Claude) */
  function snap(c, mien) {
    var m = COLL[c] || {};
    var docs = Object.keys(m).map(function (id) { var d = m[id]; return { id: id, metadata: { hasPendingWrites: id === mien, fromCache: false }, data: function () { return JSON.parse(JSON.stringify(d)); } }; });
    return { metadata: { fromCache: false, hasPendingWrites: false }, docs: docs, size: docs.length, empty: !docs.length, forEach: function (f) { docs.forEach(f); },
      docChanges: function () { return docs.map(function (d) { return { type: "modified", doc: d }; }); } };
  }
  function emit(c, mien) { (SUBS[c] || []).forEach(function (f) { try { f(snap(c, mien)); } catch (x) { console.error(x); } }); }
  function errC(m) { var e = new Error(m); e.code = /consultation|réservée|Seuls|Responsable/.test(m) ? "invalid_argument" : "other"; return e; }
  function docRef(c, id) {
    var k = pre(c) + id;
    return {
      set: function (d) {
        if (ME.role === "lecture") return Promise.reject(errC("Compte en consultation"));
        d = JSON.parse(JSON.stringify(d)); etat("Enregistrement…");
        return run("ecrireLot", [[{ k: k, v: d }]]).then(function (r) { COLL[c] = COLL[c] || {}; COLL[c][id] = d; LAST[k] = JSON.stringify(d); REV = r.rev; mine[r.rev] = 1; etat(""); emit(c, id); }).catch(function (e) { etat(""); throw errC(e.message); });
      },
      delete: function () {
        if (ME.role === "lecture") return Promise.reject(errC("Compte en consultation"));
        return run("ecrireLot", [[{ k: k, v: null }]]).then(function (r) { if (COLL[c]) delete COLL[c][id]; delete LAST[k]; REV = r.rev; mine[r.rev] = 1; emit(c); }).catch(function (e) { throw errC(e.message); });
      },
      get: function () { var d = (COLL[c] || {})[id]; return Promise.resolve({ exists: d != null, id: id, data: function () { return d == null ? undefined : JSON.parse(JSON.stringify(d)); } }); }
    };
  }
  var DB = {
    collection: function (c) {
      return {
        onSnapshot: function (cb) { SUBS[c] = SUBS[c] || []; SUBS[c].push(cb); setTimeout(function () { cb(snap(c)); }, 0); return function () { SUBS[c] = (SUBS[c] || []).filter(function (f) { return f !== cb; }); }; },
        doc: function (id) { return docRef(c, String(id)); },
        get: function () { return Promise.resolve(snap(c)); }
      };
    },
    doc: function (p) { var i = String(p).indexOf("/"); return docRef(String(p).slice(0, i), String(p).slice(i + 1)); }
  };
  var DL = { save: function (o) { return new Promise(function (res) { var u = URL.createObjectURL(o.data), a = document.createElement("a"); a.href = u; a.download = o.filename || "fichier"; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(u); a.remove(); res(true); }, 800); }); } };
  var peut = function () { return Promise.resolve(!!ME && ME.role !== "lecture"); };
  window.claude = { use: function (n) { if (n === "db") return Promise.resolve(DB); if (n === "downloads") return Promise.resolve(DL); if (n === "user") return Promise.resolve({ canEdit: peut, can: peut, role: function () { return ME ? ME.role : ""; } }); return Promise.resolve(null); } };

  /* ---------- Mises à jour faites par les autres ---------- */
  var vu = 0;
  function verifier() {
    if (!ME || document.hidden || sending) return;
    run("version").then(function (v) {
      if (!(v.rev > REV) || mine[v.rev]) { if (v.rev > REV) REV = v.rev; return; }
      return run("lire", [LIRE]).then(function (o) {
        var R = ranger(o.docs), change = {}, locChange = false;
        Object.keys(o.docs).forEach(function (k) { var s = JSON.stringify(o.docs[k]); if (LAST[k] !== s) { if (/^L:/.test(k)) locChange = true; else change[k] = 1; } });
        Object.keys(LAST).forEach(function (k) { if (!(k in o.docs)) { if (/^L:/.test(k)) locChange = true; else change[k] = 1; } });
        REV = o.rev;
        if (!pending) {
          var touch = {}; Object.keys(change).forEach(function (k) { Object.keys(R.coll).concat(Object.keys(COLL)).forEach(function (c) { if (k.indexOf(pre(c)) === 0) touch[c] = 1; }); });
          Object.keys(LAST).forEach(function (k) { if (!/^L:/.test(k)) delete LAST[k]; });
          Object.keys(o.docs).forEach(function (k) { if (!/^L:/.test(k)) LAST[k] = JSON.stringify(o.docs[k]); });
          Object.keys(touch).forEach(function (c) { COLL[c] = R.coll[c] || {}; emit(c); });
        }
        var saisie = function () { var a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
        if (locChange && !pending && !sending && !saisie() && !document.querySelector("dialog[open],.modal.open")) {
          var cur1 = etatLocal(), propre = true; Object.keys(cur1).forEach(function (k) { if (LAST[k] !== JSON.stringify(cur1[k])) propre = false; });
          if (propre) { try { sessionStorage.setItem("pelbScroll", String(window.scrollY || 0)); } catch (x) {} location.reload(); return; }
        }
        if (locChange && vu !== v.rev) {
          vu = v.rev; var b = $("syncb"); if (!b) { b = document.createElement("div"); b.id = "syncb"; b.className = "syncb"; document.body.appendChild(b); }
          b.innerHTML = "🔄 Modifié par " + esc(v.par || "un membre") + " <button>Actualiser</button>";
          b.querySelector("button").onclick = function () { if (pending || sending) { envoyer(); setTimeout(function () { location.reload(); }, 1500); } else location.reload(); };
        }
      });
    }).catch(function () {});
  }
  function etat(t) { var u = $("ustat"); if (u) u.textContent = t ? " · " + t : ""; }

  /* ---------- Bouton du compte et menu ---------- */
  /* Responsables et organisateurs : accès direct à la page des familles */
  function equipeInfos() { return ME && (ME.role === "responsable" || ME.role === "organisateur"); }
  function barreUtilisateur() {
    if ($("ubtn")) return; var n = A.barre ? document.querySelector(A.barre) : null;
    var b = document.createElement("button"); b.id = "ubtn"; b.className = "ubtn" + (n ? "" : " flot"); b.type = "button";
    b.innerHTML = '👤 <span class="unom">' + esc(ME.prenom || ME.id) + "</span> <small>" + esc(ROLES[ME.role] || "") + '<span id="ustat"></span></small>'; b.onclick = menu;
    var av = A.avantDe ? document.querySelector(A.avantDe) : null;
    if (av && av.parentNode) { b.style.marginLeft = "0"; av.parentNode.insertBefore(b, av); } else (n || document.body).appendChild(b);
    /* Équipe sur la page des familles : bouton visible pour revenir à l'outil */
    var lien = A.voirApp && ME.role !== "information" ? [A.voirApp, "← Outil PELB"] : A.voirApp && !/\/infos\//.test(location.pathname) ? [A.voirApp.replace(/\/?$/, "/") + "infos/", "← PELB"] : A.voirInfos && equipeInfos() ? [A.voirInfos, "👪 Page des familles"] : null;
    if (lien) {
      var r = document.createElement("a"); r.id = "uret"; r.href = lien[0]; r.textContent = lien[1];
      if (lien[0].indexOf(A.voirApp || "\u0000") === 0) {
        r.style.cssText = "margin-left:auto;background:#fff;color:#1a2f6e;border-radius:999px;padding:7px 14px;font:800 14px Nunito,system-ui,sans-serif;text-decoration:none;white-space:nowrap";
        b.parentNode.insertBefore(r, b); b.style.marginLeft = "8px";
      } else { /* dans l'outil : même style que le bouton du compte, juste avant lui */
        r.className = "ubtn"; r.style.textDecoration = "none"; r.style.marginLeft = b.style.marginLeft === "0" ? "0" : ""; b.parentNode.insertBefore(r, b);
      }
    }
  }
  function ov(h) { fermer(); var o = document.createElement("div"); o.className = "aov"; o.id = "aov"; o.innerHTML = '<div class="apan" role="dialog" aria-modal="true">' + h + "</div>"; o.addEventListener("click", function (e) { if (e.target === o) fermer(); }); document.body.appendChild(o); document.addEventListener("keydown", escF); }
  function escF(e) { if (e.key === "Escape") fermer(); }
  function fermer() { var o = $("aov"); if (o) o.remove(); document.removeEventListener("keydown", escF); }
  function tete(t, ret) { return '<div class="ahead"><h2>' + t + '</h2><div class="aacts" style="margin:0">' + (ret ? '<button data-a="menu">← Retour</button>' : "") + '<button data-a="x" aria-label="Fermer">✕ Fermer</button></div></div>'; }
  function lier() { var p = $("aov"); if (!p) return; [].forEach.call(p.querySelectorAll("[data-a]"), function (b) { b.onclick = function () { var a = b.dataset.a; if (a === "x") fermer(); else if (a === "menu") menu(); else if (a === "comptes") comptes(); else if (a === "code") monCode(); else if (a === "sortir") sortir(); else if (a === "journal") journal(); }; }); }
  function version() { var m = document.querySelector('meta[name="version"]'); if (!m) return ""; var v = m.content, d = v.split(" ")[0].split("-"); return '<p class="aaide" style="margin-top:12px;font-size:12px;opacity:.75">Version du ' + d[2] + "/" + d[1] + "/" + d[0] + " à " + (v.split(" ")[1] || "") + "</p>"; }
  function menu() {
    var R = ME.role === "responsable";
    ov(tete("👤 " + esc(ME.nom)) + '<p class="aaide">Rôle : <b>' + esc(ROLES[ME.role]) + "</b>. " + (ME.role === "information" ? "Vous suivez les infos de l’association." : "Les modifications sont enregistrées pour toute l’équipe.") + "</p>" +
      (equipeInfos() && A.voirInfos ? '<a class="abtn" href="' + esc(A.voirInfos) + '">👪 Voir la page des familles</a>' : "") +
      (ME.role !== "information" && A.voirApp ? '<a class="abtn" href="' + esc(A.voirApp) + '">← Revenir à l’outil PELB</a>' : "") +
      (R ? '<button class="abtn pri" data-a="comptes">👥 Comptes et rôles</button><button class="abtn" data-a="journal">🕘 Journal des modifications</button>' : "") +
      '<button class="abtn" data-a="code">🔑 Changer mon code</button><button class="abtn" data-a="sortir">⎋ Se déconnecter</button>' + version()); lier();
  }
  function sortir() { var j = T; if (pending) envoyer(); memJeton(null); appel("deconnexion", [j], function () { location.reload(); }, function () { location.reload(); }); }
  function monCode() {
    ov(tete("🔑 Changer mon code", 1) + '<label>Code actuel</label><input id="ca" type="password" inputmode="numeric" maxlength="12"><label>Nouveau code (6 à 12 chiffres)</label><input id="cn" type="password" inputmode="numeric" maxlength="12"><label>Confirmer le nouveau code</label><input id="cn2" type="password" inputmode="numeric" maxlength="12"><button class="abtn pri" id="cb">Enregistrer</button><div id="cm" class="amsg"></div>'); lier();
    $("cb").onclick = function () { if ($("cn").value !== $("cn2").value) return msg("cm", "Les deux nouveaux codes ne correspondent pas.", "err"); run("changerMonCode", [$("ca").value, $("cn").value]).then(function (o) { memJeton(o.jeton); $("ca").value = $("cn").value = $("cn2").value = ""; msg("cm", "✓ " + o.msg, "ok"); }).catch(function (e) { msg("cm", e.message, "err"); }); };
  }
  function fmt(d) { if (!d) return "jamais"; var x = new Date(d); return x.toLocaleDateString("fr-FR") + " " + x.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); }
  var CL = [];
  function selRole(id, v) { return '<select id="' + id + '">' + ["organisateur", "lecture", "responsable", "information"].map(function (r) { return '<option value="' + r + '"' + (v === r ? " selected" : "") + ">" + ROLES[r] + "</option>"; }).join("") + "</select>"; }
  /* confirmation en deux appuis (pas de fenêtre du navigateur) */
  function deux(b, fn) { if (b.dataset.ok === "1") return fn(); var t = b.textContent; b.dataset.ok = "1"; b.classList.add("arm"); b.textContent = "Confirmer ?"; setTimeout(function () { if (b.isConnected) { b.dataset.ok = ""; b.classList.remove("arm"); b.textContent = t; } }, 5000); }
  function comptes(info) {
    ov(tete("👥 Comptes et rôles", 1) + '<p class="aaide">Chacun se connecte avec son identifiant et son code personnel, sans compte Google ni compte Claude. Le code n’est affiché qu’une fois : transmettez-le en privé.</p>' + (info && typeof info === "string" ? '<div class="amsg ok">' + esc(info) + "</div>" : "") + '<div class="ainv" id="cinv"><h3>👪 Accès des familles</h3><p class="aaide">Les parents créent eux-mêmes leur accès (rôle Information) avec le code d’invitation ci-dessous. Ils ne voient que les infos publiées : prochains événements, messages destinés aux familles, bons de commande. Laisser vide pour fermer les inscriptions.</p><div class="ugrid"><div><label for="civ">Code d’invitation</label><input id="civ" autocapitalize="characters" spellcheck="false" placeholder="ex. ECOLE2026"></div><div style="align-self:end"><button class="abtn pri" id="cib" style="margin:0">Enregistrer</button></div></div><div id="cim" class="amsg"></div><div id="cil"></div></div>' +
      '<h3>Équipe</h3><div id="clst" class="alist"><div class="aitem">Chargement…</div></div><div id="cfam"></div>' +
      '<h3>Créer un compte</h3><div class="ugrid"><div><label>Prénom</label><input id="up"></div><div><label>Nom</label><input id="un"></div><div><label>Identifiant</label><input id="ui" placeholder="prenom.nom" autocapitalize="none" spellcheck="false"></div><div><label>Rôle</label>' + selRole("ur", "organisateur") + "</div></div>" +
      '<ul class="roles"><li><b>Responsable</b> : tout, y compris les comptes et la modification des coordonnées.</li><li><b>Organisateur</b> : messages, organisation, suivi des commandes ; consulte les coordonnées.</li><li><b>Consultation</b> : lit le calendrier, les messages et les lettres ; ne voit ni les coordonnées ni les commandes.</li><li><b>Information (familles)</b> : voit seulement la page des infos publiées pour les parents.</li></ul><button class="abtn pri" id="ub">Créer le compte</button><div id="um" class="amsg"></div>'); lier();
    $("up").oninput = function () { var p = $("up").value, n = $("un").value; if (!$("ui").dataset.t) $("ui").value = (p + (n ? "." + n : "")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.]+/g, "").slice(0, 30); }; $("un").oninput = $("up").oninput; $("ui").oninput = function () { $("ui").dataset.t = "1"; };
    $("ub").onclick = function () { msg("um", "Création…", "info"); run("compteCreer", [$("up").value, $("un").value, $("ui").value, $("ur").value]).then(afficherCode).catch(function (e) { msg("um", e.message, "err"); }); };
    run("comptesListe").then(function (l) {
      CL = l; var c = $("clst"); if (!c) return;
      var item = function (u, i) { return '<div class="aitem"><b>' + esc((u.p + " " + u.n).trim()) + "</b> — " + esc(ROLES[u.role] || u.role) + (u.actif ? "" : ' <span class="r">· désactivé</span>') + (u.bloque ? ' <span class="r">· bloqué 15 min</span>' : "") + "<small>Identifiant : " + esc(u.id) + " · dernière connexion : " + fmt(u.der) + "</small>" + (u.moi ? "<small>Votre compte</small>" : '<div class="aacts"><button data-m="' + i + '">Modifier</button><button data-n="' + i + '">Redonner un code</button><button data-t="' + i + '">' + (u.actif ? "Désactiver" : "Réactiver") + '</button><button class="dg" data-s="' + i + '">Supprimer</button></div>') + "</div>"; };
      var eq = [], fa = []; l.forEach(function (u, i) { (u.role === "information" ? fa : eq).push(item(u, i)); });
      c.innerHTML = eq.join("");
      $("cfam").innerHTML = '<details class="afam"><summary>👪 Comptes des familles (' + fa.length + ")</summary>" + (fa.join("") || '<p class="aaide">Aucun compte famille pour le moment.</p>') + "</details>";
      c = $("aov") || c;
      [].forEach.call(c.querySelectorAll("[data-m]"), function (b) { b.onclick = function () { modifier(CL[b.dataset.m]); }; });
      [].forEach.call(c.querySelectorAll("[data-n]"), function (b) { b.onclick = function () { deux(b, function () { run("compteNouveauCode", [CL[b.dataset.n].id]).then(afficherCode).catch(function (e) { toast(e.message); }); }); }; });
      [].forEach.call(c.querySelectorAll("[data-t]"), function (b) { b.onclick = function () { var u = CL[b.dataset.t]; deux(b, function () { run("compteModifier", [u.id, u.p, u.n, u.role, !u.actif]).then(comptes).catch(function (e) { toast(e.message); }); }); }; });
      [].forEach.call(c.querySelectorAll("[data-s]"), function (b) { b.onclick = function () { deux(b, function () { run("compteSupprimer", [CL[b.dataset.s].id]).then(comptes).catch(function (e) { toast(e.message); }); }); }; });
    }).catch(function (e) { var c = $("clst"); if (c) c.innerHTML = '<div class="amsg err">' + esc(e.message) + "</div>"; });
    var lienInv = function (code) {
      var u = (A.lienInfos || new URL("infos/", document.baseURI).href) + "?invit=" + encodeURIComponent(code), t = "Bonjour à tous 👋\nPour suivre les infos de l’association (événements, messages, bons de commande), créez votre accès famille ici :\n" + u + "\nCode d’invitation : " + code + "\nVous choisissez vous-même votre identifiant et votre code.";
      $("cil").innerHTML = code ? '<p class="aaide">Lien à partager : <a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u) + '</a></p><div class="aacts"><a class="abtn wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(t) + '">Partager sur WhatsApp</a><a class="abtn" href="sms:?&body=' + encodeURIComponent(t) + '">Partager par SMS</a></div>' : '<p class="aaide">Inscriptions fermées.</p>';
    };
    run("invitationLire").then(function (o) { if (!$("civ")) return; $("civ").value = o.code; lienInv(o.code); }).catch(function () {});
    $("cib").onclick = function () { msg("cim", "Enregistrement…", "info"); run("invitationDefinir", [$("civ").value]).then(function (o) { $("civ").value = o.code; msg("cim", o.code ? "✓ Inscriptions ouvertes avec ce code." : "✓ Inscriptions fermées.", "ok"); lienInv(o.code); }).catch(function (e) { msg("cim", e.message, "err"); }); };
  }
  function modifier(u) {
    ov(tete("Modifier " + esc(u.id), 0) + '<div class="ugrid"><div><label>Prénom</label><input id="mp" value="' + esc(u.p) + '"></div><div><label>Nom</label><input id="mn" value="' + esc(u.n) + '"></div></div><label>Rôle</label>' + selRole("mr", u.role) + '<button class="abtn pri" id="mb">Enregistrer</button><button class="abtn" id="mx">Annuler</button><div id="mm" class="amsg"></div>'); lier();
    $("mx").onclick = function () { comptes(); }; $("mb").onclick = function () { run("compteModifier", [u.id, $("mp").value, $("mn").value, $("mr").value, u.actif]).then(function (r) { comptes("✓ " + r); }).catch(function (e) { msg("mm", e.message, "err"); }); };
  }
  function afficherCode(o) {
    var t = "Bonjour,\nVoici ton accès à l’outil d’organisation " + (A.titre || "") + " :\n" + (A.lien || new URL("./", document.baseURI).href) + "\nIdentifiant : " + o.id + "\nCode : " + o.code + "\nTu pourras changer ce code une fois connecté (bouton à ton nom).";
    ov(tete("Code personnel", 0) + '<div class="amsg ok">' + esc(o.msg) + '</div><p>Code à transmettre à la personne :</p><div class="acode">' + esc(o.code) + '</div><p class="aaide">Ce code ne sera plus affiché. La personne pourra le remplacer par le sien.</p><a class="abtn pri" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(t) + '">Envoyer l’accès par WhatsApp (message privé)</a><button class="abtn" id="ab">Retour aux comptes</button>'); lier(); $("ab").onclick = function () { comptes(); };
  }
  function journal() {
    ov(tete("🕘 Journal des modifications", 1) + '<div id="jl"><p class="aaide">Chargement…</p></div>'); lier();
    run("journalListe").then(function (l) { $("jl").innerHTML = l.map(function (x) { return '<div class="jl"><small>' + fmt(x.d) + " · " + esc(x.q) + "</small><br><b>" + esc(x.a) + "</b> " + esc(x.t) + "</div>"; }).join("") || '<p class="aaide">Rien pour le moment.</p>'; }).catch(function (e) { $("jl").innerHTML = '<div class="amsg err">' + esc(e.message) + "</div>"; });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();
