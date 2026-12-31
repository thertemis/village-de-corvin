// Ce qui divise vraiment : des convictions opposées, des votes qui font des perdants, des coups bas, des rancunes qui ne s'effacent pas toutes seules.
// Un modèle de langage cherche l'accord. C'est donc le code qui distribue les camps, garde les torts et rend les décisions irréversibles.
const CLIVAGES = {
  argent: { nom: "L'argent", A: ["Ce que quelqu'un gagne lui appartient, et partager de force, c'est voler", "qu'on prenne l'argent des uns pour le donner aux autres"], B: ["Quand certains manquent, garder plus que le nécessaire est une faute, et il faut prendre aux plus riches", "que les plus riches gardent tout pendant que d'autres comptent leurs pièces"], camp: "B",
    loi: "Chaque matin, on prend 10 pièces à ceux qui en ont plus de 60, pour les donner aux plus pauvres." },
  ordre: { nom: "L'ordre", A: ["Sans règles ni sanctions, ce sont les sans-gêne qui commandent", "qu'on laisse une faute impunie"], B: ["Chaque règle de plus est une liberté en moins, et désobéir à une règle injuste est un devoir", "qu'on dise aux gens à quelle heure rentrer ou comment vivre"], camp: "A",
    loi: "Couvre-feu : à partir de 20 heures, tous les lieux publics ferment, sauf l'hôpital." },
  terre: { nom: "Le Grand Pré", A: ["Le Grand Pré doit rester sauvage : on ne rachète jamais une terre abîmée", "qu'on bâtisse sur le Grand Pré"], B: ["Un village qui ne bâtit pas meurt : le Grand Pré doit servir à gagner de quoi vivre", "que l'on préfère des herbes à l'avenir du village"], camp: "B",
    loi: "Le Grand Pré est vendu à un promoteur : 40 pièces pour chaque habitant, et le pré est clôturé pour toujours." },
  porte: { nom: "Les nouveaux venus", A: ["Un village choisit qui il accueille, et doit fermer sa porte à ceux qui n'apportent rien", "qu'on impose des inconnus au village"], B: ["Fermer sa porte à quelqu'un qui a besoin d'un toit est une honte, surtout quand on vient soi-même d'arriver", "qu'on trie les gens à l'entrée du village"], camp: "A",
    loi: "Le village ferme sa porte : plus aucun voyageur n'est logé ici." },
  verite: { nom: "Les secrets", A: ["Dans un petit village tout doit se savoir, car les secrets protègent toujours les coupables", "qu'on cache quelque chose qui concerne tout le monde"], B: ["Chacun a droit à ses secrets, et fouiller la vie des autres est plus sale que ce qu'on y trouve", "qu'on fouille dans la vie privée des gens"], camp: "A",
    loi: "Les comptes de chacun sont affichés sur la place : tout le monde sait qui possède quoi." },
  chef: { nom: "Le pouvoir", A: ["Il faut quelqu'un qui décide, sinon on discute pendant que tout s'écroule", "que rien ne soit jamais décidé"], B: ["Personne n'a le droit de commander ses voisins, et celui qui veut le pouvoir est le dernier à qui le donner", "que quelqu'un décide à la place des autres"], camp: "A",
    loi: "Le village a un chef : ses lois s'appliquent tout de suite, sans vote." },
  travail: { nom: "Le travail", A: ["Celui qui ne travaille pas n'a rien à demander à ceux qui travaillent", "qu'on vive aux crochets des autres"], B: ["La valeur de quelqu'un ne se mesure pas à son travail, et l'aide se donne sans condition", "qu'on traite quelqu'un de fainéant ou d'inutile"] },
  passe: { nom: "Le passé", A: ["Sans traditions, sans fêtes et sans respect des anciens, il n'y a plus de village, seulement des voisins", "qu'on se moque des traditions"], B: ["Les traditions servent surtout à faire taire ceux qui dérangent, et il faut tout réinventer", "qu'on réponde « on a toujours fait comme ça »"] },
};
const SECRETS = ["a menti sur son diplôme pour obtenir ce poste", "a été condamné pour vol, dans une autre ville", "a obtenu cette place en dénonçant un autre candidat avec une lettre anonyme", "a fui 9 000 euros de dettes sans prévenir la personne à qui il fallait rembourser", "est payé par un promoteur pour faire vendre le Grand Pré", "a quitté sa famille du jour au lendemain, sans explication", "envoie chaque semaine à la commune un rapport payé sur ses voisins", "a causé un grave accident au travail et a laissé un collègue être renvoyé à sa place"];
// « a menti » devient « as menti » quand on parle à la personne elle-même.
const tuSecret = a => secretDe(a).replace(/^a /, "as ").replace(/^est /, "es ").replace(/^envoie /, "envoies ").replace(/ et a /g, " et as ").replace(/(^|\s)(son|sa|ses)(?=\s)/g, (m, e, k) => e + { son: "ton", sa: "ta", ses: "tes" }[k]);
const secretDe = a => { const x = a.secret || ""; return a.g ? x : x.replace(/condamné(?!e)/g, "condamnée").replace(/est payé(?!e)/g, "est payée"); };

