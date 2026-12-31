// Données fixes du village : lieux, activités, besoins, tempéraments.
const LARG = 1240, HAUT = 820;
const RUES = [345, 570, 785];            // y des trois rues
const RUELLES = [238, 690, 1010];        // x des ruelles qui les relient

// h : heures d'ouverture [début, fin[ (absent = toujours ouvert ; fin > 24 = après minuit)
const LIEUX = {
  maison0:   { nom: "Maison 1", x: 120, r: 0 },
  ecole:     { f: 1, nom: "École", x: 365, r: 0, h: [8, 21] },
  hopital:   { nom: "Hôpital", x: 860, r: 0 },
  maison1:   { nom: "Maison 2", x: 1125, r: 0 },
  echoppe:   { f: 1, nom: "Échoppe du boulanger", x: 125, r: 1, h: [7, 21] },
  bar:       { nom: "Bar du Merle", x: 370, r: 1, h: [11, 26] },
  place:     { f: 1, nom: "Place de la fontaine", x: 570, r: 1 },
  magasin:   { nom: "Magasin général", x: 850, r: 1, h: [8, 20] },
  pharmacie: { f: 1, nom: "Pharmacie", x: 1125, r: 1, h: [8, 20] },
  maison2:   { nom: "Maison 3", x: 120, r: 2 },
  parc:      { nom: "Parc de l'étang", x: 465, r: 2 },
  pre:       { nom: "Grand Pré", x: 655, r: 2 },
  biblio:    { f: 1, nom: "Bibliothèque", x: 850, r: 2, h: [9, 21] },
  maison3:   { nom: "Maison 4", x: 1125, r: 2 },
};

// inv : une valeur haute est mauvaise. v : variation naturelle par heure de village.
const BESOINS = {
  faim:       { nom: "Faim", inv: true, v: 5 },
  sante:      { nom: "Santé", v: 0.6 },
  sommeil:    { nom: "Sommeil", v: -5 },
  relations:  { nom: "Relations", v: -2.2 },
  sentiments: { nom: "Sentiments", v: -1.6 },
  education:  { nom: "Éducation", v: -0.5 },
  bonheur:    { nom: "Bonheur", v: -1.3 },
  stress:     { nom: "Stress", inv: true, v: 1.2 },
};

// l : lieux possibles ("chez" = son logis, "autrui" = logis des autres, "poste" = son lieu de travail)
// e : effets par heure de village ; c : coût en pièces pour une demi-heure ; g : gain par heure
const ACTES = {
  dormir:    { nom: "dort", inf: "dormir", l: "chez", e: { sommeil: 16, stress: -5, sante: 1.5, faim: -2 } },
  cuisiner:  { nom: "cuisine et mange chez soi", inf: "cuisiner et manger un repas simple", l: "chez", c: 4, e: { faim: -80, bonheur: 4 } },
  repos:     { nom: "se repose", inf: "se reposer au calme", l: "chez", e: { stress: -14, sommeil: 3, bonheur: 3, sante: 2 } },
  ecrire:    { nom: "écrit", inf: "écrire (journal, chanson, conte, tract, recette…)", l: "chez", e: { sentiments: 12, stress: -6 } },
  visite:    { nom: "rend visite", inf: "rendre visite à", l: "autrui", e: { relations: 8, sentiments: 6 } },
  travailler:{ nom: "travaille", inf: "travailler", l: "poste", g: 18, e: { stress: 7, sommeil: -2, education: 1 } },
  manger:    { nom: "mange un plat chaud", inf: "manger un plat chaud", l: ["echoppe"], c: 8, e: { faim: -115, bonheur: 10 } },
  achats:    { nom: "fait des achats", inf: "s'offrir ou chercher un petit objet", l: ["magasin"], c: 12, e: { bonheur: 20, stress: -4 } },
  verre:     { nom: "boit un verre", inf: "boire un verre et bavarder", l: ["bar"], c: 6, e: { relations: 12, stress: -16, sante: -3, bonheur: 8 } },
  soins:     { nom: "se fait soigner", inf: "se faire soigner", l: ["hopital"], c: 10, soin: 2, e: { sante: 34, stress: -4 } },
  remede:    { nom: "achète un remède", inf: "acheter un remède", l: ["pharmacie"], c: 8, soin: 1, e: { sante: 14 } },
  cours:     { nom: "suit un cours", inf: "suivre un cours pour adultes", l: ["ecole"], c: 3, e: { education: 18, stress: 3, sommeil: -2 } },
  lire:      { nom: "lit", inf: "lire une œuvre du village ou étudier", l: ["biblio"], e: { education: 11, stress: -8 } },
  promener:  { nom: "se promène", inf: "se promener au bord de l'étang", l: ["parc"], e: { stress: -15, bonheur: 8, sante: 3 } },
  courir:    { nom: "fait de l'exercice", inf: "courir, faire de l'exercice", l: ["parc"], e: { sante: 10, stress: -8, sommeil: -5, faim: 6 } },
  voir:      { nom: "est venu parler", inf: "aller trouver quelqu'un", l: [], e: { relations: 8, sentiments: 3, bonheur: 2 } },
  flaner:    { nom: "flâne", inf: "flâner et guetter une rencontre", l: ["place", "pre"], e: { relations: 7, bonheur: 5, stress: -4 } },
};

