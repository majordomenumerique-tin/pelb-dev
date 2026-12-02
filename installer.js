/* PELB – « Installer l'application » : icône PELB sur l'écran d'accueil (Android, iPhone) ou le bureau (ordinateur). */
(function () {
  var racine = (document.currentScript && document.currentScript.getAttribute("data-racine")) || "./";
  if ("serviceWorker" in navigator) { try { navigator.serviceWorker.register(racine + "sw.js", { scope: racine }).catch(function () {}); } catch (e) {} }
  var installee = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  if (installee) return;
  var CLE = "pelb-app-masque", nom = (document.currentScript && document.currentScript.getAttribute("data-nom")) || "PELB";
  function masque() { try { var t = +localStorage.getItem(CLE) || 0; return Date.now() - t < 14 * 864e5; } catch (e) { return false; } }
  if (masque()) return;
  var ua = navigator.userAgent || "", ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var invite = null, el = null;
  function css() {
    if (document.getElementById("pelb-app-css")) return;
    var s = document.createElement("style"); s.id = "pelb-app-css";
    s.textContent = "#pelb-app{position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:99998;max-width:460px;margin:0 auto;display:flex;align-items:center;gap:12px;background:#fff;color:#1a2f6e;border-radius:16px;padding:12px 12px 12px 14px;box-shadow:0 10px 30px rgba(15,23,42,.25);font:600 14px/1.35 Nunito,system-ui,Arial,sans-serif}" +
      "#pelb-app img{width:44px;height:44px;border-radius:50%;flex:none}#pelb-app .t{flex:1;min-width:0}#pelb-app .t small{display:block;font-weight:500;color:#475569;font-size:12.5px}" +
      "#pelb-app .ok{flex:none;border:0;border-radius:999px;background:#1a2f6e;color:#fff;font:700 14px Nunito,system-ui,sans-serif;padding:9px 16px;cursor:pointer}" +
      "#pelb-app .x{flex:none;border:0;background:none;color:#64748b;font-size:22px;line-height:1;padding:4px 6px;cursor:pointer}" +
      "html.dev #pelb-app{bottom:calc(46px + env(safe-area-inset-bottom))}";
    document.head.appendChild(s);
  }
  function fermer(memo) { if (el) { el.remove(); el = null; } if (memo) try { localStorage.setItem(CLE, String(Date.now())); } catch (e) {} }
  function montrer(texte, aide, bouton) {
    if (el || !document.body) return; css();
    if (document.getElementById("dev-bandeau")) document.documentElement.classList.add("dev");
    el = document.createElement("div"); el.id = "pelb-app"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Installer l'application " + nom);
    el.innerHTML = '<img alt="" src="' + racine + 'icone-192.png"><div class="t">' + texte + (aide ? "<small>" + aide + "</small>" : "") + "</div>" +
      (bouton ? '<button type="button" class="ok">Installer</button>' : "") + '<button type="button" class="x" aria-label="Fermer">×</button>';
    el.querySelector(".x").onclick = function () { fermer(true); };
    if (bouton) el.querySelector(".ok").onclick = function () {
      if (!invite) return; invite.prompt();
      invite.userChoice.then(function (r) { fermer(r && r.outcome !== "accepted"); invite = null; }, function () { fermer(false); });
    };
    document.body.appendChild(el);
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); invite = e;
    var go = function () { montrer("Installez l’app " + nom, "Ouverture en une touche, depuis l’écran d’accueil ou le bureau.", true); };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
  });
  window.addEventListener("appinstalled", function () { fermer(true); });
  if (ios) {
    var go = function () { setTimeout(function () { montrer("Installez l’app " + nom, "Touchez <b>Partager</b> ⬆️ puis <b>« Sur l’écran d’accueil »</b>.", false); }, 1500); };
    if (document.readyState !== "loading") go(); else document.addEventListener("DOMContentLoaded", go);
  }
})();
