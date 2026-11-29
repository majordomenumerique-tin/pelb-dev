/* ═══════════════════════════════════════════════════════════════════════════
   RÉGLAGES DE LA VENTE (config.js) — PELB · T-shirts et casquettes
   Source : bon de commande « collection 2026 » (version du 3 mai 2026) :
   modèles, tailles, couleurs et prix. Dates 2027 à confirmer.
   Le même fichier sert au bon de commande et au fichier de suivi.
   ═══════════════════════════════════════════════════════════════════════════ */
window.KIT_CONFIG = {
  id: "pelb-tshirts",

  org: {
    nom: "PELB",
    long: "Parents d'élèves de l'école Louise de Bettignies · Parmain",
    logo: "logo.webp"
  },

  vente: {
    titre: "T-shirts et casquettes",
    saison: "2027",
    emoji: "👕",
    code: "TSH",
    accroche: "Portez les couleurs de l'école Louise de Bettignies ! Les articles sont vendus à prix coûtant, pour être accessibles au plus grand nombre.",
    etiquette: "Commande avant le vendredi 16 avril",
    limite: "2027-04-16",
    couleur: "#b3245a",
    couleur2: "#2b54c8",
    accent: "#ffd23f",
    dessin: "tshirt",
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

  catalogue: [
    {
      rayon: "T-shirts enfant",
      note: "Tailles : 3/4 ans (104 cm), 5/6 ans (116 cm), 7/8 ans (128 cm), 9/11 ans (140 cm), 12/13 ans (152 cm).",
      articles: [
        { n: "T-shirt enfant modèle 1", d: "Motif devant", p: 8,
          options: [
            { nom: "Couleur", choix: ["Rouge", "Bleu", "Noir", "Mauve", "Blanc"] },
            { nom: "Taille", choix: ["3/4 ans", "5/6 ans", "7/8 ans", "9/11 ans", "12/13 ans"] }
          ] },
        { n: "T-shirt enfant modèle 2", d: "Motif devant et dos", p: 10,
          options: [
            { nom: "Couleur", choix: ["Rouge", "Bleu", "Noir", "Mauve", "Blanc"] },
            { nom: "Taille", choix: ["3/4 ans", "5/6 ans", "7/8 ans", "9/11 ans", "12/13 ans"] }
          ] }
      ]
    },
    {
      rayon: "Casquettes",
      note: "Casquettes réglables, en deux tailles.",
      articles: [
        { n: "Casquette 3/5 ans", d: "Tour de tête de 48 à 53 cm", p: 8,
          options: [{ nom: "Couleur", choix: ["Rose clair", "Bleu ciel", "Blanc", "Bleu marine"] }] },
        { n: "Casquette 6/12 ans", d: "Tour de tête à partir de 54 cm", p: 8,
          options: [{ nom: "Couleur", choix: ["Rose", "Bleu", "Jaune", "Vert"] }] }
      ]
    },
    {
      rayon: "T-shirts adulte",
      articles: [
        { n: "T-shirt adulte", d: "Motif devant, modèle homme ou femme", p: 12,
          options: [
            { nom: "Modèle", choix: ["Homme", "Femme"] },
            { nom: "Couleur", choix: ["Rouge", "Noir", "Bleu", "Rose", "Blanc"] },
            { nom: "Taille", choix: ["S", "M", "L", "XL", "XXL"] }
          ] }
      ]
    }
  ],

  etapes: [
    ["Commande", "Avant le vendredi 16 avril 2027, avec le bouton « Envoyer ma commande » en bas de la page, ou avec le bon papier remis à la maîtresse."],
    ["Paiement", "Espèces ou chèque à l'ordre de l'OCCE 2343, sous enveloppe au nom de l'enfant avec votre n° de commande, à remettre à la maîtresse."],
    ["Distribution", "Les commandes sont distribuées aux élèves fin mai ou début juin."],
    ["Une question ?", "Écrivez sur WhatsApp au {tel}, ou à votre parent référent de classe."]
  ],
  apres: "Glissez votre règlement (espèces ou chèque à l'ordre de l'OCCE 2343) dans une enveloppe au nom de l'enfant, notez-y le n° {ref} et remettez-la à la maîtresse.",
  pied: "Règlement sous enveloppe au nom de l'enfant avec le n° {ref}, à remettre à la maîtresse.",
  rgpd: "Vos nom, prénom, téléphone et le nom de votre enfant servent uniquement à gérer cette vente de l'association des parents d'élèves de l'école Louise de Bettignies. Ils ne sont transmis à personne d'autre et sont effacés à la fin de la vente. Pour les consulter ou les faire effacer, écrivez par WhatsApp au {tel}.",

  statuts: ["Reçue", "Confirmée", "Payée", "Remise", "Annulée"],
  statutsPayes: ["Payée", "Remise"],
  statutAnnule: "Annulée",

  liens: { commande: "../tshirts/" },

  brouillon: "Page préparée d'après le bon de commande 2026 : modèles, prix et dates sont à confirmer avant de diffuser ce lien aux familles."
};
