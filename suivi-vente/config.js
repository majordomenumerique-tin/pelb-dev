/* ═══════════════════════════════════════════════════════════════════════════
   RÉGLAGES D'UNE VENTE CRÉÉE DEPUIS L'APP (« Nouvelle vente » / « Créer une vente »)
   Une seule page sert à toutes ces ventes : le code de la vente est dans l'adresse (?v=CODE).
   Le nom, les dates, les paiements et les articles sont lus sur le serveur (réglages de la vente).
   ═══════════════════════════════════════════════════════════════════════════ */
window.KIT_CONFIG = {
  id: "pelb-vente",
  dynamique: true,

  org: {
    nom: "PELB",
    long: "Parents d'élèves de l'école Louise de Bettignies · Parmain",
    logo: "logo.webp"
  },

  vente: {
    titre: "Vente",
    saison: "",
    emoji: "🧾",
    code: (function () { var c = (new URLSearchParams(location.search).get("v") || "").toUpperCase(); return /^[A-Z]{2,6}$/.test(c) ? c : "VTE"; })(),
    accroche: "Une vente de l'association des parents d'élèves. Les bénéfices reviennent à la coopérative scolaire pour financer les projets des classes.",
    etiquette: "",
    limite: "",
    couleur: "#1a2f6e",
    couleur2: "#2b54c8",
    accent: "#ffd23f",
    dessin: "cadeau",
    unite: ["article", "articles"]
  },

  whatsapp: "33626656411",
  organisateur: "l'équipe PELB",
  signature: "Les parents d'élèves de l'école Louise de Bettignies",

  champs: {
    eleve: "Élève (prénom et nom)",
    eleveCourt: "Élève",
    eleveEx: "ex. Léa Martin",
    classeLabel: "Classe",
    classeTous: "Toutes les classes",
    classes: ["PS/MS", "GS/CP", "CP/CE1", "CE2/CM1", "CM1/CM2"]
  },

  paiements: ["Chèque à l'ordre de l'OCCE 2343", "Espèces"],

  catalogue: [],

  etapes: [
    ["Commande", "Choisissez vos articles, remplissez vos coordonnées, puis appuyez sur « Envoyer ma commande » en bas de la page."],
    ["Paiement", "Glissez votre règlement dans une enveloppe au nom de l'enfant avec votre n° de commande, et remettez-la à l'enseignant(e)."],
    ["Remise", "Les articles sont remis à votre enfant à l'école, ou selon ce qu'indique l'équipe."]
  ],
  apres: "Glissez votre règlement dans une enveloppe au nom de l'enfant, notez-y le n° {ref} et remettez-la à l'enseignant(e).",
  pied: "Règlement sous enveloppe au nom de l'enfant avec le n° {ref}, à remettre à l'enseignant(e).",
  rgpd: "Vos nom, prénom, téléphone et le nom de votre enfant servent uniquement à gérer cette vente de l'association des parents d'élèves de l'école Louise de Bettignies. Ils ne sont transmis à personne d'autre et sont effacés après la vente. Pour les consulter ou les faire effacer, écrivez par WhatsApp au {tel}.",

  statuts: ["Reçue", "Confirmée", "Payée", "Remise", "Annulée"],
  statutsPayes: ["Payée", "Remise"],
  statutAnnule: "Annulée",

  liens: { commande: "../vente/" }
};
