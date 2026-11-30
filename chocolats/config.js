/* ═══════════════════════════════════════════════════════════════════════════
   RÉGLAGES DE LA VENTE (config.js) — PELB · Chocolats de Noël
   Source : « Bon de commande Écoles Jeff de Bruges Noël 2026 pour les PARENTS »
   (prix de vente TTC maximum), envoyé dans le groupe PELB le 9 novembre 2026.
   Le même fichier sert au bon de commande et au fichier de suivi.
   Pour la vente suivante : mettre à jour saison, dates et catalogue ci-dessous.
   ═══════════════════════════════════════════════════════════════════════════ */
window.KIT_CONFIG = {
  id: "pelb-chocolats",
  fournisseur: { marque: "Jeff de Bruges", titre: "BON DE COMMANDE NOËL 2026" },

  org: {
    nom: "PELB",
    long: "Parents d'élèves de l'école Louise de Bettignies · Parmain",
    logo: "logo.webp"
  },

  vente: {
    titre: "Chocolats de Noël",
    saison: "2026",
    emoji: "🍫",
    code: "CHO",
    accroche: "Les chocolats Jeff de Bruges de la vente de l'école. Une partie de chaque commande revient à la coopérative scolaire pour financer les projets des classes.",
    etiquette: "Commande avant le mardi 24 novembre",
    limite: "2026-11-24",
    couleur: "#5b3420",
    couleur2: "#2b54c8",
    accent: "#ffd23f",
    dessin: "chocolat",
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
      rayon: "Ballotins",
      articles: [
        { n: "Le Ballotin 250 g", d: "21 chocolats assortis – 21 recettes", p: 16.20 },
        { n: "Le Ballotin 500 g assortis", d: "42 chocolats assortis – 25 recettes", p: 32.40 },
        { n: "Le Ballotin 1 kg", d: "84 chocolats assortis – 25 recettes", p: 64.80 },
        { n: "Le Ballotin 500 g lait", d: "42 chocolats au lait – 13 recettes", p: 32.40 },
        { n: "Le Ballotin 500 g noir", d: "42 chocolats noirs – 14 recettes", p: 32.40 },
        { n: "Le Ballotin 500 g blanc", d: "42 chocolats blancs – 8 recettes", p: 32.40 }
      ]
    },
    {
      rayon: "Boîtes de chocolats",
      articles: [
        { n: "La boîte Palets 250 g", d: "24 palets assortis – 4 recettes", p: 21.90 },
        { n: "La boîte Rochers 250 g", d: "24 rochers assortis – 4 recettes", p: 21.90 },
        { n: "La boîte Manons 240 g", d: "16 Manons assortis – 4 recettes", p: 16.20 },
        { n: "La boîte Dubaï Style 250 g", d: "12 chocolats au lait – 8 chocolats blancs", p: 16.20 },
        { n: "La boîte Divins Desserts 245 g", d: "24 chocolats assortis – 4 recettes", p: 16.20 },
        { n: "La boîte en métal Giandujas 260 g", d: "28 Giandujas assortis – 4 recettes", p: 25.80 },
        { n: "La boîte Truffes de Bruxelles 350 g", d: "30 truffes assorties – 4 recettes", p: 29.50 },
        { n: "Le coffret en métal chocolats 360 g", d: "30 chocolats assortis – 28 recettes", p: 38.90 },
        { n: "La boîte Juliettes 285 g", d: "26 Juliettes assorties – 4 recettes", p: 26.40 },
        { n: "La boîte Gustaves 325 g", d: "24 Gustaves assortis – 4 recettes", p: 24.70 },
        { n: "La boîte Carrés 252 g", d: "56 carrés assortis – 10 recettes", p: 30.00 },
        { n: "La boîte Choco'Pralinés 280 g", d: "4 recettes assorties", p: 20.60 }
      ]
    },
    {
      rayon: "Fruits et confiseries",
      articles: [
        { n: "La boîte Orangettes 260 g", p: 22.20 },
        { n: "La boîte Pâtes de fruits 250 g", d: "5 saveurs assorties", p: 16.25 },
        { n: "Les Marrons glacés en morceaux 250 g", p: 19.25 }
      ]
    },
    {
      rayon: "Pour les enfants et pour Noël",
      articles: [
        { n: "Le sachet de 8 ours en chocolat 96 g", d: "Chocolat au lait, praliné et sucre pétillant", p: 7.60 },
        { n: "La boîte bombes de chocolat chaud 200 g", d: "4 bombes Père Noël – 2 recettes", p: 16.95 },
        { n: "La boule de Noël en métal 64 g", d: "Garnie de Choco'Pralinés et de carrés de chocolat au lait", p: 8.30 },
        { n: "La boîte sujets de Noël 245 g", d: "19 sujets au praliné assortis – 7 recettes", p: 17.90 },
        { n: "La boîte ours en guimauve 375 g", d: "40 ours en guimauve enrobés de chocolat au lait", p: 23.70 },
        { n: "La boîte ours en guimauve caramel 320 g", d: "20 ours en guimauve et cœur caramel enrobés de chocolat au lait", p: 23.70 }
      ]
    },
    {
      rayon: "Emballage",
      articles: [
        { n: "Le sac cadeau", d: "24 × 28 × 11 cm", p: 0.46 }
      ]
    }
  ],

  etapes: [
    ["Commande", "Avant le mardi 24 novembre 2026, avec le bouton « Envoyer ma commande » en bas de la page, ou avec le bon papier remis à l'enseignant(e)."],
    ["Paiement", "Chèque à l'ordre de l'OCCE 2343 ou espèces, sous enveloppe au nom de l'enfant avec votre n° de commande, à remettre à l'enseignant(e)."],
    ["Distribution", "Les commandes sont distribuées dans les classes avant les vacances de Noël."],
    ["Une question ?", "Écrivez sur WhatsApp au {tel}, ou à votre parent référent de classe."]
  ],
  apres: "Glissez votre règlement (chèque à l'ordre de l'OCCE 2343 ou espèces) dans une enveloppe au nom de l'enfant, notez-y le n° {ref} et remettez-la à l'enseignant(e).",
  pied: "Règlement sous enveloppe au nom de l'enfant avec le n° {ref}, à remettre à l'enseignant(e).",
  rgpd: "Vos nom, prénom, téléphone et le nom de votre enfant servent uniquement à gérer cette vente de l'association des parents d'élèves de l'école Louise de Bettignies. Ils ne sont transmis à personne d'autre et sont effacés à la fin de la vente. Pour les consulter ou les faire effacer, écrivez par WhatsApp au {tel}.",

  statuts: ["Reçue", "Confirmée", "Payée", "Remise", "Annulée"],
  statutsPayes: ["Payée", "Remise"],
  statutAnnule: "Annulée",

  liens: { commande: "../chocolats/" }
};