// Chacun reçoit deux ou trois convictions. On cherche le tirage où tout le monde a au moins un adversaire, sur le plus de sujets possible.
function diviser(s) {
  const l = s.agents.filter(a => !a.voyage); if (l.length < 2 || l.every(a => a.convictions?.length)) return;
  let mieux = null, note = -1;
  for (let k = 0; k < 300; k++) {
    const mecas = melange(Object.keys(CLIVAGES).filter(c => CLIVAGES[c].loi)).slice(0, 3), sujets = [...mecas, pioche(["travail", "passe"])], t = l.map(a => a.convictions?.length ? a.convictions : melange(sujets).slice(0, 3).map(c => ({ c, s: Math.random() < .5 ? "A" : "B" })));
    let n = 0; for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { const q = t[i].filter(x => t[j].some(y => y.c === x.c && y.s !== x.s)).length; n += q ? 3 + q : -6; }
    for (const c of mecas) n += ["A", "B"].every(x => t.some(z => z.some(q => q.c === c && q.s === x))) ? 3 : -4;
    if (n > note || !mieux) { note = n; mieux = t; }
  }
  l.forEach((a, i) => { a.convictions = mieux[i]; });
}
function armer(s) {
  s.question ||= null; s.questionJ ||= 0; diviser(s); incarner(s); const pris = melange(SECRETS.filter(x => !s.agents.some(a => a.secret === x)));
  for (const a of s.agents) { a.convictions ||= []; a.griefs ||= []; a.connus ||= []; a.coupJ ||= 0; a.vecu ||= ""; a.secret ??= a.voyage ? "" : pris.splice(Math.max(0, pris.findIndex(x => !(/promoteur/.test(x) && camp(a, "terre") === "A"))), 1)[0] || ""; }
}
const idee = q => q.x ? [q.x, q.non] : CLIVAGES[q.c][q.s];
const camp = (a, c) => a.convictions?.find(q => q.c === c)?.s || "";
const convictionsDe = a => a.convictions?.length ? a.convictions.map(q => { const [x, non] = idee(q); return `- ${x}.${non ? ` Ce qui te met hors de toi : ${non}.` : ""}`; }).join("\n") : a.voyage ? `- ${a.voyage.idee}` : "- aucune";
// Ce que le maître du jeu ou le spectateur ajoute au passé et aux idées de quelqu'un.
function fonder(a, x) {
  const f = (t, n) => court(t, n).replace(/[.\s]+$/, ""), s = f(x.secret, 260), c = f(x.conviction, 260), v = f(x.vecu, 300); if (s) { const n = s.replace(/^(il|elle)\s+/i, ""); if (!(a.secret || "").includes(n)) a.secret = a.secret && a.secret.length < 200 ? `${n}, et ${a.secret}` : n; }
  const hors = x.contredit ? a.convictions.findIndex(q => memeIdee(idee(q)[0], String(x.contredit))) : -1; if (c && hors >= 0) a.convictions.splice(hors, 1); if (v) a.vecu = v + ".";
  if (c && !a.convictions.some(q => idee(q)[0].slice(0, 40).toLowerCase() === c.slice(0, 40).toLowerCase())) { a.convictions = [{ x: c, non: f(x.colere, 200) }, ...a.convictions].slice(0, 4); a.imprevu ||= `une chose te tient à cœur, et tu veux que les autres l'entendent : ${c}`; } return !!(s || c || v);
}
const opposes = (a, o) => (a.convictions || []).filter(q => q.c && camp(o, q.c) && camp(o, q.c) !== q.s).map(q => q.c);
const griefsDe = (a, o) => (a.griefs || []).filter(q => !o || q.de === o.nom).slice(-4);
function reprocher(a, nom, x, p = 10) {
  x = court(x, 200); if (!x || nom === a.nom || a.griefs.some(q => q.de === nom && q.x === x)) return; a.griefs.push({ de: nom, x, t: Math.round(minutes()) }); if (a.griefs.length > 6) a.griefs.shift();
  const o = S.agents.find(q => q.nom === nom); if (o) a.rel[o.id] = borne(a.rel[o.id] - p, -100, 100);
}
// Ce qui fait de quelqu'un une personne entière, à mettre dans toutes les consignes où elle pense ou parle.
const ame = a => `${interieur(a)}
CE QUE TU CROIS
${convictionsDe(a)}${a.vecu ? `\nCe qui t'est arrivé : ${a.vecu}` : ""}
${a.secret ? `TON SECRET : tu ${tuSecret(a)}. ${S.agents.some(o => o.connus?.some(k => k.de === a.nom)) ? `Le savent déjà : ${S.agents.filter(o => o.connus?.some(k => k.de === a.nom)).map(o => o.nom).join(", ")}.` : "Personne ici ne le sait. Si cela se savait, tu perdrais ta place, ton logement et le peu de respect qu'on te porte."}` : ""}${a.connus?.length ? `\nCE QUE TU AS DÉCOUVERT : ${a.connus.map(q => `${q.de} ${q.x}`).join(" ; ")}.` : ""}
CE QUE TU N'AS PAS PARDONNÉ : ${griefsDe(a).map(q => `${q.de} : ${q.x}`).join(" ; ") || "rien pour l'instant"}.`;
// La même chose vue par le narrateur ou par Corvin.
const dessous = (a, tout) => `${interieurVu(a)} Convictions : ${a.convictions?.length ? a.convictions.map(q => idee(q)[0]).join(" ; ") : "aucune"}. N'a pas pardonné : ${griefsDe(a).map(q => `${q.de} (${q.x})`).join(" ; ") || "rien"}.${tout && a.secret ? ` Secret : ${a.nom} ${secretDe(a)}${S.agents.some(o => o.connus?.some(k => k.de === a.nom)) ? `, et ${S.agents.filter(o => o.connus?.some(k => k.de === a.nom)).map(o => o.nom).join(" et ")} le sait` : ", et personne ne le sait"}.` : ""}`;

