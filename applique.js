/* Applique à la page les réglages d'une vente enregistrés dans l'app (« Modifier cette vente » / « Nouvelle vente »). */
window.PELB_APPLIQUE = function (C, cf) {
  if (!C || !C.vente || !cf || typeof cf !== "object") return;
  var V = C.vente, t = function (x, n) { return String(x == null ? "" : x).replace(/[<>]/g, "").trim().slice(0, n); };
  if (t(cf.titre, 80)) V.titre = t(cf.titre, 80);
  if (t(cf.emoji, 8)) V.emoji = t(cf.emoji, 8);
  if (cf.saison != null) V.saison = t(cf.saison, 20);
  if (t(cf.accroche, 600)) V.accroche = t(cf.accroche, 600);
  if (cf.etiquette != null) V.etiquette = t(cf.etiquette, 80);
  if (cf.limite != null) V.limite = /^\d{4}-\d{2}-\d{2}$/.test(String(cf.limite)) ? cf.limite : "";
  if (/^#[0-9a-fA-F]{6}$/.test(String(cf.couleur || ""))) V.couleur = cf.couleur;
  if (Array.isArray(cf.paiements)) { var p = cf.paiements.map(function (x) { return t(x, 80); }).filter(Boolean).slice(0, 8); if (p.length) C.paiements = p; }
  C.brouillon = t(cf.avert, 300);
  var rt = t(cf.retrait, 200);
  if (rt) {
    C.etapes = (C.etapes || []).map(function (e) { return e.slice(); });
    var j = -1; C.etapes.forEach(function (e, i) { if (/remise|retrait|livraison|distribution/i.test(e[0])) j = i; });
    if (j >= 0) C.etapes[j][1] = rt; else C.etapes.push(["Remise", rt]);
  }
  if (C.dynamique) { C.etapes = C.etapes || []; }
};
