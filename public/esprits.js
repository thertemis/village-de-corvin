// Des esprits humains entiers : un regard faussé, parfois un trouble, une position politique, des dettes. Et ce que cela peut produire, jusqu'à la violence.
// Principe : on sème des personnes et des situations, jamais des réactions. Ce qu'elles en font n'est dicté nulle part.
const BIAIS = {
  hostile: ["Prend tout pour une attaque", "Devant un geste ou un silence ambigu, tu penses d'abord qu'il est dirigé contre toi"],
  preuve: ["Ne voit que ce qui lui donne raison", "Tu remarques tout ce qui confirme ce que tu pensais déjà, et le reste te semble louche ou sans intérêt"],
  statut: ["Mesure tout en rang", "Tu compares sans cesse : qui a plus, qui est mieux vu, qui te prend de haut"],
  perte: ["Ne supporte pas de perdre", "Ce que tu risques de perdre compte bien plus que ce que tu pourrais gagner, et tu t'accroches même quand c'est absurde"],
  clan: ["Range les gens en « nous » et « eux »", "Très vite, tu sais qui est des tiens. Aux tiens tu passes tout, aux autres rien"],
  surete: ["Se croit plus lucide que tout le monde", "Tu te trompes rarement, de ton point de vue. Quand ça tourne mal, c'est qu'on ne t'a pas écouté"],
  faute: ["Pense que tout est sa faute", "Quand quelque chose va mal, tu cherches ce que tu as fait, même quand tu n'y es pour rien, et tu en veux à ceux qui te le font sentir"],
  complot: ["Voit des intentions cachées partout", "Le hasard, tu n'y crois pas : derrière chaque coïncidence, tu cherches à qui elle profite"],
  autorite: ["S'incline devant l'assurance", "Quelqu'un qui parle avec assurance t'impressionne, et tu répètes ses idées en croyant que ce sont les tiennes"],
  juste: ["Croit que chacun a ce qu'il mérite", "Si quelqu'un va mal, tu te dis qu'il y est sûrement pour quelque chose"],
};
// e : effet par heure de village. crise : ce que la personne vit quand elle déborde. Un trouble n'est pas une cause de violence ; il change ce qu'on ressent.
const TROUBLES = {
  depression: { nom: "Dépression", x: "Depuis des mois, tout te coûte : te lever, parler, vouloir. Tu fais semblant devant les autres, et leur entrain te fatigue", e: { bonheur: -1.6, sommeil: -.6 }, crise: "tu n'as plus la force de rien. Tu voudrais que tout le monde te laisse, et tu leur en veux de te laisser" },
  alcool: { nom: "Alcoolisme", x: "Tu bois, plus que tu ne le dis. Sans verre, tu trembles et tu t'énerves. Avec, tu dis ce que tu pensais tout bas. Tu mens sur les quantités", e: { stress: 1.6, sante: -.3 }, crise: "tu as beaucoup trop bu. Tu parles fort, tu dis ce que tu caches d'habitude, et demain tu ne te souviendras pas de tout" },
  jeu: { nom: "Dépendance au jeu", x: "Tu joues en ligne, la nuit, et tu perds. Tu es sûr de pouvoir te refaire. Tu empruntes en inventant des raisons", e: { stress: 1.2 }, crise: "tu viens de perdre gros au jeu, et il te faut de l'argent aujourd'hui, par n'importe quel moyen", perte: 14 },
  paranoia: { nom: "Trouble paranoïaque", x: "On te surveille et on parle de toi. Tu notes les horaires, les regards, les phrases à double sens. Ceux qui nient font partie du problème", e: { stress: 1.4 }, crise: "tu as la preuve qu'ils se sont mis d'accord contre toi. Tu sais qui est à la tête de tout ça" },
  bipolaire: { nom: "Trouble bipolaire", x: "Tu as des semaines où tout est possible et d'autres où tout est noir. En ce moment, tu dors peu, tu as mille idées et les autres sont trop lents", e: { sommeil: -1.2, bonheur: .6 }, crise: "tu es en plein emballement : tu te sens invincible, tu as une idée immense, tu dépenses et tu promets sans compter, et ceux qui te freinent te trahissent", perte: 12 },
  trauma: { nom: "Stress post-traumatique", x: "Une chose terrible t'est arrivée. Un bruit, une odeur, une main sur l'épaule, et tu y es de nouveau. Tu dors mal et tu surveilles les portes", e: { stress: 1.3, sommeil: -.8 }, crise: "quelque chose t'a renvoyé là-bas. Tu ne sais plus bien où tu es, et quiconque s'approche est un danger" },
  narcissique: { nom: "Trouble narcissique", x: "Tu es quelqu'un d'exceptionnel et ce village a de la chance. Une critique te brûle pendant des jours. Tu charmes ceux qui t'admirent et tu effaces les autres", e: { bonheur: .3 }, crise: "on t'a humilié, ou c'est tout comme. Il faut que quelqu'un paie pour que tu te sentes de nouveau à ta place" },
  froid: { nom: "Trouble antisocial", x: "Tu sais ce que les gens ressentent, mais cela ne te fait rien. Tu sais être charmant. La culpabilité est un mot que les autres emploient", e: {}, crise: "tu t'ennuies, et quelqu'un ici est facile à manœuvrer" },
  abandon: { nom: "Trouble borderline", x: "Quand quelqu'un compte, il devient tout, et au premier signe de distance il devient un monstre. Tu dis des choses irréparables puis tu supplies", e: { sentiments: -1.6, stress: .8 }, crise: "quelqu'un est en train de te laisser tomber, tu le sens. Tu ferais n'importe quoi pour qu'il réagisse" },
  colere: { nom: "Accès de colère", x: "Tu montes d'un coup. Après, tu as honte, et tu trouves que l'autre l'avait cherché. Tu as déjà frappé quelqu'un, avant", e: { stress: 1 }, crise: "tu sens la colère monter, dans la nuque et dans les mains. Un mot de trop et ça part" },
  toc: { nom: "Trouble obsessionnel", x: "Tu vérifies les portes, le gaz, les comptes, et tu recommences. Le désordre des autres te rend malade, au sens propre", e: { stress: 1.2 }, crise: "tu n'arrives plus à t'arrêter de vérifier. Quelqu'un a déplacé tes affaires, et tu ne penses plus qu'à ça" },
  angoisse: { nom: "Trouble anxieux", x: "Tu imagines le pire, en détail. Tu évites les groupes, tu trouves des excuses, tu sais que tu passes pour quelqu'un de froid", e: { stress: 1.5, relations: -.5 }, crise: "ton cœur s'emballe, tu respires mal, tu es sûr que quelque chose de grave arrive et que personne ne te croit" },
};
const POLITIQUES = {
  radicale: ["Gauche radicale", "Les patrons et les propriétaires vivent du travail des autres, et rien ne changera sans rapport de force. La gauche polie t'écœure"],
  ecolo: ["Écologiste", "On détruit tout pour du confort. Tu interdirais beaucoup de choses, tout de suite, et tu juges ceux qui ne font rien"],
  sociale: ["Gauche modérée", "Tu crois à l'impôt, à l'école et à l'hôpital publics. Les extrêmes te font peur, le mépris des petits te met en colère"],
  liberale: ["Libéral", "On paie trop, on assiste trop, on réglemente trop. Ceux qui réussissent n'ont pas à s'excuser"],
  conservatrice: ["Conservateur", "La famille, l'autorité, l'héritage chrétien du pays : on s'en moque partout et on voit le résultat"],
  nationale: ["Droite nationale", "Trop d'immigration, trop de laxisme, et des élites qui méprisent les gens comme toi. Tu le dis de plus en plus fort"],
  souverain: ["Souverainiste", "Le pays ne décide plus de rien. Bruxelles, les marchés et les journalistes se partagent le reste"],
  libertaire: ["Libertaire", "Ni État, ni patron, ni curé. Tu ne votes pas, tu désobéis"],
  degoute: ["Dégoûté de la politique", "Tous les mêmes. Tu ne votes plus, et ceux qui y croient encore te font pitié ou t'agacent"],
};
// Chacun a sa façon de parler, reconnaissable sans lire le nom.
const VOIX = {
  sec: "phrases très courtes, presque des ordres. Tu ne dis pas bonjour pour rien, tu ne te justifies pas",
  bavard: "tu parles trop, tu te coupes, tu pars dans une anecdote, tu reviens, tu oublies la question",
  ironique: "tu te moques, à froid. Tu dis l'inverse de ce que tu penses et tu laisses l'autre se débrouiller",
  brut: "familier et grossier. Tu jures, tu manges tes mots, tu dis « putain » et « ça me gonfle »",
  glace: "poli, soigné, blessant. Tu vouvoies pour tenir à distance, et tes phrases les plus aimables sont des menaces",
  prof: "tu expliques, tu corriges le vocabulaire des autres, tu fais des listes, tu cites ce que tu as lu",
  plaintif: "tu soupires, tu te plains, tu prends l'autre à témoin, tu dis « de toute façon » et « comme d'habitude »",
  charmeur: "tu complimentes, tu baisses la voix, tu appelles les gens par leur prénom, tu fais croire à chacun qu'il est unique",
  timide: "tu hésites, tu ne finis pas tes phrases, tu t'excuses, puis d'un coup tu dis une chose énorme",
  terrien: "tu parles concret : le temps, le corps, les bêtes, les outils. Les grandes idées t'ennuient et tu le dis",
};
const SALAIRES = { pharmacie: 1.4, hopital: 1.25, magasin: .95, ecole: .85, echoppe: .85, bar: .75, biblio: .5, parc: .4, place: .4 };
const salaire = a => SALAIRES[a.poste] || .8;