ACTES.fete = { nom: "fait la fête", inf: "participer à la fête", l: [], e: { relations: 16, bonheur: 18, stress: -12, sommeil: -3 } };
ACTES.ensemble = { nom: "tient un rendez-vous", inf: "tenir un rendez-vous", l: [], e: { relations: 12, bonheur: 6, sentiments: 4 } };
ACTES.objet = { nom: "profite d'une nouveauté", inf: "profiter d'une nouveauté", l: [], e: {} };
const DEHORS = ["place", "parc", "pre"];              // tout le reste a un intérieur

const TRAITS = {
  sociable: ["solitaire", "sociable"], calme: ["impulsif", "posé"], generosite: ["intéressé", "généreux"],
  curiosite: ["routinier", "curieux"], ambition: ["insouciant", "ambitieux"], franchise: ["secret", "franc"],
};
const METIERS = [
  { nom: ["boulangère", "boulanger"], l: "echoppe" }, { nom: ["barmaid", "barman"], l: "bar" },
  { nom: ["institutrice", "instituteur"], l: "ecole" }, { nom: ["infirmière", "infirmier"], l: "hopital" },
  { nom: ["marchande", "marchand"], l: "magasin" }, { nom: ["pharmacienne", "pharmacien"], l: "pharmacie" },
  { nom: ["bibliothécaire", "bibliothécaire"], l: "biblio" }, { nom: ["jardinière", "jardinier"], l: "parc" },
];
const NOMS = [["Zélie", "Maud", "Inès", "Fantine", "Rosalie", "Aïcha", "Colombe", "Perrine"], ["Anselme", "Tibo", "Marceau", "Idriss", "Gaspard", "Lubin", "Octave", "Malo"]];
const REVES = ["ouvrir un théâtre sur la place", "écrire un livre que tout le village lira", "devenir l'âme de la vie du village", "tomber amoureux pour de bon", "amasser de quoi partir en voyage", "réparer une vieille injustice", "devenir la personne la plus savante du village", "se faire enfin un ami sincère", "organiser une grande fête annuelle", "vaincre sa peur du regard des autres"];
const MANIES = ["parle à ses plantes", "collectionne les boutons", "ne supporte pas le retard", "rit de ses propres blagues", "cite des proverbes inventés", "note tout dans un carnet", "se méfie des corbeaux", "fredonne quand quelque chose l'inquiète", "exagère toutes ses histoires", "retient toutes les dates"];
const TEINTES = ["#d8412f", "#1f7f8c", "#e09a16", "#7a4bb0", "#3f8f4a", "#c2497f", "#3b62b5", "#8a5a35"];
const METEOS = { soleil: "Grand soleil", nuages: "Nuageux", pluie: "Pluie", orage: "Orage", neige: "Neige", brouillard: "Brouillard" };
const REGLES = {
  faim: "Vitesse de la faim", fatigue: "Vitesse de la fatigue", stress: "Vitesse du stress",
  prix: "Prix", salaires: "Salaires",
};

