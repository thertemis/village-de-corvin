// Ce qui se noue entre les habitants : affaires en suspens, textes écrits, rendez-vous et façons d'être ensemble.

// ---------- Façons d'être ensemble : e = effets sur chacun, l = effet sur les liens ----------
const ECHANGES = {
  discuter:    { nom: "Conversation", inf: "parler de ce qui les occupe", e: { relations: 4 }, l: 1 },
  confier:     { nom: "Confidence", inf: "se confier, avouer un secret ou une faiblesse", e: { sentiments: 9, stress: -7 }, l: 4 },
  disputer:    { nom: "Dispute", inf: "s'affronter pour de bon, jusqu'aux mots de trop", e: { stress: 9, bonheur: -5 }, l: -5 },
  reconcilier: { nom: "Réconciliation", inf: "s'excuser, pardonner ou refuser le pardon", e: { sentiments: 9, stress: -9, bonheur: 5 }, l: 7 },
  seduire:     { nom: "Rapprochement", inf: "se plaire, se troubler, être repoussé", e: { sentiments: 11, bonheur: 5 }, l: 4 },
  marchander:  { nom: "Marché", inf: "négocier un prix, un service, une part", e: { stress: 2 }, l: 0 },
  aider:       { nom: "Coup de main", inf: "réparer, porter, soigner, tirer l'autre d'un mauvais pas", e: { relations: 7, bonheur: 6 }, l: 5 },
  enseigner:   { nom: "Leçon", inf: "apprendre un geste ou un savoir à l'autre, avec ses ratés", e: { education: 9 }, l: 3 },
  jouer:       { nom: "Jeu", inf: "jouer une vraie partie ou tenir un pari, avec un gagnant et un perdant", e: { bonheur: 11, stress: -8 }, l: 3 },
  defier:      { nom: "Défi", inf: "se mesurer, relever un défi sous les yeux des autres", e: { bonheur: 4, stress: 4 }, l: 0 },
  lire:        { nom: "Lecture à voix haute", inf: "lire un texte en entier et y réagir", e: { education: 5, sentiments: 6 }, l: 2 },
  fabriquer:   { nom: "Ouvrage commun", inf: "fabriquer, cuisiner ou répéter quelque chose ensemble", e: { bonheur: 7, relations: 7 }, l: 4 },
  enqueter:    { nom: "Enquête", inf: "chercher un indice, fouiller, interroger, vérifier une hypothèse", e: { education: 5, stress: 2 }, l: 2 },
  comploter:   { nom: "Complot", inf: "préparer un coup dans le dos de quelqu'un", e: { stress: 4, relations: 6 }, l: 4 },
  celebrer:    { nom: "Moment partagé", inf: "trinquer, chanter, danser, partager un repas", e: { bonheur: 11, relations: 9, stress: -7 }, l: 4 },
  affronter:   { nom: "Explication", inf: "demander des comptes, accuser, se défendre", e: { stress: 7 }, l: -2 },
};
const STATUTS = ["amis", "complices", "rivaux", "brouillés", "amoureux", "associés", "maître et élève", "protecteur et protégé", "méfiants"];

// ---------- Affaires : une question ouverte, ce qu'on en sait, et un dénouement ----------
const ouvertes = () => S.affaires.filter(q => !q.clos);
const affairesDe = a => ouvertes().filter(q => q.qui.includes(a.nom));
const affaireTexte = q => `[${q.id}] ${q.x} (${q.qui.join(", ")}). Où on en est : ${q.fait || "rien n'est encore établi"}.${q.n ? ` Déjà abordée ${q.n} fois.` : ""}`;
function nouvelleAffaire(x, qui, plus = {}) {
  x = court(x, 220); qui = [...new Set(qui)].filter(n => S.agents.some(a => a.nom === n)); if (!x || !qui.length) return null;
  const q = { id: "q" + (++S.nq), x, qui, fait: "", n: 0, t: Math.round(minutes()), clos: "", ...plus }; S.affaires.push(q);
  // Trop d'histoires ouvertes n'en font aucune : la plus ancienne s'éteint d'elle-même.
  const o = ouvertes(); if (o.length > 7) { o[0].clos = "Plus personne n'y pense."; o[0].tc = Math.round(minutes()); } if (S.affaires.length > 60) S.affaires.splice(0, 1);
  dispatchEvent(new Event("culture")); return q;
}
function majAffaires(l, noms, sujet) {
  for (const z of (Array.isArray(l) ? l : []).slice(0, 3)) {
    let q = S.affaires.find(o => o.id === z?.id && !o.clos); const fait = court(z?.fait, 280);
    if (!q) { if (/^q\d/.test(z?.id || "") || z?.clos === true) continue; q = nouvelleAffaire(z?.question, noms); if (!q) continue; }
    if (fait) q.fait = fait; q.qui = [...new Set([...q.qui, ...noms])].slice(0, 8);
    if (z.clos === true) { q.clos = fait || q.fait || "L'affaire est réglée."; q.tc = Math.round(minutes()); }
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
  let t = minuteDe(r.heure); if (t == null || t < minutes() + S.pas) t = S.base + S.pas; const h = LIEUX[r.lieu].h, hh = t / 60 % 24; if (h && !(hh >= h[0] && hh < h[1]) && !(hh + 24 < h[1])) return;
  for (const a of qui) { a.rdv = { t, l: r.lieu, quoi, avec: qui.filter(o => o !== a).map(o => o.nom), aff: aff?.id || "" }; a.engagements.push({ t: Math.round(minutes()), x: `${quoi}, ${horloge(t)}, ${nomLieu(r.lieu)} (avec ${a.rdv.avec.join(" et ")})` }); if (a.engagements.length > 4) a.engagements.shift(); }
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