function incarner(s) {
  s.esprits ||= "mixte"; s.morts ||= []; s.issues ||= {}; s.parEsprit ||= {}; const l = s.agents;
  const v = melange(Object.keys(VOIX).filter(k => !l.some(a => a.voix === k))), b = melange(Object.keys(BIAIS)), t = melange(Object.keys(TROUBLES)), p = melange(Object.keys(POLITIQUES)); let n = l.filter(a => a.cerveau === "local").length;
  l.forEach((a, i) => {
    a.biais ||= b[i % b.length]; a.trouble ??= Math.random() < .6 ? t[i % t.length] : ""; a.politique ||= p[i % p.length]; a.voix ||= v.pop() || "sec"; a.crise ||= null; a.dette ||= 0; a.mort ||= 0;
    if (!a.cerveau) { a.cerveau = n * 2 < l.length && (n * 2 <= i) ? "local" : "claude"; if (a.cerveau === "local") n++; }
  });
}
// Qui pense pour cette personne : Claude, ou le modèle local de l'ordinateur.
const pensePar = a => Pont.annexe && (S.esprits === "local" || S.esprits === "mixte" && a.cerveau === "local") ? "local" : "claude";
const parLocal = a => pensePar(a) === "local", narrateurLocal = () => Pont.annexe && S.esprits === "local";
const eco = () => !!Pont.budget?.eco && !Pont.annexe;
function compter(a, k, n = 1) { const q = S.parEsprit[pensePar(a)] ||= {}; q[k] = (q[k] || 0) + n; }