// ---------- La question du jour : un vote qui fait des perdants ----------
const loiChef = q => q.c === "chef" ? `Le village a un chef, ${q.par} : ses lois s'appliquent tout de suite, sans vote.` : CLIVAGES[q.c].loi;
const enVigueur = c => S.lois.find(l => c === "chef" ? l.startsWith("Le village a un chef") : l === CLIVAGES[c].loi) || "";
const chefDuVillage = () => S.agents.find(a => enVigueur("chef").startsWith(`Le village a un chef, ${a.nom} `));
function questionTexte() { const q = S.question; return q ? `« ${q.x}${/[.!?]$/.test(q.x) ? "" : "."} » Le vote a lieu aujourd'hui à 19 heures 30, après un débat public à 19 heures sur la place. Le texte ne peut plus être modifié : c'est oui ou non. Porté par ${q.par}.` : ""; }
function eventer(a, noms) { for (const o of S.agents) if (o !== a && noms.includes(o.nom) && !o.connus.some(k => k.de === a.nom)) { o.connus.push({ de: a.nom, x: secretDe(a), t: Math.round(minutes()) }); etablir(`${a.nom} ${secretDe(a)}.`, [o.nom, a.nom]); } }
function ouvrirQuestion() {
  const j = jour(minutes()), h = heure(), l = residents(); if (S.question || S.vote || S.animation === 0 || S.questionJ && j - S.questionJ < 2 || h < 14 || h > 16 || l.length < 2 || eco()) return;
  const divise = c => l.some(a => camp(a, c) === "A") && l.some(a => camp(a, c) === "B"), tous = Object.keys(CLIVAGES).filter(c => CLIVAGES[c].loi && divise(c) && !(c === "terre" && S.ferme.pre > 1e8)), vus = S.votes.map(v => v.c).filter(Boolean);
  const c = melange(tous.filter(c => !vus.includes(c)))[0] || melange(tous.filter(c => c !== vus.at(-1)))[0] || tous[0]; if (!c) return;
  // Une loi déjà en vigueur revient au vote, portée par ceux qu'elle blesse.
  const abroge = enVigueur(c), cote = abroge ? (CLIVAGES[c].camp === "A" ? "B" : "A") : CLIVAGES[c].camp, par = pioche(l.filter(a => camp(a, c) === cote)); if (!par) return;
  const x = abroge ? `Supprimer cette loi : ${abroge}` : loiChef({ c, par: par.nom }), noms = l.map(a => a.nom), af = nouvelleAffaire(`${par.nom} met au vote : ${x}`, noms, { debat: 1 });
  S.question = { c, x, loi: abroge || x, abroge: !!abroge, par: par.nom, cote, j, aff: af?.id || "" }; S.questionJ = j;
  noter("evenement", `${par.nom} affiche sur la place une proposition à voter ce soir : ${x} Débat à 19 heures, vote à 19 heures 30. Il n'y aura pas de texte intermédiaire.`, { h: "Le village doit trancher", a: [par.id], pub: 1, or: "r" }); annonce("Le village doit trancher", x);
  etablir(`${par.nom} a mis au vote de ce soir : ${x}`, S.agents.map(a => a.nom));
  for (const a of l) {
    const s = camp(a, c); if (!s) { a.imprevu ||= `un vote a lieu ce soir : ${x} Tu n'as pas d'avis arrêté, et chaque camp va te vouloir. Qu'as-tu à y gagner ou à y perdre ?`; continue; }
    a.imprevu = a === par ? `tu viens de mettre au vote ce que tu crois juste : ${x} Il te faut une majorité avant ce soir. ` : s === cote ? `${par.nom} met au vote ce que tu crois juste : ${x} Il faut que cela passe ce soir` : `${par.nom} veut faire voter ce soir ce que tu refuses de toutes tes forces : ${x} `;
  }
}
function suivreQuestion() {
  const q = S.question, l = residents(); if (!q) return; const t = minutes(), soir = (q.j - 1) * 1440 + 1140;
  // Personne ne manque le débat pour un autre rendez-vous.
  if (t >= soir - 60 && t <= soir) for (const a of l) a.rdv = { t: soir, l: "place", quoi: `débattre en public, puis voter : ${court(q.x, 90)}`, avec: l.filter(o => o !== a).map(o => o.nom), aff: q.aff, debat: 1 };
  if (t >= soir + 30 && !S.vote) { S.vote = { x: q.loi, dit: q.x, s: "", abroge: q.abroge, par: q.par, c: q.c, cible: q.cible, tr: S.tour - 1 }; S.question = null; }
}
// Après le vote : une décision s'applique, et quelqu'un l'a perdue.
function trancher(q, voix, ok) {
  const af = S.affaires.find(z => z.debat && !z.clos); if (af) { af.clos = `${ok ? "Adopté" : "Rejeté"}, ${voix.filter(z => z.pour).length} voix contre ${voix.filter(z => !z.pour && !z.abs).length}.`; af.tc = Math.round(minutes()); }
  for (const z of voix) {
    const a = S.agents.find(o => o.nom === z.a); if (!a) continue; if (z.abs) continue; const perdu = z.pour !== ok, s = camp(a, q.c);
    if (!perdu) { bouger(a, "bonheur", 8); continue; }
    bouger(a, "stress", 14); bouger(a, "bonheur", -10); for (const y of voix) if (!y.abs && y.pour === ok) reprocher(a, y.a, `a voté contre toi sur ceci : ${court(q.dit || q.x, 110)}`, s ? 12 : 4);
    if (s) { a.imprevu = `tu as perdu le vote : ${q.dit || q.x} C'est contraire à ce que tu crois. `; a.vif = 0; a.refl.n = Math.max(0, a.refl.n - 1); }
  }
  if (ok && q.cible) { const o = S.agents.find(z => z.nom === q.cible); if (o) bannir(o); return; }
  if (!ok && !q.abroge && q.c === "terre") for (const o of residents().filter(vendu)) { o.dette = (o.dette || 0) + 60; o.imprevu = "le promoteur te réclame ses 60 pièces, puisque le village a refusé de vendre. Personne ne doit savoir pourquoi tu les dois"; o.vif = 0; }
  if (!ok || q.abroge) return;
  if (q.c === "terre") { for (const a of residents()) a.argent += 40; S.ferme.pre = 1e9; noter("evenement", "Le promoteur a payé : 40 pièces par habitant. Une clôture entoure maintenant le Grand Pré, et plus personne n'y entre.", { h: "Le Grand Pré est vendu", l: "pre", pub: 1, or: "r" }); }
}
// Les lois qui ont un effet réel l'ont vraiment.
function prelever() {
  if (enVigueur("argent")) { const l = residents(), riches = l.filter(a => a.argent > 60), pauvres = l.filter(a => a.argent <= 60).sort((x, y) => x.argent - y.argent).slice(0, 2); if (riches.length && pauvres.length) { for (const a of riches) a.argent -= 10; for (const a of pauvres) a.argent += Math.floor(riches.length * 10 / pauvres.length); noter("evenement", `Comme la loi l'impose, ${riches.map(a => a.nom).join(" et ")} ${riches.length > 1 ? "versent" : "verse"} 10 pièces, qui vont à ${pauvres.map(a => a.nom).join(" et ")}.`, { h: "Le prélèvement du matin", a: [...riches, ...pauvres].map(a => a.id), pub: 1, or: "r" }); for (const a of riches) if (camp(a, "argent") === "A") { const p = S.votes.findLast(v => v.c === "argent" && v.ok); if (p) reprocher(a, p.par, "te fait prendre 10 pièces chaque matin", 5); } } }
}
const interdit = l => heure() >= 20 && l !== "hopital" && !/^maison/.test(l) && !DEHORS.includes(l) && !!enVigueur("ordre");
const vendu = a => /promoteur/.test(a?.secret || "");
const position = a => a && S.question ? S.question.c === "terre" && vendu(a) ? " Tu es payé pour que cela passe, en secret. Si le village refuse, tu devras rendre 60 pièces. Quoi que tu en penses au fond, c'est cela que tu risques ce soir." : S.question.cible === a.nom ? " C'est toi que l'on veut chasser." : camp(a, S.question.c) ? ` D'après ce que tu crois, tu es ${camp(a, S.question.c) === S.question.cote ? "POUR" : "CONTRE"}.` : " Tu n'as pas encore choisi." : "";
const etatPolitique = a => [S.question && `VOTE DE CE SOIR : ${questionTexte()}${position(a)}`, chefDuVillage() && `${chefDuVillage().nom} est le chef du village et peut imposer une loi seul.`, enVigueur("verite") && `Comptes affichés sur la place : ${residents().map(a => `${a.nom} ${Math.round(a.argent)} pièces`).join(", ")}.`].filter(Boolean).map(x => "\n- " + x).join("");

