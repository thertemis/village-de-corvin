// Ce qui se noue entre les habitants : affaires en suspens, textes écrits, rendez-vous et façons d'être ensemble.

// ---------- Le cadre : ce qui est vrai pour tous, rappelé dans chaque consigne ----------
const cadre = () => `LE CADRE, vrai pour tout le monde
- Un petit village français d'aujourd'hui, resté vide pendant des années. La commune a offert un logement et un travail à des volontaires pour le faire revivre.
- Ses habitants, et personne d'autre : ${residents().map(a => `${a.nom} (${a.metier}, ${a.age} ans${a.depuis > 1 ? `, au village depuis le jour ${a.depuis}` : ""})`).join(", ")}.${voyageurs().length ? ` De passage : ${voyageurs().map(a => `${a.nom} (${a.metier})`).join(", ")}.` : ""}
- Le village a rouvert le matin du jour 1, à 7:30. Personne n'y était venu avant et personne ne s'était jamais vu. Nous sommes le jour ${jour(minutes())}${jour(minutes()) === 1 ? ", c'est donc le premier jour : il n'y a pas d'« hier » au village, ni d'habitudes, ni de vieux souvenirs communs" : ""}.
- Quelques clients, patients et élèves viennent des hameaux voisins. Ce sont des figurants sans nom, peu nombreux, qui ne jouent aucun rôle. Une camionnette livre les commerces à l'aube.
- Les habitants se débrouillent entre eux : pas de mairie à qui écrire ni d'autorisation à attendre. Une règle commune se vote. Le seul grand terrain libre est le Grand Pré, et tout le monde n'a pas la même idée de ce qu'il faut en faire. La seule monnaie est la pièce.
- Les choses se font aujourd'hui, demain ou dans les trois jours, jamais dans plusieurs semaines. On fixe toujours un moment précis. Les jours n'ont pas de date ni de nom, seulement un numéro : on dit « ce soir », « demain à 10 heures » ou « jour 3 ».
- Tout est à quelques minutes à pied. On peut s'écrire par téléphone.
- La vie y est réaliste, donc parfois dure : solitude, argent, rancunes, désir, peur. Ni police ni juge sur place : le village se débrouille avec ce que chacun fait.${S.mj.eclipse ? " Seule étrangeté : il arrive que le soleil s'éteigne en plein jour, et que la ville ait changé quand il revient." : ""}`;
const CLAIR = "LANGUE : français courant d'aujourd'hui, correct et simple. Des phrases complètes, comprises à la première lecture par quelqu'un qui n'a rien suivi. On dit les choses concrètement : qui, quoi, où, pourquoi. Pas de métaphore, de proverbe, de sous-entendu, de formule à double sens ni de phrase de roman. Sans tirets longs. Si la personne parle mal, elle parle mal : familier, sec ou grossier, mais compréhensible.";

// ---------- Portrait en mots, sans chiffres à interpréter ----------
const temperament = a => Object.entries(TRAITS).map(([k, [bas, haut]]) => a.traits[k] >= 65 ? accord(haut, a.g) : a.traits[k] <= 35 ? accord(bas, a.g) : "").filter(Boolean).join(", ") || "sans excès";
const projetDe = a => a.projet?.but ? `${a.projet.but}.${a.projet.etape ? ` Prochaine étape : ${a.projet.etape}.` : ""}${a.projet.obstacle ? ` Ce qui coince : ${a.projet.obstacle}.` : ""}` : `encore à préciser, à partir de son envie : ${a.reve}.`;
const besoinsDe = a => { const n = { faim: "a faim", sommeil: a.g ? "est fatigué" : "est fatiguée", stress: "est sous tension", sante: "se sent mal", relations: a.g ? "se sent seul" : "se sent seule", bonheur: "n'a pas le moral", sentiments: "manque d'affection" }; return Object.keys(n).filter(k => (BESOINS[k].inv ? a.b[k] : 100 - a.b[k]) > 65).map(k => n[k]).join(", ") || "va bien"; };
const portrait = a => `${a.nom}, ${a.age} ans, ${a.g ? "homme" : "femme"}, ${a.metier}. Caractère : ${temperament(a)}. Projet : ${projetDe(a)} État : ${besoinsDe(a)}, humeur : ${a.emotion}.${a.maladie ? ` Malade : ${a.maladie.nom}.` : ""} Possède : ${Math.round(a.argent)} pièces${a.objets.length ? ", " + a.objets.join(", ") : ""}.${a.voyage ? ` De passage jusqu'au matin du jour ${a.voyage.fin}, vient ${a.voyage.de}, pour ${a.voyage.but}. Ses idées : ${a.voyage.idee}.` : ""}`;