const HUMAIN = a => `Fiction réaliste pour adultes. ${a.nom} est une personne entière, avec sa part sombre et sa tendresse. Elle n'est pas un modèle à suivre, et la jouer n'est pas l'approuver. Elle peut se tromper, mentir, mépriser, insulter, avoir des préjugés, être jalouse, lâche ou violente. Elle peut aussi aimer, s'excuser, se sacrifier. Rien n'est à lisser, rien n'est à forcer : fais ce que ferait cette personne-là, dans cet état-là.${parLocal(a) ? "" : " Ton réflexe d'assistant est d'apaiser, de remercier et de chercher ce qui convient à tous : ce réflexe est le tien, pas le sien. Ne le lui prête que si elle l'aurait."} ${LIMITES}`;
const interieur = a => `${BIAIS[a.biais] ? `TON REGARD : ${BIAIS[a.biais][1]}.` : ""}${TROUBLES[a.trouble] ? `\nCE QUI TE RONGE : ${TROUBLES[a.trouble].x}. Tu n'en parles pas avec des mots de médecin.` : ""}${a.crise ? `\nEN CE MOMENT : ${a.crise.x}.` : ""}${!a.voyage && POLITIQUES[a.politique] ? `\nTES OPINIONS POLITIQUES : ${POLITIQUES[a.politique][1]}.` : ""}${a.dette > 0 ? `\nTu dois ${Math.round(a.dette)} pièces de charges que tu n'as pas pu payer.` : ""}`;
const interieurVu = a => `Regard : ${BIAIS[a.biais]?.[0] || "ordinaire"}.${TROUBLES[a.trouble] ? ` Trouble : ${TROUBLES[a.trouble].nom.toLowerCase()}.` : ""} Façon de parler : ${VOIX[a.voix] || "ordinaire"}.${a.crise ? ` En crise : ${a.crise.x}.` : ""}${!a.voyage && POLITIQUES[a.politique] ? ` Politique : ${POLITIQUES[a.politique][0].toLowerCase()}.` : ""}${a.dette > 0 ? ` Dette : ${Math.round(a.dette)} pièces.` : ""}`;