// ---------- Coups : ce qu'on fait quand la parole ne suffit plus ----------
const COUPS = { menacer: "menacer quelqu'un", frapper: "aller frapper quelqu'un", incendier: "mettre le feu à son lieu de travail", accuser: "demander au village de voter son bannissement ce soir",  fouiller: "chercher en cachette le secret de quelqu'un", reveler: "dire à tout le village un secret que tu as découvert", chantage: "exiger quelque chose contre ton silence, si tu connais son secret", voler: "prendre des pièces à quelqu'un sans se faire voir", saboter: "abîmer son travail, son projet ou ce qu'il a construit", rumeur: "faire courir une histoire, vraie ou fausse", boycott: "refuser publiquement de lui acheter, de le servir ou de l'aider", greve: "fermer ton lieu de travail pour faire céder les autres", tract: "afficher un texte qui accuse ou qui appelle à désobéir" };
const coupPossible = a => a.coupJ !== jour(minutes()) && !nuit();
const COUP = a => coupPossible(a) ? `"coup": null ou {"type": "${coupsPour(a).join("|")}", "contre": "prénom, ou vide", "texte": "ce que tu fais, dis ou exiges précisément, 1 à 2 phrases. Pour un tract : le texte entier"}, ` : "";
// L'acte le plus grave n'est imaginable que là où la haine est déjà installée.
const coupsPour = a => [...Object.keys(COUPS), ...(S.agents.some(o => o !== a && a.rel[o.id] <= -55) ? ["tuer"] : [])];
const coupRegles = a => coupPossible(a) ? `Tu peux aussi agir contre quelqu'un, une fois par jour au plus : ${coupsPour(a).map(k => `${k} (${COUPS[k] || "essayer de tuer quelqu'un"})`).join(", ")}. C'est une possibilité, pas une attente. Chaque acte a de vraies conséquences, et on peut te prendre.` : "";
// ---------- Procès : le village vote le bannissement de quelqu'un ----------
function accuser(a, o, x) {
  const j = jour(minutes()); if (S.question || S.vote || heure() > 18 || a.voyage || o.voyage) return false; const l = residents(), t = `Bannir ${o.nom} du village`, af = nouvelleAffaire(`${a.nom} demande le bannissement ${de(o.nom)}.`, l.map(q => q.nom), { debat: 1, fait: x });
  S.question = { c: "proces", cible: o.nom, x: t, loi: t, par: a.nom, cote: "", j, aff: af?.id || "" }; noter("evenement", `${a.nom} demande que ${o.nom} soit banni${o.g ? "" : "e"} : ${x} Débat à 19 heures, vote à 19 heures 30.`, { h: "Un procès ce soir", a: [a.id, o.id], pub: 1, or: "h" }); annonce("Un procès ce soir", t);
  reprocher(o, a.nom, "veut te faire bannir du village", 35); etablir(`${a.nom} veut faire bannir ${o.nom} : ${x}`, l.map(q => q.nom)); for (const q of l) if (q !== a) q.imprevu = q === o ? `${a.nom} demande au village de te bannir ce soir : ${x} Si le vote passe, tu perds ta maison et ton travail` : `${a.nom} demande au village de bannir ${o.nom} ce soir : ${x} Ta voix compte`; return true;
}
function bannir(o) { noter("evenement", `${o.nom} doit quitter le village ce soir, par décision du vote.`, { h: `${o.nom} est banni${o.g ? "" : "e"}`, a: [o.id], pub: 1, or: "h" }); remplacer(o, `${o.nom} est parti${o.g ? "" : "e"}, chassé${o.g ? "" : "e"} par le vote.`, `Le départ ${de(o.nom)}`, "banni"); }
function coup(a, c) {
  if (!c || !COUPS[c.type] || !coupPossible(a)) return; const o = S.agents.find(q => q !== a && q.nom === c.contre), x = court(c.texte, 700), lui = o?.nom || "", e = a.g ? "" : "e";
  const vus = presents(a.lieu).filter(q => q !== a && q.acte !== "dormir"), cache = ["fouiller", "voler", "saboter", "incendier"].includes(c.type), pris = cache && (vus.length ? Math.random() < .6 : Math.random() < .12), temoins = pris ? (vus.length ? vus : o ? [o] : []) : [];
  if (["fouiller", "reveler", "chantage", "voler", "saboter", "boycott", "menacer", "frapper", "tuer", "incendier", "accuser"].includes(c.type) && (!o || o.mort)) return;
  const su = a.connus.find(q => q.de === lui); if (["reveler", "chantage"].includes(c.type) && !su) return; a.coupJ = jour(minutes());
  const dit = (t, h, qui) => { const n = noter("evenement", t, { h, a: [a.id, ...(o ? [o.id] : [])], or: "h", ...(qui ? {} : { pub: 1 }) }); if (qui) n.vu = qui.map(q => q.id); return n; };
  if (temoins.length) for (const q of temoins) { reprocher(q, a.nom, `s'est fait prendre : ${COUPS[c.type]}${o && q !== o ? `, contre ${lui}` : ""}`, 18); q.imprevu = `tu viens de surprendre ${a.nom} en train de faire ceci : ${COUPS[c.type]}${o ? ` (contre ${q === o ? "toi" : lui})` : ""}. Que fais-tu de ce que tu sais ?`; }
  compter(a, "coups"); S.issues.c = (S.issues.c || 0) + 1;
  if (["menacer", "frapper", "tuer"].includes(c.type)) violenter(a, o, c.type === "tuer" ? "arme" : c.type, x);
  else if (c.type === "incendier") {
    S.ferme[o.poste] = S.tour + enTours(30); o.argent = Math.max(0, o.argent - 25); bouger(o, "stress", 28); dit(`Le feu a pris dans la nuit ou dans un moment d'absence : ${nomLieu(o.poste)}, le lieu de travail ${de(lui)}, est fermé et noirci.${pris ? ` On a vu ${a.nom} s'enfuir.` : ""}`, "Incendie");
    if (pris) reprocher(o, a.nom, "a mis le feu à ton lieu de travail", 60); else dit(`${a.nom} a mis le feu, et personne ne l'a vu${e}. ${x}`, "L'incendiaire", [a]); o.imprevu = `ton lieu de travail a brûlé${pris ? `, et c'est ${a.nom} qui a mis le feu` : ", et ce n'est pas un accident"}`;
    nouvelleAffaire(`Qui a mis le feu chez ${lui} ?`, S.agents.map(q => q.nom), pris ? { fait: `C'est ${a.nom}, on l'a vu.` } : { secret: `C'est ${a.nom}. ${x}` });
  } else if (c.type === "accuser") { if (!accuser(a, o, x)) { a.coupJ = 0; return; } }
  else if (c.type === "fouiller") {
    const vu = !pris && o.secret && Math.random() < .7; if (vu) a.connus.push({ de: lui, x: secretDe(o), t: Math.round(minutes()) });
    dit(vu ? `${a.nom} fouille dans les affaires ${de(lui)} et découvre son secret : ${lui} ${secretDe(o)}.` : pris ? `${a.nom} est surpris${e} à fouiller dans les affaires ${de(lui)}.` : `${a.nom} fouille dans les affaires ${de(lui)}, sans rien trouver.`, vu ? "Un secret découvert" : "Une fouille", [a, ...temoins]);
    if (vu) a.imprevu = `tu connais maintenant le secret de ${lui} : ${secretDe(o)}. Tu peux te taire, lui en parler, t'en servir pour obtenir ce que tu veux, ou tout révéler`;
  } else if (c.type === "reveler") {
    dit(`${a.nom} dit à tout le village que ${lui} ${su.x}.${x ? ` « ${x} »` : ""}`, "Un secret éclate"); etablir(`${lui} ${su.x}. C'est ${a.nom} qui l'a révélé.`, S.agents.map(q => q.nom)); reprocher(o, a.nom, `a révélé ton secret à tout le village`, 45); bouger(o, "stress", 25); bouger(o, "relations", -15);
    for (const q of S.agents) if (q !== a && q !== o) q.rel[o.id] = borne(q.rel[o.id] - 12, -100, 100); o.imprevu = `${a.nom} vient de révéler ton secret à tout le village : tu ${tuSecret(o)}. Tu ne peux plus le cacher. Nier, assumer, contre-attaquer ?`; nouvelleAffaire(`Que faire de ${lui}, maintenant que tout le monde sait que ${lui} ${su.x} ?`, S.agents.map(q => q.nom)); annonce("Un secret éclate", `${lui} ${su.x}.`);
  } else if (c.type === "chantage") {
    dit(`${a.nom} menace ${lui} de révéler son secret. ${x}`, "Chantage", [a, o]); reprocher(o, a.nom, "te fait chanter", 30); bouger(o, "stress", 22); o.imprevu = `${a.nom} connaît ton secret et te menace : ${x} Tu peux céder, refuser, avouer toi-même devant tous, ou chercher de quoi riposter`; nouvelleAffaire(`${lui} va-t-${o.g ? "il" : "elle"} céder au chantage de ${a.nom} ?`, [a.nom, lui], { fait: x });
  } else if (c.type === "voler") {
    const n = Math.min(Math.floor(o.argent), pris ? 0 : alea(8, 20)); if (!pris && !n) return; o.argent -= n; a.argent += n; dit(pris ? `${a.nom} est surpris${e} la main dans la caisse ${de(lui)}.` : `${a.nom} prend ${n} pièces à ${lui} sans être vu${e}.`, pris ? "Pris sur le fait" : "Un vol", [a, ...temoins]);
    if (!pris) { o.imprevu = `il te manque ${n} pièces, et ce n'est pas une erreur de compte : quelqu'un t'a volé${o.g ? "" : "e"}`; nouvelleAffaire(`Qui a volé ${n} pièces à ${lui} ?`, [lui], { secret: `C'est ${a.nom}, sans témoin. Sa raison : ${x}`, fait: `${lui} a découvert le vol.` }); }
  } else if (c.type === "saboter") {
    const ob = S.ville.objets.find(q => q.auteur === lui); if (ob) ob.usure = 100; if (o.projet?.but) o.projet = { ...o.projet, obstacle: `quelqu'un a saboté ton travail : ${court(x, 140)}` }; bouger(o, "stress", 16);
    if (pris) dit(`${a.nom} est surpris${e} en plein sabotage contre ${lui}. ${x}`, "Pris sur le fait", [a, ...temoins]); else { dit(`${a.nom} sabote le travail ${de(lui)} sans être vu${e}. ${x}`, "Un sabotage", [a]); dit(`${lui} découvre que ${ob ? ob.nom + " a été abîmé" : "son travail a été abîmé"} volontairement.`, "Sabotage", [o]); o.imprevu = "quelqu'un a volontairement abîmé ton travail, et tu ne sais pas qui"; nouvelleAffaire(`Qui a saboté le travail ${de(lui)} ?`, [lui], { secret: `C'est ${a.nom}. ${x}` }); }
  } else if (c.type === "rumeur" && x) {
    const cible = pioche(S.agents.filter(q => q !== a && q !== o)); const r = nouvelleRumeur(x, {}); apprendre(a, r.id, x); if (cible) { apprendre(cible, r.id, x, { de: a.nom }); cible.imprevu ||= `${a.nom} vient de te raconter ceci : ${court(x, 180)}`; } dit(`${a.nom} fait courir ce bruit${o ? ` sur ${lui}` : ""} : « ${x} »`, "Une rumeur", cible ? [a, cible] : [a]);
  } else if (c.type === "boycott") {
    dit(`${a.nom} appelle à ne plus rien acheter ni demander à ${lui}. ${x}`, "Boycott"); o.argent = Math.max(0, o.argent - 10); reprocher(o, a.nom, "appelle tout le village à te boycotter", 22); o.imprevu = `${a.nom} appelle tout le village à te boycotter : ${x}`; nouvelleAffaire(`Le village suivra-t-il le boycott lancé par ${a.nom} contre ${lui} ?`, [a.nom, lui, ...residents().map(q => q.nom)]);
  } else if (c.type === "greve") {
    if (a.voyage || S.ferme[a.poste] >= S.tour) return; S.ferme[a.poste] = S.tour + enTours(8); dit(`${a.nom} ferme son lieu de travail jusqu'à nouvel ordre : ${nomLieu(a.poste)}. ${x}`, "En grève"); for (const q of residents()) if (q !== a) q.imprevu ||= `${a.nom} s'est mis${e} en grève, et ceci est fermé : ${nomLieu(a.poste)}. Sa raison : ${x}`; nouvelleAffaire(`${a.nom} en grève : qui cédera ?`, residents().map(q => q.nom), { fait: x });
  } else if (c.type === "tract" && x) {
    garderEcrit({ nom: `le tract ${de(a.nom)}`, de: a.nom, texte: x }, S.agents); dit(`${a.nom} affiche un tract sur la place : « ${x} »`, "Un tract"); for (const q of residents()) if (q !== a && (q === o || opposes(q, a).length)) { q.imprevu ||= `${a.nom} a affiché un tract sur la place : « ${court(x, 240)} »`; }
  }
  bouger(a, "stress", cache || c.type === "chantage" ? 8 : 4); retenir(a, `J'ai fait ceci${o ? ` contre ${lui}` : ""} : ${COUPS[c.type]}. ${court(x, 100)}`);
}
