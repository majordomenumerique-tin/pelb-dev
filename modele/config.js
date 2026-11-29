/* ═══════════════════════════════════════════════════════════════════════════
   RÉGLAGES DE LA VENTE (config.js)
   ───────────────────────────────────────────────────────────────────────────
   C'est le SEUL fichier à modifier pour créer un nouveau bon de commande et
   son fichier de suivi à partir du Template.

   LE PLUS SIMPLE : demander à Claude « Duplique le Template de bon de commande
   pour la vente de … » en lui donnant les articles, les prix, la date limite
   et le numéro WhatsApp qui reçoit les commandes.

   POUR DUPLIQUER LE TEMPLATE À LA MAIN
   1. Copier tous les fichiers du Template « Bon de commande » dans une nouvelle
      page, et tous ceux du Template « Suivi des commandes » dans une autre.
   2. Remplacer ce fichier config.js (le même dans les deux pages) par les
      réglages de la nouvelle vente. Ne toucher à aucun autre fichier.
   3. Mettre le lien de la page Commande dans « liens.commande » ci-dessous.
   4. Partager la page Commande à tous (lien public) ; inviter seulement les
      organisateurs sur la page Suivi, avec le droit « Peut modifier ».

   À SAVOIR
   - Les prix s'écrivent avec un point : 16.20 pour 16,20 €.
   - Un article sans « options » se commande avec + et − ; un article avec
     « options » (taille, couleur…) demande de choisir avant d'ajouter.
   - « u » = nombre d'unités dans un lot (ex. lot de 3 tickets → u: 3).
   - « code » = 2 à 5 lettres majuscules : c'est le début du n° de commande.
   - {tel} dans un texte = le numéro « whatsapp », écrit 06 12 34 56 78.
   - {ref} dans « apres » et « pied » = le n° de la commande.
   ═══════════════════════════════════════════════════════════════════════════ */
window.KIT_CONFIG = {
  id: "template-vente",                       // identifiant unique de la vente (lettres, chiffres, tirets)

  org: {
    nom: "MON ASSO",                          // nom court, repris dans le message de commande
    long: "Nom complet de l'association",     // affiché en haut du bon de commande
    logo: ""                                  // fichier du logo (ex. "logo.webp"), ou vide
  },

  vente: {
    titre: "Vente exemple",
    saison: "2027",                           // année ou saison affichée après le titre (ou vide)
    emoji: "🎁",
    code: "EXE",                              // n° de commande : EXE-AB12
    accroche: "Deux lignes pour dire ce que l'on vend et à quoi sert l'argent récolté.",
    etiquette: "Commande avant le vendredi 12 mars",
    limite: "2027-03-12",                     // date limite (AAAA-MM-JJ) ; vide = pas de date limite
    couleur: "#1a2f6e",                       // couleur du bandeau (assez foncée pour du texte blanc)
    couleur2: "#2b54c8",                      // couleur des boutons
    accent: "#ffd23f",                        // couleur d'accent (étiquette, repères)
    dessin: "cadeau",                         // illustration : cadeau, chocolat, tshirt ou ticket
    unite: ["article", "articles"]            // singulier, pluriel (ex. ["ticket", "tickets"])
  },

  whatsapp: "",                               // numéro PAR DÉFAUT qui reçoit les commandes, format international sans + ni espaces (ex. "33612345678"). Vide = la famille choisit le destinataire.
                                              // Ensuite, un organisateur choisit le responsable de la vente dans le bandeau « Organisateurs » du bon de commande : son numéro remplace celui-ci.
  organisateur: "l'organisateur de la vente", // comment le désigner dans une phrase
  signature: "L'équipe de l'association",     // signature du message de confirmation

  champs: {
    eleve: "Enfant concerné (prénom et nom)", // libellé du champ ; false = champ masqué
    eleveCourt: "Enfant",                     // le même libellé en un mot (message WhatsApp, suivi, export)
    eleveEx: "ex. Léa Martin",
    classeLabel: "Groupe",                    // classe, équipe, groupe… : sert à trier les commandes pour la distribution
    classeTous: "Tous les groupes",           // première ligne du filtre du suivi
    classes: ["Groupe A", "Groupe B", "Groupe C"]   // liste vide = champ masqué
  },

  paiements: ["Chèque", "Espèces"],

  catalogue: [
    {
      rayon: "Articles simples",
      note: "Un article sans choix : on règle la quantité avec + et −.",
      articles: [
        { n: "Article simple", d: "Description courte de l'article", p: 5 },
        { n: "Autre article", d: "Avec un prix à virgule", p: 12.50 }
      ]
    },
    {
      rayon: "Articles avec choix",
      note: "Taille, couleur, modèle… : on choisit, puis « Ajouter ».",
      articles: [
        { n: "Article à personnaliser", d: "Couleur et taille au choix", p: 8,
          options: [
            { nom: "Couleur", choix: ["Rouge", "Bleu", "Vert"] },
            { nom: "Taille", choix: ["S", "M", "L"] }
          ] }
      ]
    },
    {
      rayon: "Lots",
      note: "Avec « u », le suivi compte les unités (ici, des tickets).",
      articles: [
        { n: "1 ticket", p: 2, u: 1 },
        { n: "Lot de 3 tickets", d: "Au lieu de 6 €", p: 5, u: 3 }
      ]
    }
  ],

  /* « Comment ça se passe » : paires [titre, texte] */
  etapes: [
    ["Commande", "Avant le vendredi 12 mars, avec le bouton « Envoyer ma commande » en bas de la page."],
    ["Paiement", "Chèque ou espèces, sous enveloppe à votre nom avec votre n° de commande."],
    ["Livraison", "Où et quand les commandes sont remises."],
    ["Une question ?", "Écrivez à l'organisateur de la vente."]
  ],
  apres: "Glissez votre règlement dans une enveloppe à votre nom, notez-y le n° {ref} et remettez-la à l'organisateur.",   // affiché après l'envoi ({ref} = n° de commande)
  pied: "Règlement sous enveloppe avec le n° {ref}.",                                                                    // dernière ligne du message WhatsApp
  rgpd: "Vos nom, prénom et téléphone servent uniquement à gérer cette vente. Ils ne sont transmis à personne d'autre et sont effacés à la fin de la vente. Pour les consulter ou les faire effacer, écrivez à l'organisateur de la vente.",

  /* Suivi : statuts d'une commande, dans l'ordre */
  statuts: ["Reçue", "Confirmée", "Payée", "Remise", "Annulée"],
  statutsPayes: ["Payée", "Remise"],          // statuts comptés dans « encaissé »
  statutAnnule: "Annulée",                    // statut exclu des totaux

  liens: { commande: "../modele/" },                    // lien de la page Commande (bouton « Bon de commande » du suivi)

  brouillon: "Ceci est le Template : dupliquez-le et modifiez config.js pour créer une vraie vente."   // bandeau d'avertissement ; supprimer cette ligne pour une vraie vente
};