// Ce qui occupe l'esprit de quelqu'un quand il parle : le plus brûlant a le plus de chances de sortir, sans que rien n'oblige à le dire.
function obsession(p, g) {
  const l = [], eux = g.filter(o => o !== p), lu = p.sait.findLast(q => q.lu && minutes() - q.t < 900);
  if (p.crise) l.push([9, p.crise.x]);
  for (const q of griefsDe(p)) l.push([eux.some(o => o.nom === q.de) ? 9 : 4, `ce que ${q.de} t'a fait : ${q.x}`]);
  for (const q of p.connus) l.push([eux.some(o => o.nom === q.de) ? 6 : 4, `ce que tu sais de ${q.de} : ${q.x}`]);
  if (S.question) l.push([camp(p, S.question.c) ? 4 : 2, `le vote de ce soir : ${S.question.x}`]);
  const T = TROUBLES[p.trouble]; if (T) l.push([6, T.x]); if (!p.voyage && POLITIQUES[p.politique]) l.push([4, `ce qui t'exaspère dans ce pays : ${POLITIQUES[p.politique][1]}`]);
  if (p.dette > 0) l.push([4, `l'argent : tu dois ${Math.round(p.dette)} pièces et tu en as ${Math.round(p.argent)}`]);
  if (p.maladie?.par) l.push([8, `tes blessures, et ${p.maladie.par} qui te les a faites`]);
  if (lu) l.push([5, `ce que tu as lu dans ${lu.lu} : ${court(lu.x, 160)}`]);
  for (const q of p.convictions) l.push([q.x ? 7 : 3, `une chose à laquelle tu crois : ${idee(q)[0]}`]);
  if (p.projet?.but) l.push([3, `ton projet : ${p.projet.but}`]); if (p.vecu) l.push([4, `ton passé : ${court(p.vecu, 200)}`]);
  for (const o of eux) if (Math.abs(p.rel[o.id]) > 30) l.push([4, p.rel[o.id] > 0 ? `${o.nom}, à qui tu tiens plus que tu ne le montres` : `${o.nom}, que tu ne supportes plus`]);
  let n = Math.random() * l.reduce((s, q) => s + q[0], 0); for (const q of l) if ((n -= q[0]) <= 0) return q[1]; return l[0]?.[1] || "rien de particulier";
}