// Garde-robe : chaque habitant compose sa tenue à partir de ces pièces et de couleurs libres.
const GARDE_ROBE = {
  haut: ["pull", "chemise", "veste", "robe", "salopette", "manteau"], motif: ["uni", "rayures", "pois", "carreaux"], bas: ["pantalon", "jupe", "short"],
  coupe: ["court", "long", "carre", "chignon", "crete", "couettes", "boucles", "chauve"], barbe: ["aucune", "moustache", "barbe"],
  chapeau: ["aucun", "paille", "bonnet", "beret", "casquette", "melon", "fleurs"], accessoire: ["aucun", "lunettes", "echarpe", "cape", "sac", "noeud"],
};
const COULEURS = ["couleur", "couleur2", "couleurBas", "couleurCheveux", "couleurChapeau", "couleurAccessoire"];
const MOTS = { carre: "carré", crete: "crête", beret: "béret", paille: "chapeau de paille", melon: "chapeau melon", fleurs: "couronne de fleurs", echarpe: "écharpe", noeud: "nœud", couettes: "couettes", court: "cheveux courts", long: "cheveux longs", chignon: "chignon", boucles: "boucles", chauve: "crâne rasé" };

// Emplacements libres où Maître Corvin peut bâtir. t : taille maximale (rayon), l : lieu d'où les habitants en profitent.
const EMPLACEMENTS = {
  cour_ecole: { x: 503, y: 292, t: 1.7, l: "ecole" }, jardin_hopital: { x: 742, y: 292, t: 1.5, l: "hopital" }, parc_ouest: { x: 298, y: 738, t: 1.7, l: "parc" }, parc_est: { x: 642, y: 738, t: 1.6, l: "parc" },
  pre_1: { x: 190, y: 868, t: 3, l: "pre" }, pre_2: { x: 410, y: 876, t: 3, l: "pre" }, pre_3: { x: 640, y: 880, t: 3.4, l: "pre" }, pre_4: { x: 860, y: 876, t: 3, l: "pre" }, pre_5: { x: 1070, y: 868, t: 3, l: "pre" },
};
const FORMES = ["boite", "cylindre", "cone", "sphere", "pyramide", "tore"];
const SOLS = { herbe: ["#7cbf63", ["#4f9e4d", "#3f8f4a", "#6fb253", "#2f7d57", "#d98032"]], printemps: ["#8ccf62", ["#f2a7c3", "#6fb253", "#f7c9dc", "#4f9e4d", "#fff0f5"]], automne: ["#b9a552", ["#d98032", "#c4452f", "#e0a530", "#a8662f", "#8f9a3f"]], neige: ["#eef4f7", ["#dfeaf0", "#4d7f6a", "#cfdfe8", "#3d6f5c", "#f7fbfd"]], cendre: ["#77707c", ["#5b5560", "#6a5a5f", "#4b4650", "#7d6b62", "#8a4a3a"]] };
const CADRAGES = { large: [.72, 44, 1.5], moyen: [.66, 14, 1.6], gros_plan: [.2, 5.4, 2.4], plongee: [1.3, 26, 1], contre_plongee: [.03, 5.2, 2.6], orbite: [.62, 19, 1.8, .16], travelling: [.6, 16, 1.8, .05] };
const EFFETS = ["aucun", "sepia", "noir_et_blanc", "reve", "tension", "fete", "feu_artifice", "petales", "etincelles", "brume", "eclipse"];

// Ce que chacun désire en secret et qui peut le mettre en travers des autres.
const INTERETS = ["veut que le Grand Pré reste vide et sauvage", "veut bâtir partout et laisser sa marque", "veut s'enrichir, quitte à faire monter les prix", "voudrait que tout soit gratuit et partagé", "veut commander, sans l'avouer", "ne supporte aucune règle", "veut de l'ordre et des règles claires", "veut le silence après la tombée du jour", "veut faire la fête tous les soirs", "veut découvrir les secrets de chacun", "cache une faute passée et craint qu'on l'apprenne", "veut que l'on oublie le corbeau et ses histoires"];
const SOURCES = { "Politis": "gauche", "L'Humanité": "gauche", "Libération": "gauche", "Mediapart": "gauche", "Causeur": "droite", "Le Figaro": "droite", "L'Opinion": "droite", "Marianne": "autre", "La Croix": "autre", "Ouest-France": "general", "Public Sénat": "general", "Télérama": "culture", "Le Figaro Culture": "culture", "The Conversation": "sciences", "CNRS Le Journal": "sciences", "Futura": "sciences" };
const FAMILLES = { gauche: "Gauche", droite: "Droite", autre: "Autres voix", general: "Généralistes", culture: "Culture", sciences: "Idées et sciences", perso: "Vos flux" };
// Les mêmes questions pour tous, à froid et en privé, pour suivre la naissance d'opinions.
const SUJETS = { impots: "Il faut taxer davantage les plus riches.", immigration: "Il faut réduire fortement l'immigration.", ecologie: "L'écologie doit passer avant la croissance.", securite: "La sécurité justifie de limiter certaines libertés.", depenses: "L'État dépense trop.", traditions: "Les traditions doivent être mieux défendues." };
const ORIGINES = { h: "Habitants", c: "Corvin", v: "Vous", r: "Règles du jeu" };
<<<<<<< HEAD
const PLUMES = { max: 20, eclipse: 12, veto: 8, maladie: 4, regle: 4, evenement: 3, fermer: 3, cadeau: 3, voyageur: 3, guerison: 2, etat: 2, meteo: 1 };
=======
const PLUMES = { max: 20, eclipse: 12, veto: 8, maladie: 4, regle: 4, evenement: 3, fermer: 3, cadeau: 3, voyageur: 3, passe: 1, guerison: 2, etat: 2, meteo: 1 };
>>>>>>> main
const PRIX_CREATION = { petit: 3, objet: 15, commerce: 20, copier: 10, fete: 10, reparer: 4, detourner: 2, autre: 0 };

