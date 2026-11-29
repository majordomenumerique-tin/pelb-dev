/* ═══════════════════════════════════════════════════════════════════════════
   RÉGLAGES DE LA VENTE (config.js) — PELB · Tickets de tombola
   Source : affiche « Tombola de la kermesse » de juin 2026 (1 ticket = 2 €,
   3 tickets = 5 €, 7 tickets = 10 €). Dates et tarifs 2027 à confirmer.
   Le même fichier sert au bon de commande et au fichier de suivi.
   ═══════════════════════════════════════════════════════════════════════════ */
window.KIT_CONFIG = {
  id: "pelb-tombola",

  org: {
    nom: "PELB",
    long: "Parents d'élèves de l'école Louise de Bettignies · Parmain",
    logo: "logo.webp"
  },

  vente: {
    titre: "Tickets de tombola",
    saison: "2027",
    emoji: "🎟️",
    code: "TOM",
    accroche: "La tombola de la fête de l'école : de nombreux lots à gagner, au grattage et au tirage au sort. Tous les bénéfices reviennent à la coopérative scolaire.",
    etiquette: "Tickets en vente jusqu'au mardi 22 juin",
    limite: "2027-06-22",
    couleur: "#6b34b0",
    couleur2: "#2b54c8",
    accent: "#ffd23f",
    dessin: "ticket",
    unite: ["ticket", "tickets"]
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

  catalogue: [
    {
      rayon: "Tickets double chance",
      note: "Chaque ticket participe au grattage et au tirage au sort.",
      articles: [
        { n: "1 ticket", p: 2, u: 1 },
        { n: "Lot de 3 tickets", d: "Au lieu de 6 €", p: 5, u: 3 },
        { n: "Lot de 7 tickets", d: "Au lieu de 14 €", p: 10, u: 7 }
      ]
    }
  ],

  etapes: [
    ["Commande", "Jusqu'au mardi 22 juin 2027, avec le bouton « Envoyer ma commande » en bas de la page, ou auprès de l'enseignant(e) de votre enfant."],
    ["Paiement", "Espèces ou chèque à l'ordre de l'OCCE 2343, sous enveloppe au nom de l'enfant avec votre n° de commande."],
    ["Tickets", "Ils sont remis à votre enfant par son enseignant(e). Gardez-les précieusement, gagnants ou non : ils servent aussi au tirage au sort."],
    ["Tirage", "Le jour de la fête de l'école, samedi 26 juin 2027, après le spectacle des enfants."]
  ],
  apres: "Glissez votre règlement (espèces ou chèque à l'ordre de l'OCCE 2343) dans une enveloppe au nom de l'enfant, notez-y le n° {ref} et remettez-la à l'enseignant(e) : les tickets reviendront dans le cartable.",
  pied: "Règlement sous enveloppe au nom de l'enfant avec le n° {ref}, à remettre à l'enseignant(e).",
  rgpd: "Vos nom, prénom, téléphone et le nom de votre enfant servent uniquement à gérer cette tombola de l'association des parents d'élèves de l'école Louise de Bettignies. Ils ne sont transmis à personne d'autre et sont effacés après la fête de l'école. Pour les consulter ou les faire effacer, écrivez par WhatsApp au {tel}.",

  statuts: ["Reçue", "Confirmée", "Payée", "Remise", "Annulée"],
  statutsPayes: ["Payée", "Remise"],
  statutAnnule: "Annulée",

  liens: { commande: "../tombola/" },

  brouillon: "Page préparée d'après la tombola de juin 2026 : tarifs et dates sont à confirmer avant de diffuser ce lien aux familles."
};