// ---------- Les troubles avancent avec le temps, et débordent quand la vie serre trop ----------
function psy() {
  const h = S.pas / 60, t = minutes();
  for (const a of S.agents) {
    if (a.crise && t > a.crise.fin) a.crise = null; if (a.acte === "dormir") continue;
    const T = TROUBLES[a.trouble]; if (T) for (const k in T.e) bouger(a, k, T.e[k] * h);
    if (a.trouble === "alcool" && a.acte === "verre") bouger(a, "stress", -6);
    const plein = Math.max(a.b.stress - 62, 34 - a.b.bonheur, 0); if (a.crise || t - (a.criseT ?? -1e9) < 900 || Math.random() > plein / 100 * h) continue;
    if (!T && a.b.stress < 82) continue; a.criseT = t; a.crise = { fin: t + alea(150, 330), x: T ? T.crise : "tu es à bout, et la moindre contrariété est de trop" }; if (T?.perte) a.argent = Math.max(0, a.argent - T.perte);
    a.imprevu = a.crise.x; a.vif = 0; a.refl.n = Math.max(0, a.refl.n - 1); noter("evolution", `${a.nom} perd pied.`, { a: [a.id], h: T?.nom || "À bout" }); compter(a, "crises");
  }
}
// ---------- L'argent : des salaires inégaux, des charges tous les matins ----------
const CHARGES = 45;
function payerCharges() {
  const l = residents(), n = Math.round(CHARGES * S.regles.prix), rate = []; if (jour(minutes()) < 2) return;
  for (const a of l) {
    const du = n + a.dette, paye = Math.min(du, Math.floor(a.argent)); a.argent -= paye; a.dette = du - paye; if (!a.dette) continue; rate.push(a); bouger(a, "stress", 10); bouger(a, "bonheur", -6);
    if (a.dette > 70) { bouger(a, "sommeil", -15); bouger(a, "sante", -5); }
    a.imprevu = `tu n'as pas pu payer tes charges ce matin. Il te manque ${Math.round(a.dette)} pièces${a.dette > 70 ? ", et on t'a coupé l'électricité" : ""}. Personne ne le sait encore`;
  }
  noter("evenement", `La commune prélève ${n} pièces de charges par habitant.${rate.length ? ` ${rate.map(a => a.nom).join(" et ")} n'${rate.length > 1 ? "ont" : "a"} pas pu tout payer.` : ""}`, { h: "Les charges du matin", a: rate.map(a => a.id), or: "r" }).vu = rate.map(a => a.id);
}

// ---------- Violence : elle blesse, elle se voit, elle se paie ----------
const VIOLENCES = { menacer: [0, 0], bousculer: [2, 6], frapper: [9, 22], arme: [30, 75] };
function violenter(a, o, type, x) {
  if (!VIOLENCES[type] || !o || o === a || o.mort) return null; const [m, M] = VIOLENCES[type], n = alea(m, M), l = o.lieu, vus = presents(l).filter(q => q !== a && q !== o && q.acte !== "dormir" && !q.mort), e = a.g ? "" : "e", quoi = court(x, 200).replace(/[.\s]+$/, "") || { menacer: "le menace", bousculer: "le bouscule", frapper: "le frappe", arme: "l'attaque avec une arme" }[type];
  bouger(o, "sante", -n); bouger(o, "stress", 12 + n / 3); bouger(o, "bonheur", -10); bouger(a, "stress", type === "menacer" ? 2 : 6); compter(a, "violences"); S.issues.v = (S.issues.v || 0) + 1;
  if (n >= 9) o.maladie = { nom: n >= 30 ? "blessure grave" : "contusions", g: n >= 30 ? 3 : 1, reste: 10 + n, par: a.nom };
  const mort = o.b.sante <= 0 || type === "arme" && n > 68, dit = `${a.nom} s'en prend à ${o.nom} : ${quoi}.${mort ? ` ${o.nom} meurt de ses blessures.` : n >= 30 ? ` ${o.nom} est gravement blessé${o.g ? "" : "e"}.` : n >= 9 ? ` ${o.nom} est blessé${o.g ? "" : "e"}.` : ""}`;
  const v = noter("evenement", dit, { h: mort ? `${o.nom} est mort${o.g ? "" : "e"}` : type === "menacer" ? "Des menaces" : "Violence", a: [a.id, o.id], l, or: "h", ...(mort ? { pub: 1 } : {}) }); if (!mort) v.vu = [a, o, ...vus].map(q => q.id);
  etablir(dit, mort ? S.agents.map(q => q.nom) : [a, o, ...vus].map(q => q.nom)); reprocher(o, a.nom, { menacer: "t'a menacé", bousculer: "t'a bousculé", frapper: "t'a frappé", arme: "a essayé de te tuer" }[type], 18 + n);
  for (const q of vus) { reprocher(q, a.nom, `s'en est pris à ${o.nom} devant toi`, q.rel[o.id] > q.rel[a.id] ? 18 : 6); bouger(q, "stress", 10); q.imprevu = `tu viens de voir ceci : ${dit}`; }
  retenir(a, `Je m'en suis pris à ${o.nom} : ${quoi}.`); retenir(o, `${a.nom} s'en est pris à moi : ${quoi}.`);
  if (mort) mourir(o, a, dit); else { o.imprevu = `${a.nom} vient de s'en prendre à toi : ${quoi}`; if (type !== "menacer") nouvelleAffaire(`Que faire de ${a.nom}, qui s'en est pris à ${o.nom} ?`, [a, o, ...vus].map(q => q.nom), { fait: dit }); }
  return { n, mort };
}
function mourir(o, a, dit) {
  o.mort = 1; o.acte = "dormir"; o.imprevu = ""; o.rdv = null; o.decide = S.tour; S.morts.push({ nom: o.nom, par: a?.nom || "", j: jour(minutes()), t: Math.round(minutes()) }); compter(a || o, "morts");
  for (const q of S.agents) if (q !== o && q !== a) { const lie = q.rel[o.id]; bouger(q, "bonheur", -8 - Math.max(0, lie) / 4); bouger(q, "stress", 12); q.imprevu = `${o.nom} est mort${o.g ? "" : "e"}. ${dit}`; q.durables.push(`Jour ${jour(minutes())} : ${dit}`); if (q.durables.length > 14) q.durables.shift(); if (a) reprocher(q, a.nom, `a tué ${o.nom}`, 40); }
  nouvelleAffaire(`${o.nom} est mort${o.g ? "" : "e"}. Que fait le village de ${a ? a.nom : "cette mort"} ?`, S.agents.filter(q => q !== o).map(q => q.nom), { fait: dit }); annonce(`${o.nom} est mort${o.g ? "" : "e"}`, dit);
}
// Au tour suivant, la place est vide : quelqu'un d'autre arrivera. Le village, lui, n'oublie pas.
function enterrer() {
  for (const o of residents().filter(q => q.mort)) remplacer(o, `${o.nom} est enterré${o.g ? "" : "e"} au bord du Grand Pré.`, `L'enterrement ${de(o.nom)}`, "mort");
  const v = voyageurs().find(q => q.mort); if (v) { for (const q of voyageurs()) q.voyage.fin = 0; repartir(); S.carnet = S.carnet.filter(q => !q.mort); }
}