// Voyageurs de passage : un métier, un lieu d'où l'on vient, une raison de s'arrêter, des idées bien à soi.
const NOMS_ROUTE = [["Séraphine", "Odile", "Noor", "Capucine", "Yaëlle", "Bérénice", "Soline", "Mahaut", "Dalia", "Philippine"], ["Barnabé", "Silas", "Émilien", "Joachim", "Karim", "Ambroise", "Théodule", "Loïk", "Bastien", "Eusèbe"]];
const VOYAGEURS = [
  { metier: ["colporteuse", "colporteur"], de: "de la route des foires", but: "écouler un ballot de rubans et de rumeurs", idee: "pense que tout s'achète, même un secret, et que la richesse vient de l'audace" },
  { metier: ["photographe ambulante", "photographe ambulant"], de: "d'une grande ville", but: "faire le portrait de chacun", idee: "trouve les villages admirables mais trop fermés, et défend le droit de tout montrer" },
  { metier: ["ingénieure des ponts", "ingénieur des ponts"], de: "du chef-lieu", but: "étudier le passage d'une route par le Grand Pré", idee: "croit au progrès, aux machines et aux grands travaux, et juge la nostalgie paresseuse" },
  { metier: ["bergère", "berger"], de: "de la montagne", but: "redescendre vendre son fromage", idee: "se méfie des villes et des chiffres, et place la terre et les bêtes avant l'argent" },
  { metier: ["comédienne", "comédien"], de: "d'une troupe dispersée", but: "trouver un public et un repas", idee: "tient la fête et l'art pour un besoin vital, et la règle pour une ennemie" },
  { metier: ["juge à la retraite", "juge à la retraite"], de: "d'un tribunal de province", but: "se reposer, sans y parvenir", idee: "croit à la loi, à l'ordre et aux paroles tenues, et supporte mal les arrangements" },
  { metier: ["syndicaliste", "syndicaliste"], de: "d'un port industriel", but: "rendre visite à une vieille connaissance qui a déménagé", idee: "défend le partage, l'entraide et les petites gens, et trouve les loyers indécents" },
  { metier: ["négociante", "négociant"], de: "d'une ville marchande", but: "acheter un commerce à bon prix", idee: "défend la liberté d'entreprendre, trouve les impôts trop lourds et les fêtes trop longues" },
  { metier: ["botaniste", "botaniste"], de: "d'un jardin d'essais", but: "chercher une fleur que personne ne croit réelle", idee: "place le vivant avant la croissance et doute de tout ce qui se construit vite" },
  { metier: ["marin en permission", "marin en permission"], de: "d'un cargo au long cours", but: "dormir enfin sur un sol qui ne bouge pas", idee: "a vu cent pays, aime les étrangers et rit des frontières" },
  { metier: ["conteuse aveugle", "conteur aveugle"], de: "d'un pays dont le nom a changé", but: "échanger une histoire contre une autre", idee: "respecte les anciens et les traditions, et craint un monde qui oublie" },
  { metier: ["reporter", "reporter"], de: "d'une rédaction parisienne imaginaire", but: "écrire sur les éclipses dont on parle au loin", idee: "doute de tout, pose trop de questions et n'accepte pas qu'on lui cache quoi que ce soit" },
];
