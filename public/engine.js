// État de la simulation et règles de vie. Aucun appel à Claude ici.
const pioche = t => t[Math.floor(Math.random() * t.length)];
const alea = (a, b) => Math.round(a + Math.random() * (b - a));
const borne = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const nombre = (v, d = 0) => Number.isFinite(+v) ? +v : d;
const court = (v, n = 300) => { v = (typeof v === "string" || typeof v === "number" ? String(v) : "").trim(); return v.length > n ? v.slice(0, n - 1) + "…" : v; };
const melange = t => t.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

let S = null;

function skinDepart(a) {
  const c = ["court", "court", "long", "chignon"][a.look.coupe];
  return { haut: a.g ? pioche(["pull", "chemise", "veste"]) : pioche(["robe", "pull", "chemise"]), couleur: TEINTES[a.id], couleur2: "#fff4dc", motif: "uni", bas: "pantalon", couleurBas: pioche(["#4a4058", "#6b4a35", "#39506b"]), coupe: c, couleurCheveux: a.look.chev, barbe: a.g && Math.random() < .3 ? "barbe" : "aucune", chapeau: "aucun", couleurChapeau: "#c9a45c", accessoire: "aucun", couleurAccessoire: "#d8412f" };
}
// Les parties commencées avant les tenues restent lisibles.
function completer(s) {
  s.ville ||= { n: 0, objets: [], teintes: {}, noms: {}, sol: "herbe" }; s.pistes ||= []; s.cles ||= {}; s.chroniques ||= { h: [], j: [], s: [] };
  for (const a of s.agents) { a.durables ||= []; a.engagements ||= []; a.fils ||= {}; a.main ||= null; a.skin ||= skinDepart(a); a.style ||= ""; a.tenue ||= "tenue de voyage"; a.tenueTour ||= 0; a.reflechit = false; }
  s.pas ||= 30; if (Array.isArray(s.flux)) s.flux = s.flux.length ? { noms: [], perso: s.flux.map(u => ({ nom: String(u).replace(/^https?:\/\/(www\.)?/, "").split("/")[0].slice(0, 40), url: u })) } : null; s.flux ||= null; s.mots ||= []; s.oeuvres ||= []; s.rumeurs ||= []; s.votes ||= []; s.vote ||= null; s.anciens ||= []; s.journaux ||= []; s.sondages ||= []; s.temoins ||= []; s.paris ||= []; s.stats ||= []; s.chantiers ||= []; s.fete ||= null; s.sujets ||= []; s.compte ||= { h: 0, c: 0, v: 0, r: 0 }; s.arrivee ||= jourDe(s); s.scene ||= 0; s.matin ||= 0; s.entretien ||= 0; s.nr ||= 0; s.carnet ||= []; s.voyages ??= .35; s.passage ||= 0; s.animation ??= 1; s.nom ||= ""; s.nq ||= 0; s.ecrits ||= []; s.faits ||= [];
  if (!s.affaires) { const noms = s.agents.map(a => a.nom), f = s.agents.flatMap(a => Object.values(a.fils || {})).filter(q => q?.x && s.base - q.t < 1440).sort((x, y) => y.t - x.t)[0], x = f?.x || s.mj.intrigue; s.affaires = x ? [{ id: "q" + ++s.nq, x, qui: f ? noms.filter((n, i) => Object.values(s.agents[i].fils || {}).some(q => q.x === x)) : noms, fait: "", n: 1, t: f?.t || s.base, clos: "" }] : []; }
  s.mj.plumes ??= 12; s.mj.dort ||= 0; s.mj.faveurs ||= 0; s.mj.dernier ??= -99; s.mj.question ||= "";
  const libres = melange(INTERETS.filter(x => !s.agents.some(a => a.interet === x)));
  for (const a of s.agents) { a.plan ||= []; a.planJ ||= 0; a.etape ??= -1; a.reve_ ||= ""; a.sait ||= []; a.abonne ||= ""; a.archive ||= a.souvenirs.slice(); a.interet ||= libres.pop() || INTERETS[0]; a.refl ||= { j: 0, n: 0 }; a.oeuvreJ ||= 0; a.creeJ ||= 0; a.lectures ||= []; a.depuis ||= 1; a.imprevu ||= ""; a.vif ||= 0; a.occ ||= []; a.rdv ||= null; a.projet ||= null; a.cible ??= null; a.garde ||= 0; }
<<<<<<< HEAD
  return s;
=======
  armer(s); return s;
>>>>>>> main
}
const jourDe = s => Math.floor(s.base / 1440) + 1;
const dire_ = v => MOTS[v] || v;
const descTenue = s => [`${s.haut} ${s.motif === "uni" ? "uni" + (s.haut === "robe" || s.haut === "chemise" || s.haut === "veste" || s.haut === "salopette" ? "e" : "") : "à " + s.motif}`, s.haut !== "robe" && s.haut !== "salopette" && s.bas, dire_(s.coupe), s.barbe !== "aucune" && s.barbe, s.chapeau !== "aucun" && dire_(s.chapeau), s.accessoire !== "aucun" && dire_(s.accessoire)].filter(Boolean).join(", ");
// N'accepte que des pièces connues et des couleurs valides.
function changerTenue(a, t) {
  if (!t || typeof t !== "object") return false;
  const s = { ...a.skin };
  for (const k in GARDE_ROBE) if (GARDE_ROBE[k].includes(t[k])) s[k] = t[k];
  for (const k of COULEURS) if (/^#[0-9a-f]{6}$/i.test(t[k])) s[k] = t[k].toLowerCase();
  const change = JSON.stringify(s) !== JSON.stringify(a.skin); if (!change) return false;
  a.skin = s; a.tenue = court(t.nom, 60) || "nouvelle tenue"; a.style = court(t.style, 160) || a.style; a.tenueTour = S.tour;
  noter("tenue", `${court(t.raison, 200) || "Envie de changement."} (${descTenue(s)})`, { a: [a.id], h: `${a.nom} change de tenue : ${a.tenue}` });
  piste({ i: a.id, s }); retenir(a, `J'ai changé de tenue : ${a.tenue}.`); dispatchEvent(new CustomEvent("tenue", { detail: a })); return true;
}

function nouveauVillage(o = {}) {
  const nb = borne(Math.round(o.nb || 4), 2, 6), tous = Array.from({ length: nb }, (_, i) => i);
  const metiers = melange(METIERS), genres = melange(tous.map(i => i % 2)), reves = melange(REVES), manies = melange(MANIES);
  const noms = [melange(NOMS[0]), melange(NOMS[1])];
  const agents = genres.map((g, i) => ({
    id: i, nom: noms[g].pop(), g, age: alea(22, 63), metier: metiers[i].nom[g], poste: metiers[i].l,
    traits: Object.fromEntries(Object.keys(TRAITS).map(t => [t, alea(10, 90)])),
    reve: reves[i], manie: manies[i],
    look: { peau: pioche(["#f3c9a5", "#d99e72", "#a86b43", "#7b4a2e", "#f0bb95"]), chev: pioche(["#2b1b17", "#6b3a1e", "#c98a2e", "#a33b1f", "#8d8d92"]), coupe: g ? alea(0, 1) : alea(2, 3) },
    b: { faim: alea(30, 55), sante: alea(75, 95), sommeil: alea(70, 95), relations: alea(30, 60), sentiments: alea(35, 65), education: alea(20, 65), bonheur: alea(40, 70), stress: alea(15, 45) },
    argent: alea(30, 70), objets: [], maladie: null, rel: Object.fromEntries(tous.filter(j => j !== i).map(j => [j, 0])),
    emotion: "au réveil", pensee: "", intention: "", strategie: "", priorites: [], souvenirs: [], messages: [], evolution: [],
    acte: "repos", detail: "", lieu: "maison" + i % 4, x: LIEUX["maison" + i % 4].x, y: RUES[LIEUX["maison" + i % 4].r], chemin: [], decide: 0,
  }));
  return completer({
    v: 1, id: "v" + Date.now().toString(36), cree: Date.now(), maj: 0, tour: 1, base: 450, frac: 0, phase: "decide", appels: 0, n: 0, rythme: o.rythme || 10, pas: o.pas || 30, nom: court(o.nom, 60), flux: o.flux || null, voyages: o.voyages ?? .35, animation: o.animation ?? 1,
    agents, regles: { faim: 1, fatigue: 1, stress: 1, prix: 1, salaires: 1 }, meteo: "soleil", ferme: {}, lois: [], journal: [],
    mj: { humeur: "impatient d'entrer en scène", estime: 50, intrigue: "", promesse: "", mot: "", chat: [] },
  });
}

const minutes = () => S.base + S.frac * S.pas;
const enTours = h => Math.max(1, Math.round(h * 60 / S.pas));      // heures de village -> tours
const horloge = m => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(Math.floor(m % 60)).padStart(2, "0");
const jour = m => Math.floor(m / 1440) + 1;
const heure = () => (minutes() / 60) % 24;
const nuit = () => heure() >= 22 || heure() < 6.5;
function ouvert(id) {
  if (S.ferme[id] >= S.tour || interdit(id)) return false;
  const o = LIEUX[id].h; if (!o) return true;
  const h = heure(); return (h >= o[0] && h < o[1]) || h + 24 < o[1];
}
// Les voyageurs occupent les dernières places du tableau, et la rendent en partant.
const residents = () => S.agents.filter(a => !a.voyage), voyageurs = () => S.agents.filter(a => a.voyage);
const chez = a => "maison" + (a.voyage?.hote ?? a.id) % 4, logent = id => residents().filter(a => chez(a) === id);
// Qui tenait la place i à la minute t, même s'il est parti depuis.
const personne = (i, t = Infinity) => S.anciens.filter(q => q.id === +i && t < q.t).sort((a, b) => a.t - b.t)[0] || S.agents[i] || S.anciens.findLast(q => q.id === +i);
// Le nom que portait l'habitant i à la minute t : il a pu partir depuis.
const nomA = (i, t) => personne(i, t)?.nom || "?";
const nomLieu = id => S.ville.noms[id] ? S.ville.noms[id] : /^maison/.test(id) ? (logent(id).length ? "Chez " + logent(id).map(a => a.nom).join(" et ") : "Maison à louer") : LIEUX[id].nom;
const de = n => /^[AEIOUYÉÈÊÂÎÏaeiouyéè]/.test(n) ? "d'" + n : "de " + n;
const arrive = a => !a.chemin.length;
const presents = id => S.agents.filter(a => a.lieu === id && arrive(a));
const lien = v => v <= -60 ? "hostilité" : v <= -20 ? "tension" : v < 20 ? "connaissance" : v < 45 ? "bonne entente" : v < 75 ? "amitié" : "lien très fort";

// L'enregistrement : une image clé par demi-heure, puis chaque départ, tenue, météo ou changement de ville.
function piste(e) { S.pistes.push({ t: Math.round(minutes() * 100) / 100, tr: S.tour, ...e }); }
function poserCle() {
  S.cles[S.tour] = { t: S.base, w: S.meteo, vn: S.ville.n, a: S.agents.map(a => ({ l: a.lieu, p: a.place ?? 1, c: a.acte, o: a.objet, s: a.skin })) };
  for (const n in S.cles) if (n < S.tour - 30) delete S.cles[n]; S.pistes = S.pistes.filter(e => e.tr >= S.tour - 2);
}
const acteDe = a => { if (a.acte !== "objet") return ACTES[a.acte]; const o = S.ville.objets.find(q => q.id === a.objet); return o ? { nom: "profite de : " + o.nom, inf: `${o.usage || "profiter de"} (${o.nom})`, e: o.effets || {} } : ACTES.objet; };

// Le journal : k = evenement | discussion | pensee | intention | activite | regle | evolution
function noter(k, x, plus = {}) {
  const { pub, or, ...p } = plus, e = { n: ++S.n, t: Math.round(minutes()), tr: S.tour, k, x, a: [], ...p };
  if (k === "evenement" || k === "regle") {
    e.or = or || ORIGINE || "r"; S.compte[e.or]++;
    if (!pub && (e.l || e.a.length)) e.vu = S.agents.filter(a => e.a.includes(a.id) || arrive(a) && a.acte !== "dormir" && a.lieu === (e.l || S.agents[e.a[0]].lieu)).map(a => a.id);
  }
  S.journal.push(e);
  if (S.journal.length > 160) S.journal.splice(0, S.journal.length - 160);
  if (typeof culture === "function") culture(e);
  dispatchEvent(new CustomEvent("journal", { detail: e })); return e;
}
let ORIGINE = null;                                              // qui agit en ce moment : h habitant, c Corvin, v spectateur, r règle
const connait = (a, e) => !e.vu || e.vu.includes(a.id);
function retenir(a, t) { t = court(t, 200); if (!t) return; const m = { t: Math.round(minutes()), x: t }; a.souvenirs.push(m); if (a.souvenirs.length > 16) a.souvenirs.shift(); a.archive.push(m); if (a.archive.length > 260) a.archive.shift(); }
// Les souvenirs anciens reviennent quand la situation leur ressemble.
const VIDES = new Set("avec dans pour sans mais plus tout tous cette cela elle elles nous vous leur leurs être avoir fait faire comme très bien aussi alors quand encore chez choisi choix suis était sont ai une des les aux".split(" "));
const mots_ = t => new Set((String(t).toLowerCase().match(/[\p{L}]{4,}/gu) || []).filter(m => !VIDES.has(m)).map(m => m.slice(0, 7)));
function rappel(a, texte, n = 4) {
  const q = mots_(texte), rec = new Set(a.souvenirs.slice(-9)); if (!q.size) return [];
  return a.archive.filter(s => !rec.has(s) && !a.souvenirs.slice(-9).some(r => r.x === s.x)).map(s => [[...mots_(s.x)].filter(m => q.has(m)).length, s]).filter(p => p[0] > 1).sort((x, y) => y[0] - x[0] || y[1].t - x[1].t).slice(0, n).map(p => p[1]).sort((x, y) => x.t - y.t);
}
function bouger(a, k, d) { if (BESOINS[k]) a.b[k] = borne(a.b[k] + d); }

// Fait vivre les corps pendant m minutes de village.
function vivre(m) {
  const h = m / 60, r = S.regles;
  for (const a of S.agents) {
    const b = a.b, acte = arrive(a) ? acteDe(a) : null, dort = acte && a.acte === "dormir";
    for (const k in BESOINS) {
      let v = BESOINS[k].v;
      if (k === "faim") v *= r.faim * (dort ? .5 : 1);
      if (k === "sommeil") v *= dort ? 0 : r.fatigue;
      if (k === "stress") v *= r.stress;
      if (dort && (k === "relations" || k === "bonheur" || k === "sentiments")) v *= .3;
      if (acte?.e[k]) v += acte.e[k];
      b[k] = borne(b[k] + v * h);
    }
    if (acte?.g) a.argent += acte.g * r.salaires * h;
    if (b.faim > 85) { bouger(a, "sante", -3 * h); bouger(a, "bonheur", -4 * h); }
    if (b.sommeil < 15) { bouger(a, "sante", -2 * h); bouger(a, "stress", 4 * h); }
    if (b.stress > 80) bouger(a, "bonheur", -3 * h);
    if (a.maladie) {
      bouger(a, "sante", -a.maladie.g * 1.6 * h); bouger(a, "bonheur", -a.maladie.g * h);
      a.maladie.reste -= h * (1 + (acte?.soin || 0) * 5 + (dort ? .5 : 0));
      if (a.maladie.reste <= 0) { noter("evenement", `${a.nom} est rétabli${a.g ? "" : "e"} : ${a.maladie.nom}, c'est fini.`, { a: [a.id], h: "Guérison" }); retenir(a, `Je suis guéri${a.g ? "" : "e"} de : ${a.maladie.nom}.`); a.maladie = null; }
    }
  }
}

// Déplacements le long des rues.
function trajet(a, id) {
  if (a.lieu === id && a.place != null) return;
  const pris = S.agents.filter(o => o !== a && o.lieu === id).map(o => o.place);
  a.place = [1, 2, 0, 3, 4, -1, 5, -2].find(p => !pris.includes(p)) ?? 0; a.lieu = id; a.chemin = chemin(a, id, a.place);
}
// Chemin par les rues, du point p jusqu'à une place devant un lieu.
function chemin(p, id, place) {
  const but = LIEUX[id], y = RUES[but.r], x = but.x + (place - 1.5) * 58, a = { x: p.x, y: p.y, chemin: [] };
  let cy = RUES.reduce((m, r) => Math.abs(r - a.y) < Math.abs(m - a.y) ? r : m);
  if (a.y !== cy) a.chemin.push([a.x, cy]);
  if (cy !== y) {
    const rx = RUELLES.reduce((m, r) => Math.abs(r - a.x) + Math.abs(r - x) < Math.abs(m - a.x) + Math.abs(m - x) ? r : m);
    a.chemin.push([rx, cy], [rx, y]);
  }
  a.chemin.push([x, y]); return a.chemin;
}
function marcher(ms) {
  for (const a of S.agents) {
    let d = ms * .085;
    while (d > 0 && a.chemin.length) {
      const [x, y] = a.chemin[0], dx = x - a.x, dy = y - a.y, l = Math.hypot(dx, dy);
      if (Math.abs(dx) > 1) a.sens = dx < 0 ? -1 : 1;
      if (l <= d) { a.x = x; a.y = y; a.chemin.shift(); d -= l; } else { a.x += dx / l * d; a.y += dy / l * d; d = 0; }
    }
  }
}

// Menu des activités possibles pour un habitant, à cet instant.
function choixPossibles(a, journee) {
  const out = [], heures = l => { const h = LIEUX[l].h; return journee && h ? ` [ouvert ${h[0]} h à ${h[1] % 24} h]` : ""; };
  for (const k in ACTES) {
    const A = ACTES[k], c = Math.round((A.c || 0) * S.regles.prix);
    const ou = A.l === "chez" ? [chez(a)] : A.l === "poste" ? [a.poste] : A.l === "autrui" ? [...new Set(S.agents.map(chez))].filter(l => l !== chez(a)) : A.l;
    for (const l of ou) {
      if (!journee && (!ouvert(l) || c > a.argent)) continue;
      if (!journee && k === "travailler" && (heure() < 7 || heure() >= 21) && !["bar", "hopital"].includes(l)) continue;
      out.push({ k, l, c, txt: (k === "visite" ? "rendre visite, " + nomLieu(l)[0].toLowerCase() + nomLieu(l).slice(1) : A.inf + (A.l === "chez" ? " (à la maison)" : ` (${nomLieu(l)})`)) + (c ? `, ${c} pièces` : "") + (A.g ? `, rapporte ${Math.round(A.g * S.regles.salaires * S.pas / 60)} pièces par tour` : "") + heures(l) });
    }
  }
  for (const o of S.ville.objets) { const e = EMPLACEMENTS[o.ou], l = e ? e.l : LIEUX[o.ou] ? o.ou : null; const c = o.auteur === a.nom ? 0 : o.prix || 0; if (o.usage && l && (o.usure || 0) < 100 && (journee || ouvert(l) && c <= a.argent)) out.push({ k: "objet", o: o.id, l, c, txt: `${o.usage} : ${o.nom} (${nomLieu(l)})${c ? `, ${c} pièces pour ${o.auteur}` : ""}` }); }
  for (const o of S.agents) if (o !== a && (journee || o.acte !== "dormir" && !(a.fils[o.id] && minutes() - a.fils[o.id].t < 45))) out.push({ k: "voir", qui: o.id, l: o.lieu, c: 0, txt: !journee && o.lieu === a.lieu ? `parler avec ${o.nom}, qui est ici` : `aller trouver ${o.nom}, où qu'il ou elle soit` });
  if (S.fete && (journee || feteEnCours())) out.push({ k: "fete", l: S.fete.l, c: 0, txt: `participer à la fête « ${S.fete.nom} » (${nomLieu(S.fete.l)}, ${horloge(S.fete.t)})` });
  return out;
}
// Un identifiant lisible par activité : un numéro se trompe de ligne, pas un nom.
const idOp = o => o.k === "voir" ? "voir:" + S.agents[o.qui].nom : o.k === "objet" ? "objet:" + o.o : o.k + "@" + o.l;
const trouverOp = (op, v) => { v = String(v ?? "").trim(); return op.find(o => idOp(o) === v) || op.find(o => idOp(o).toLowerCase() === v.toLowerCase()) || op.find(o => o.k === v.split(/[@:]/)[0]) || null; };
const feteEnCours = () => S.fete && minutes() >= S.fete.t && minutes() < S.fete.fin;
function agir(a, ch, detail) {
  if (a.decide !== S.tour) a.avant = a.lieu;
  a.acte = ch.k; a.objet = ch.o; a.cible = ch.k === "voir" ? ch.qui ?? null : null; a.detail = court(detail, 140); a.argent = Math.max(0, a.argent - ch.c);
  const o = ch.o && S.ville.objets.find(q => q.id === ch.o); if (o) { o.usure = Math.min(100, (o.usure || 0) + 4); const p = S.agents.find(q => q.nom === o.auteur); if (p && p !== a) p.argent += ch.c; }
  trajet(a, ch.l); a.decide = S.tour; a.reveil = false; piste({ i: a.id, l: ch.l, p: a.place, c: ch.k, o: ch.o });
}
// Repli sans Claude : l'habitude répond au besoin le plus pressant.
function habitude(a) {
  const op = choixPossibles(a).filter(o => o.k !== "voir");
  const note = o => Object.entries(o.k === "objet" ? S.ville.objets.find(q => q.id === o.o)?.effets || {} : ACTES[o.k].e).reduce((s, [k, v]) => { const m = BESOINS[k].inv ? a.b[k] : 100 - a.b[k]; return s + (BESOINS[k].inv ? -v : v) * (m / 100) ** 2; }, 0) + (ACTES[o.k].g && a.argent < 40 ? 12 : 0) + (o.k === "dormir" && nuit() ? 14 : 0) + Math.random() * 2;
  op.sort((x, y) => note(y) - note(x)); return op[0];
}
const tousDorment = () => S.agents.every(a => a.acte === "dormir" && arrive(a));

// ---------- La ville vue par Maître Corvin ----------
const SANS_NOM = "la chose sans nom";
const rgb = c => /^#[0-9a-f]{6}$/i.test(c || "");
// Un objet inventé : des formes simples, contrôlées une à une, puis mises à l'échelle de l'emplacement par la scène.
function objetValide(o) {
  if (!o || typeof o !== "object" || !Array.isArray(o.pieces)) return null;
  const t = (v, n, d) => [0, 1, 2].map(i => borne(nombre(Array.isArray(v) ? v[i] : d, d), -n, n));
  const pieces = o.pieces.slice(0, 40).filter(p => p && FORMES.includes(p.forme)).map(p => ({ f: p.forme, p: t(p.pos, 20, 0), t: t(p.taille, 20, 1).map(v => Math.max(.04, Math.abs(v))), r: t(p.rot, 360, 0), c: rgb(p.couleur) ? p.couleur : "#cbb8a4", l: p.lumineux ? 1 : 0 }));
  if (!pieces.length) return null;
  const effets = {}; for (const k in o.effets || {}) if (BESOINS[k]) effets[k] = borne(nombre(o.effets[k]), -16, 16);
  return { id: "o" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), nom: court(o.nom, 60) || "Objet étrange", x: court(o.description, 240), usage: court(o.usage, 60), effets, pieces, usure: 0, t: Math.round(minutes()) };
}
function changerVille(f) { const v = JSON.parse(JSON.stringify(S.ville)); f(v); v.n++; S.ville = v; piste({ vn: v.n }); }
function placerObjet(v, o, ou) { v.objets = v.objets.filter(q => q.ou !== ou && q.id !== o.id); v.objets.push({ ...o, ou }); if (v.objets.length > 30) v.objets.shift(); }
const ouEst = o => EMPLACEMENTS[o.ou] ? nomLieu(EMPLACEMENTS[o.ou].l) : LIEUX[o.ou] ? "à l'intérieur : " + nomLieu(o.ou) : "";
function transformer(modifs) {
  const faits = [];
  changerVille(v => {
    for (const m of modifs.slice(0, 5)) {
      if (!m || typeof m !== "object") continue;
      if (m.type === "construire") { const o = objetValide(m.objet), ou = EMPLACEMENTS[m.ou] || (LIEUX[m.ou] && !DEHORS.includes(m.ou)) ? m.ou : Object.keys(EMPLACEMENTS).find(e => !v.objets.some(q => q.ou === e)) || "pre_3"; if (o) { if (m.inconnu || m.objet.inconnu) { o.nom = SANS_NOM; o.anonyme = true; o.usage ||= "examiner"; } placerObjet(v, o, ou); faits.push(`${o.anonyme ? "une chose que personne ne sait nommer" : o.nom} apparaît (${ouEst({ ou })})`); } }
      if (m.type === "deplacer" && EMPLACEMENTS[m.ou]) { const o = v.objets.find(q => q.id === m.objet || q.nom === m.objet); if (o) { placerObjet(v, o, m.ou); faits.push(`${o.nom} a changé de place`); } }
      if (m.type === "retirer") { const o = v.objets.find(q => q.id === m.objet || q.nom === m.objet); if (o) { v.objets = v.objets.filter(q => q !== o); faits.push(`${o.nom} a disparu`); } }
      if (m.type === "renover" && LIEUX[m.lieu] && !DEHORS.includes(m.lieu)) { v.teintes[m.lieu] = { mur: rgb(m.mur) ? m.mur : v.teintes[m.lieu]?.mur, toit: rgb(m.toit) ? m.toit : v.teintes[m.lieu]?.toit }; if (court(m.enseigne)) v.noms[m.lieu] = court(m.enseigne, 32); faits.push(`${nomLieu(m.lieu)} a changé d'allure${court(m.enseigne) ? " et se nomme maintenant " + court(m.enseigne, 32) : ""}`); }
      if (m.type === "sol" && SOLS[m.valeur]) { v.sol = m.valeur; faits.push(`le paysage a viré : ${m.valeur}`); }
    }
  });
  return faits;
}