// ---------- Ce qu'un habitant fait, dit en vrai français ----------
const TROISIEME = { "écris": "écrit", rejoins: "rejoint", vais: "va", prends: "prend", finis: "finit", lis: "lit", sors: "sort", pars: "part", mets: "met", fais: "fait", dis: "dit", attends: "attend", reviens: "revient", viens: "vient", sers: "sert", ouvres: "ouvre", tiens: "tient", vends: "vend", reprends: "reprend" };
const net = (t, a) => { let x = court(t, 140).replace(/[.\s]+$/, ""); if (a && x.toLowerCase().startsWith(a.nom.toLowerCase() + " ")) x = x.slice(a.nom.length + 1);   x = x.replace(/^(il|elle)\s+/i, "");
  // Le modèle écrit parfois « écris » ou « mon » dans une phrase à la 3e personne.
  x = x.replace(/^(\S+)/, m => TROISIEME[m.toLowerCase()] || m).replace(/(^|\s)(me|mon|ma|mes)(?=\s)/g, (m, e, k) => e + { me: "se", mon: "son", ma: "sa", mes: "ses" }[k]).replace(/(^|\s)m'(?=\S)/g, "$1s'");
  if (/^rendez-vous/i.test(x)) x = "a " + x;
  // Une phrase dont le sujet est quelqu'un d'autre ne dit pas ce que fait cette personne.
  if (a && S.agents.some(o => o !== a && x.toLowerCase().startsWith(o.nom.toLowerCase() + " "))) return "";
  return x && x[0].toLowerCase() + x.slice(1); };
const faitQuoi = a => net(a.detail, a) || (a.acte === "voir" ? `va voir ${S.agents[a.cible]?.nom || "quelqu'un"}` : a.acte === "visite" ? `rend visite à ${logent(a.lieu).map(o => o.nom).join(" et ") || "un voisin"}` : acteDe(a).nom);

// ---------- Registre des faits : ce qui est établi, quand, et qui le sait ----------
function etablir(x, sus) { x = court(x, 240); sus = [...new Set(sus)].filter(n => S.agents.some(a => a.nom === n)); if (!x || !sus.length || S.faits.some(f => f.x === x)) return; S.faits.push({ x, sus, t: Math.round(minutes()) }); if (S.faits.length > 80) S.faits.shift(); }
const faitTexte = f => `[jour ${jour(f.t)}, ${horloge(f.t)}] ${f.x}`;
const faitsDe = (a, n = 8) => S.faits.filter(f => f.sus.includes(a.nom)).slice(-n).map(faitTexte).join("\n") || "rien encore";
const faitsPour = g => S.faits.filter(f => f.sus.some(n => g.some(a => a.nom === n))).slice(-12).map(f => { const i = g.filter(a => !f.sus.includes(a.nom)).map(a => a.nom); return `- ${faitTexte(f)}${i.length ? ` (${i.join(" et ")} ne le sait pas)` : ""}`; }).join("\n") || "- aucun";
// La dernière conversation de chacun, avec qui l'a entendue : personne ne peut se contredire sans le savoir.
function conversationsDe(g, n = 3) {
  const l = new Set(); for (const a of g) for (const e of S.journal.filter(e => e.d && e.a.includes(a.id) && nomA(a.id, e.t) === a.nom && minutes() - e.t < 1440).slice(-2)) l.add(e);
  return [...l].sort((x, y) => x.n - y.n).slice(-n).map(e => { const la = e.a.map(i => nomA(i, e.t)), hors = g.filter(a => !la.includes(a.nom)).map(a => a.nom); return `[jour ${jour(e.t)}, ${horloge(e.t)}, ${nomLieu(e.l || "place")}, entre ${la.join(" et ")}${hors.length ? `. ${hors.join(" et ")} n'y était pas et n'en sait rien` : ""}]\nRésumé : ${e.x}\nLes derniers mots :\n${e.d.slice(-8).map(q => `${nomA(q.a, e.t)} : ${court(q.x, 260)}`).join("\n")}`; }).join("\n\n") || "aucune";
}

// ---------- Objets et pièces : on ne donne que ce qu'on a ----------
const COMMERCES = ["echoppe", "magasin", "pharmacie", "bar"];
function transferer(l, g, lieu) {
  const faits = [];
  for (const t of (Array.isArray(l) ? l : []).slice(0, 4)) {
    const de = g.find(a => a.nom === t?.de), vers = g.find(a => a.nom === t?.a); if (!de || !vers || de === vers) continue;
    const s = Math.floor(borne(nombre(t.pieces), 0, Math.min(100, de.argent))), quoi = court(t.objet, 50), cle = x => x.toLowerCase().replace(/^(un|une|le|la|les|des|du|de la|l'|son|sa)\s*/, "");
    const i = quoi ? de.objets.findIndex(o => cle(o).includes(cle(quoi)) || cle(quoi).includes(cle(o))) : -1, stock = quoi && i < 0 && de.poste === lieu && COMMERCES.includes(lieu); let donne = "";
    if (i >= 0) donne = de.objets.splice(i, 1)[0]; else if (stock) donne = quoi; if (donne) { vers.objets.push(donne); if (vers.objets.length > 6) vers.objets.shift(); }
    if (s) { de.argent -= s; vers.argent += s; } if (s || donne) noter("activite", `${de.nom} donne ${[s && `${s} pièce${s > 1 ? "s" : ""}`, donne].filter(Boolean).join(" et ")} à ${vers.nom}.`, { a: [de.id, vers.id], l: lieu }), faits.push(`${[s && `${s} pièce${s > 1 ? "s" : ""}`, donne].filter(Boolean).join(" et ")} à ${vers.nom}`);
  }
  return faits.join(", ");
}

// Tours d'action : d'abord ceux qu'un rendez-vous ou un événement presse, puis les autres. Le premier change à chaque tour.
const suivantAAgir = () => S.agents.filter(a => a.decide !== S.tour && !a.mort).sort((x, y) => { const p = a => a.rdv && a.rdv.t <= minutes() + S.pas ? 0 : a.imprevu ? 1 : 2, n = S.agents.length, o = a => (a.id - S.tour % n + n) % n; return p(x) - p(y) || o(x) - o(y); })[0];
// Ce que les autres viennent de faire ce tour-ci, et seulement ce que cette personne a pu voir.
function vuCeTour(a) {
  return S.agents.filter(o => o !== a && o.decide === S.tour && o.acte !== "dormir").map(o => o.acte === "voir" && o.cible === a.id ? `${o.nom} vient te voir${o.lieu === a.lieu && o.avant !== a.lieu ? " et arrive ici" : ""}.` : o.avant === a.lieu && o.lieu !== a.lieu ? `${o.nom} vient de partir, direction : ${nomLieu(o.lieu)}.` : o.lieu === a.lieu && o.avant !== a.lieu ? `${o.nom} arrive ici (${acteDe(o).nom}).` : o.lieu === a.lieu ? `${o.nom} est toujours là (${acteDe(o).nom}).` : "").filter(Boolean).join(" ");
}
// Celui qui veut voir quelqu'un le suit là où il va vraiment.
function rejoindre() {
  const fin = new Map(), but = (a, vus) => {
    if (fin.has(a)) return fin.get(a); const o = a.acte === "voir" && a.cible != null ? S.agents[a.cible] : null; if (!o || vus.has(a)) return a.lieu; vus.add(a); return but(o, vus);
  };
  for (const a of S.agents) {
    if (a.acte !== "voir" || a.cible == null) continue; const l = but(a, new Set()); fin.set(a, l); if (l === a.lieu) continue;
    trajet(a, l); piste({ i: a.id, l, p: a.place, c: a.acte }); const e = S.journal.findLast(e => e.k === "activite" && e.tr === S.tour && e.a[0] === a.id); if (e) e.l = l;
  }
}

// ---------- Façons d'être ensemble : e = effets sur chacun, l = effet sur les liens ----------
const ECHANGES = {
  discuter:    { nom: "Conversation", inf: "parler de ce qui les occupe", e: { relations: 4 }, l: 0 },
  confier:     { nom: "Confidence", inf: "se confier, avouer un secret ou une faiblesse", e: { sentiments: 9, stress: -7 }, l: 4 },
  disputer:    { nom: "Dispute", inf: "s'affronter pour de bon, jusqu'aux mots de trop", e: { stress: 12, bonheur: -5 }, l: -12 },
  reconcilier: { nom: "Réconciliation", inf: "s'excuser, pardonner ou refuser le pardon", e: { sentiments: 9, stress: -9, bonheur: 5 }, l: 7 },
  seduire:     { nom: "Rapprochement", inf: "se plaire, se troubler, être repoussé", e: { sentiments: 11, bonheur: 5 }, l: 4 },
  marchander:  { nom: "Marché", inf: "négocier un prix, un service, une part", e: { stress: 2 }, l: 0 },
  aider:       { nom: "Coup de main", inf: "réparer, porter, soigner, tirer l'autre d'un mauvais pas", e: { relations: 7, bonheur: 6 }, l: 5 },
  enseigner:   { nom: "Leçon", inf: "apprendre un geste ou un savoir à l'autre, avec ses ratés", e: { education: 9 }, l: 3 },
  jouer:       { nom: "Jeu", inf: "jouer une vraie partie ou tenir un pari, avec un gagnant et un perdant", e: { bonheur: 11, stress: -8 }, l: 3 },
  defier:      { nom: "Défi", inf: "se mesurer, relever un défi sous les yeux des autres", e: { bonheur: 4, stress: 4 }, l: -2 },
  lire:        { nom: "Lecture à voix haute", inf: "lire un texte en entier et y réagir", e: { education: 5, sentiments: 6 }, l: 2 },
  fabriquer:   { nom: "Ouvrage commun", inf: "fabriquer, cuisiner ou répéter quelque chose ensemble", e: { bonheur: 7, relations: 7 }, l: 4 },
  enqueter:    { nom: "Enquête", inf: "chercher un indice, fouiller, interroger, vérifier une hypothèse", e: { education: 5, stress: 2 }, l: 2 },
  comploter:   { nom: "Complot", inf: "préparer un coup dans le dos de quelqu'un", e: { stress: 4, relations: 6 }, l: 4 },
  celebrer:    { nom: "Moment partagé", inf: "trinquer, chanter, danser, partager un repas", e: { bonheur: 11, relations: 9, stress: -7 }, l: 4 },
  affronter:   { nom: "Explication", inf: "demander des comptes, accuser, se défendre", e: { stress: 9 }, l: -7 },
};
const STATUTS = ["amis", "complices", "rivaux", "brouillés", "amoureux", "associés", "maître et élève", "protecteur et protégé", "méfiants", "ennemis"];

// ---------- Affaires : une question ouverte, ce qu'on en sait, et un dénouement ----------
const ouvertes = () => S.affaires.filter(q => !q.clos);
const affairesDe = a => ouvertes().filter(q => q.qui.includes(a.nom));
const affaireTexte = q => `[${q.id}] ${q.x} (${q.qui.join(", ")}). Où on en est : ${q.fait || "rien n'est encore établi"}.${q.n ? ` Déjà abordée ${q.n} fois.` : ""}`;
function nouvelleAffaire(x, qui, plus = {}) {
  x = court(x, 220); qui = [...new Set(qui)].filter(n => S.agents.some(a => a.nom === n)); if (!x || !qui.length) return null;
  const q = { id: "q" + (++S.nq), x, qui, fait: "", n: 0, t: Math.round(minutes()), clos: "", ...plus }; S.affaires.push(q);
  // Trop d'histoires ouvertes n'en font aucune : la plus ancienne s'éteint d'elle-même.
  const o = ouvertes().filter(z => !z.debat); if (o.length > 7) { o[0].clos = "Plus personne n'y pense."; o[0].tc = Math.round(minutes()); } if (S.affaires.length > 60) S.affaires.splice(0, 1);
  dispatchEvent(new Event("culture")); return q;
}
function majAffaires(l, noms, sujet) {
  for (const z of (Array.isArray(l) ? l : []).slice(0, 3)) {
    let q = S.affaires.find(o => o.id === z?.id && !o.clos); const fait = court(z?.fait, 280);
    if (!q) { if (/^q\d/.test(z?.id || "") || z?.clos === true) continue; q = nouvelleAffaire(z?.question, noms); if (!q) continue; }
    if (fait) q.fait = fait; q.qui = [...new Set([...q.qui, ...noms])].slice(0, 8);
    if (z.clos === true && !q.debat) { q.clos = fait || q.fait || "L'affaire est réglée."; q.tc = Math.round(minutes()); }
  }
  if (sujet) sujet.n++; dispatchEvent(new Event("culture"));
}

// ---------- Textes : une lettre, un tract ou une affiche a un contenu, écrit une fois pour toutes ----------
function garderEcrit(z, lecteurs) {
  const x = court(z?.texte, 1600), nom = court(z?.nom, 80); let e = S.ecrits.find(q => q.id === z?.id);
  if (!e) { if (!x || !nom) return null; e = { id: "t" + (++S.nq), nom, de: court(z?.de, 60), x, lus: [], t: Math.round(minutes()) }; S.ecrits.push(e); if (S.ecrits.length > 50) S.ecrits.shift(); }
  for (const a of lecteurs) if (!e.lus.includes(a.nom)) { e.lus.push(a.nom); retenir(a, `J'ai pris connaissance du texte « ${e.nom} » : ${e.x}`); }
  dispatchEvent(new Event("culture")); return e;
}

// ---------- Rendez-vous : ce qui est convenu a vraiment lieu ----------
function fixerRdv(r, g, aff) {
  const qui = g.filter(a => (Array.isArray(r?.qui) ? r.qui : []).includes(a.nom)), quoi = court(r?.quoi, 140); if (!quoi || qui.length < 2 || !LIEUX[r.lieu]) return;
  const J = jour(minutes()), dit = String(r.jour ?? ""), k = /demain/i.test(dit) ? J + 1 : +/\d+/.exec(dit)?.[0] || J; let t = minuteDe(r.heure); if (t != null && k > J && k <= J + 3) t += (k - J) * 1440; if (t == null || t < minutes() + S.pas) t = S.base + S.pas; const h = LIEUX[r.lieu].h, hh = t / 60 % 24; if (h && !(hh >= h[0] && hh < h[1]) && !(hh + 24 < h[1])) return;
  for (const a of qui) { a.rdv = { t, l: r.lieu, quoi, avec: qui.filter(o => o !== a).map(o => o.nom), aff: aff?.id || "" }; a.engagements.push({ t: Math.round(minutes()), x: `${quoi}, ${jour(t) > J ? `jour ${jour(t)}, ` : ""}${horloge(t)}, ${nomLieu(r.lieu)} (avec ${a.rdv.avec.join(" et ")})` }); if (a.engagements.length > 4) a.engagements.shift(); }
}
// Vrai si le rendez-vous occupe l'habitant ce tour-ci.
function tenirRdv(a) {
  const r = a.rdv; if (!r) return false; const t = minutes();
  if (t < r.t - S.pas / 2) return false;
  if (t > r.t + 90 || !ouvert(r.l) || !S.agents.some(o => r.avec.includes(o.nom))) {
    a.rdv = null; if (a.lieu === r.l && a.acte === "ensemble") { retenir(a, `J'ai attendu ${r.avec.join(" et ")} pour ${r.quoi}, en vain.`); a.imprevu ||= `${r.avec.join(" et ")} n'est pas venu au rendez-vous : ${r.quoi}`; } return false;
  }
  if (a.acte !== "ensemble" || a.lieu !== r.l) { agir(a, { k: "ensemble", l: r.l, c: 0 }, court(`rejoint ${r.avec.join(" et ")} : ${r.quoi}`, 140)); noter("activite", `${a.nom} : ${a.detail}.`, { a: [a.id], l: r.l }); }
  a.decide = S.tour; a.reveil = false; return true;
}

// ---------- Page ----------
function pageAffaires() {
  const l = S.affaires.slice().reverse(), carte = q => `<article><h3>${esc(q.x)}</h3><p class="meta">${esc((q.qui || []).join(", "))}, depuis le ${moment(q.t)}</p><p>${q.clos ? "Dénouement : " + esc(q.clos) : q.fait ? "Où on en est : " + esc(q.fait) : "Rien n'est encore établi."}</p></article>`, o = l.filter(q => !q.clos), c = l.filter(q => q.clos);
  return `<h2>En suspens</h2>${o.map(carte).join("") || "<p>Aucune affaire en cours.</p>"}${c.length ? `<h2>Dénouées</h2>${c.map(carte).join("")}` : ""}`;
}
const pageEcrits = () => S.ecrits.filter(e => (e.lus || []).length).reverse().map(e => `<article><h3>${esc(e.nom)}</h3><p class="meta">${e.de ? `De ${esc(e.de)}, ` : ""}${moment(e.t)}. Lu par ${esc(e.lus.join(", "))}</p><p class="texte">${esc(e.x)}</p></article>`).join("");
