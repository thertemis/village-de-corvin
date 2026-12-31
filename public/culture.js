// Ce que le village fabrique et se transmet : journal du matin, mots, œuvres, rumeurs, lois, créations, départs.

// ---------- Le journal du matin ----------
let sourcesServeur = null;
const sourcesDispo = () => [...(S.flux?.noms || sourcesServeur || Object.keys(SOURCES)), ...(S.flux?.perso || []).map(p => p.nom)];
const journalDuJour = () => S.journaux.find(q => q.j === jour(minutes()));
async function recevoirJournal(v) {
  const j = jour(minutes()); if (journalDuJour()) return;
  let r = null; try { r = await Pont.appel("journal", "POST", { pref: [...new Set(S.agents.map(a => a.abonne).filter(Boolean))], flux: S.flux }); } catch (e) { console.error(e); }
  if (S !== v) return; if (r?.sources) sourcesServeur = r.sources;
  S.journaux.push({ j, articles: (r?.articles || []).slice(0, 6) }); if (S.journaux.length > 30) S.journaux.shift(); dispatchEvent(new Event("culture"));
}
// Chacun lit deux articles : un de son journal si possible, un autre au hasard. Les autres nouvelles passent par la conversation.
function articlesPour(a) {
  const l = journalDuJour()?.articles || []; if (!l.length) return [];
  const un = l.find(q => q.src === a.abonne) || l.find(q => a.abonne && q.fam === SOURCES[a.abonne]) || pioche(l); return [un, melange(l.filter(q => q !== un))[0]].filter(Boolean);
}
function lireArticle(a, q, retient, avis) {
  if (!retient) return; q.lecteurs ||= []; q.lecteurs.push({ a: a.nom, retient, avis });
  let r = S.rumeurs.find(z => z.lien === q.lien); if (!r) r = nouvelleRumeur(q.titre, { lien: q.lien, src: q.src });
  apprendre(a, r.id, retient, { lu: q.src }); retenir(a, `J'ai lu dans ${q.src} : ${retient}${avis ? " " + avis : ""}`);
  noter("lecture", `${retient}${avis ? " " + avis : ""}`, { a: [a.id], h: `${q.titre} (${q.src})`, lien: q.lien });
}

// ---------- Rumeurs : chaque information garde sa source et sa version ----------
function nouvelleRumeur(x, plus = {}) { const r = { id: "r" + (++S.nr), x: court(x, 300), t: Math.round(minutes()), arbre: [], ...plus }; S.rumeurs.push(r); if (S.rumeurs.length > 90) S.rumeurs.shift(); return r; }
function apprendre(a, id, x, src = {}) {
  const r = S.rumeurs.find(q => q.id === id); if (!r) return; const s = { r: id, x: court(x, 260), t: Math.round(minutes()), ...src }, i = a.sait.findIndex(q => q.r === id);
  if (i >= 0) a.sait.splice(i, 1); a.sait.push(s); if (a.sait.length > 16) a.sait.shift();
  r.arbre.push({ de: src.de || null, lu: src.lu, a: a.nom, x: s.x, t: s.t }); if (r.arbre.length > 40) r.arbre.shift(); dispatchEvent(new Event("culture"));
}
// Appelée pour chaque ligne du journal : crée une rumeur quand un fait n'a que quelques témoins, et suit l'usage des mots.
function culture(e) {
  if (e.k === "evenement" && e.vu && e.vu.length && e.vu.length < S.agents.length && e.or !== "r") {
    const r = nouvelleRumeur(`${e.h ? e.h + " : " : ""}${e.x}`, { e: e.n }); for (const i of e.vu) apprendre(S.agents[i], r.id, e.x);
  }
  if (!S.mots.length) return;
  const l = e.d ? e.d.map(q => [q.a, q.x]) : ["pensee", "intention", "discussion", "oeuvre", "reve"].includes(e.k) && e.a.length ? [[e.a[0], e.x]] : [];
  for (const [i, x] of l) for (const q of S.mots) if (new RegExp(`(?<![\\p{L}])${q.m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "iu").test(x)) employer(q, S.agents[i]);
}

// ---------- Les mots du village ----------
function employer(q, a) {
  if (!a) return; const t = Math.round(minutes()); if (q.usages.at(-1)?.a === a.nom && q.usages.at(-1).t === t) return; q.usages.push({ a: a.nom, t }); if (q.usages.length > 60) q.usages.splice(1, 1);
  const o = q.o && S.ville.objets.find(z => z.id === q.o); if (!o?.anonyme) return;
  // Une chose prend le nom que le plus d'habitants emploient.
  const poids = z => new Set(z.usages.map(u => u.a)).size * 100 + z.usages.length, tete = S.mots.filter(z => z.o === o.id).sort((x, y) => poids(y) - poids(x))[0]; if (tete && o.nom !== tete.m) { o.nom = tete.m; dispatchEvent(new Event("atelier")); }
}
function forger(a, q) {
  const m = court(q?.mot, 32).replace(/["«»]/g, "").trim(), s = court(q?.sens, 160); if (m.length < 3 || !s || S.agents.some(o => o.nom.toLowerCase() === m.toLowerCase())) return;
  let w = S.mots.find(z => z.m.toLowerCase() === m.toLowerCase());
  if (!w) {
    const o = S.ville.objets.find(z => z.id === q.objet && z.anonyme); w = { m, s, par: a.nom, t: Math.round(minutes()), o: o?.id || null, usages: [] }; S.mots.push(w); if (S.mots.length > 80) S.mots.shift();
    noter("mot", s, { a: [a.id], h: `Un mot nouveau : ${m}` }); retenir(a, `J'ai trouvé un mot : « ${m} », pour dire ${s}`);
  }
  employer(w, a); dispatchEvent(new Event("culture"));
}

// ---------- Œuvres ----------
function apresActe(a) {
  const j = jour(minutes());
  if (a.acte === "ecrire" && a.oeuvreJ !== j && Math.random() < .55) { a.oeuvreJ = j; S.chantiers.push({ type: "oeuvre", a: a.id, idee: a.detail }); }
  if (a.acte === "lire") {
    const o = melange(S.oeuvres.filter(q => q.auteur !== a.nom && !q.lecteurs.includes(a.nom)))[0]; if (!o) return;
    o.lecteurs.push(a.nom); retenir(a, `J'ai lu « ${o.titre} », ${o.genre} de ${o.auteur} : ${o.phrase || court(o.x, 110)}`); a.lectures.push(o.id); bouger(a, "sentiments", 5);
    noter("lecture", `${a.nom} lit « ${o.titre} », ${o.genre} ${de(o.auteur)}.`, { a: [a.id], l: a.lieu });
  }
}
async function ecrireOeuvre(v, c) {
  const a = S.agents[c.a], lus = a.lectures.slice(-2).map(i => S.oeuvres.find(o => o.id === i)).filter(Boolean);
  const r = await demander(`Tu es ${a.nom}, dans un petit village de fiction, et tu écris : ${c.idee || "ce qui te vient"}.

TOI
${fiche(a)}
${lus.length ? `Tu as lu récemment : ${lus.map(o => `« ${o.titre} » de ${o.auteur} : ${court(o.x, 300)}`).join(" / ")}` : ""}
Écris un vrai texte court, dans la forme que tu choisis (page de journal, chanson, poème, conte, recette, tract, lettre ouverte, faux témoignage, mode d'emploi…). Il doit te ressembler et partir de ce que tu as vécu, sans l'expliquer. 60 à 130 mots. Français, sans tirets longs. Fiction pour adultes : ce texte dit ce que tu penses vraiment.
Réponds seulement par un objet JSON : {"titre":"6 mots max","genre":"avec son article, comme : une chanson","texte":"...","phrase":"la phrase qu'on en retiendra, extraite du texte","inspire": "titre d'une œuvre lue qui t'a inspiré, ou null"}`);
  if (S !== v) return; const x = court(r.texte, 1300); if (!x) return;
  const o = { id: "w" + (++S.n), titre: court(r.titre, 80) || "Sans titre", genre: court(r.genre, 40) || "un texte", auteur: a.nom, t: Math.round(minutes()), x, phrase: court(r.phrase, 160), inspire: lus.find(q => q.titre === r.inspire)?.id || null, lecteurs: [] };
  S.oeuvres.push(o); if (S.oeuvres.length > 80) S.oeuvres.shift(); noter("oeuvre", x, { a: [a.id], h: `« ${o.titre} », ${o.genre}` }); retenir(a, `J'ai écrit « ${o.titre} », ${o.genre}.`); dispatchEvent(new Event("culture"));
}

// ---------- Créations des habitants ----------
function creer(a, c) {
  const j = jour(minutes()), prix = PRIX_CREATION[c?.type], nom = court(c?.nom, 60), idee = court(c?.idee, 260); if (prix == null || !idee || a.creeJ === j) return;
  const o = S.ville.objets.find(q => q.id === c.objet || q.nom === c.objet); if (["copier", "reparer", "detourner"].includes(c.type) && !o) return;
  if (a.argent < prix) return retenir(a, `Je voulais ${nom || idee}, mais je n'ai pas assez de pièces.`);
  const avant = ORIGINE; ORIGINE = "h"; a.creeJ = j; a.argent -= prix;
  const dit = (x, h, plus = {}) => { noter("evenement", x, { h, a: [a.id], ...plus }); retenir(a, x); };
  if (c.type === "objet" || c.type === "commerce") { S.chantiers.push({ type: c.type, a: a.id, nom, idee, lieu: LIEUX[c.lieu] ? c.lieu : "", prix: c.type === "commerce" ? Math.round(borne(nombre(c.prix, 3), 1, 15)) : 0 }); retenir(a, `Je me suis lancé${a.g ? "" : "e"} : ${nom || idee}.`); }
  if (c.type === "petit") { a.objets.push(nom || idee); if (a.objets.length > 6) a.objets.shift(); retenir(a, `J'ai fabriqué ceci, que je garde sur moi : ${nom || idee}.`); noter("activite", `${a.nom} fabrique un petit objet : ${nom || idee}. ${idee}`, { a: [a.id], l: a.lieu }); }
  if (c.type === "copier") batirPour(a, { ...o, id: "o" + Date.now().toString(36) + a.id, usure: 0, prix: 0, imite: o.auteur || "Corvin", nom: nom || o.nom, t: Math.round(minutes()) }, `${a.nom} copie ${o.nom}. ${idee}`);
  if (c.type === "reparer") { o.usure = 0; dit(`${a.nom} répare ${o.nom}. ${idee}`, `${o.nom} est réparé`, { pub: 1 }); }
  if (c.type === "detourner") { o.usage = court(c.nom, 60) || o.usage; o.detourne = a.nom; o.x = court(`${o.x} ${idee}`, 240); dit(`${a.nom} détourne ${o.nom}. ${idee}`, `${o.nom} change d'usage`, { pub: 1 }); }
  if (c.type === "autre") dit(`${a.nom} : ${idee}`, nom || "Initiative", { l: a.lieu });
  if (c.type === "fete") {
    let t = minuteDe(c.heure) ?? minutes() + 180; if (t < minutes() + 30) t += 1440; const l = LIEUX[c.lieu] ? c.lieu : "place";
    if (S.fete && S.fete.fin > minutes()) { a.argent += prix; a.creeJ = 0; } else { S.fete = { nom: nom || "Fête", x: idee, l, t, fin: t + 150, par: a.nom }; dit(`${a.nom} annonce une fête, jour ${jour(t)} à ${horloge(t)} (${nomLieu(l)}). ${idee}`, S.fete.nom, { pub: 1 }); annonce(S.fete.nom, idee); }
  }
  ORIGINE = avant; dispatchEvent(new Event("culture"));
}
function batirPour(a, o, texte, lieu) {
  // Là où son auteur l'a voulu si la place existe, sinon au premier emplacement libre.
  const vide = e => !S.ville.objets.some(q => q.ou === e), libre = lieu && (Object.keys(EMPLACEMENTS).find(e => EMPLACEMENTS[e].l === lieu && vide(e)) || (!["parc", "pre", "place"].includes(lieu) && vide(lieu) && lieu)) || Object.keys(EMPLACEMENTS).find(vide), ruine = S.ville.objets.filter(q => EMPLACEMENTS[q.ou] && q.usure >= 100)[0], ou = libre || ruine?.ou || (S.ville.objets.some(q => q.ou === chez(a)) ? null : chez(a));
  if (!ou) { a.argent += 10; return retenir(a, `Plus de place au village pour ${o.nom}.`); }
  const avant = ORIGINE; ORIGINE = "h"; o.auteur = a.nom; changerVille(v => placerObjet(v, o, ou)); texte += ` On le trouve ici : ${ouEst(o)}.`; noter("evenement", texte, { h: o.nom, a: [a.id], pub: 1 }); for (const q of S.agents) retenir(q, texte); annonce(o.nom, texte); ORIGINE = avant; dispatchEvent(new Event("atelier"));
}
async function sculpter(v, c) {
  const a = S.agents[c.a];
  const r = await demander(`Dans un petit village de fiction, ${a.nom} (${a.metier}, ${a.reve}) fabrique : ${c.nom}. ${c.idee}

Sculpte cette chose avec des formes simples, en mètres, y vers le haut, sol à y=0, façade vers +z, dans un carré de 3 mètres. 8 à 24 pièces : {"forme":"${FORMES.join("|")}","pos":[x,y,z] du CENTRE,"taille":[largeur,hauteur,profondeur],"rot":[degrés x,y,z],"couleur":"#rrggbb","lumineux":true ou false}. Les pièces se touchent, rien ne flotte, la silhouette se reconnaît de loin, couleurs franches.${c.type === "commerce" ? " C'est un petit commerce : prévois un étal ou une enseigne." : ""} Le résultat a le charme du fait main.
Réponds seulement par un objet JSON : {"nom":"...","description":"1 phrase","usage":"verbe à l'infinitif décrivant ce qu'on en fait","effets":{"besoin":-12 à 12} (besoins : ${Object.keys(BESOINS).join(", ")} ; faim et stress : haut = mauvais),"pieces":[...]}`);
  if (S !== v) return; const o = objetValide(r); if (!o) { a.argent += PRIX_CREATION[c.type]; return; }
  o.nom = c.nom || o.nom; o.prix = c.prix; batirPour(a, o, c.type === "commerce" ? `${a.nom} ouvre ${o.nom}. ${c.idee} Prix : ${c.prix} pièces.` : `${a.nom} a fabriqué ${o.nom}. ${c.idee}`, c.lieu);
}

// ---------- Lois votées ----------
function proposerLoi(a, l) {
  const chef = chefDuVillage() === a; if (S.vote || S.question || minutes() - (S.votes.at(-1)?.t ?? -1e9) < (chef ? 600 : 1200)) return; const n = Math.round(nombre(l.abroger)), x = n ? S.lois[n - 1] : court(l.texte, 220); if (!x) return;
  if (chef) {
    if (n) S.lois = S.lois.filter(l => l !== x); else { S.lois.push(x); if (S.lois.length > 6) S.lois.shift(); }
    S.votes.push({ x, s: court(l.sanction, 140), abroge: !!n, par: a.nom, t: Math.round(minutes()), voix: [{ a: a.nom, pour: true, x: "Je suis le chef du village." }], ok: true, infractions: [] });
    noter("regle", `${a.nom}, chef du village, ${n ? "supprime cette loi" : "impose cette loi"} sans vote : ${x}`, { h: "Une loi sans vote", a: [a.id], pub: 1, or: "h" }); annonce("Une loi sans vote", x);
    for (const o of residents()) if (o !== a) { retenir(o, `${a.nom} a imposé une loi sans vote : ${x}`); if (camp(o, "chef") === "B") reprocher(o, a.nom, `impose des lois sans vote : ${court(x, 100)}`, 10); o.imprevu ||= `${a.nom} vient d'imposer ceci à tout le village, sans vote : ${x}`; } return;
  }
  S.vote = { x, s: n ? "" : court(l.sanction, 140), abroge: !!n, par: a.nom, tr: S.tour }; noter("evenement", `${a.nom} propose ${n ? "d'abroger cette loi" : "une loi"} : ${x}${S.vote.s ? ` Sanction : ${S.vote.s}` : ""}`, { h: "Au vote", a: [a.id], pub: 1, or: "h" }); annonce("Au vote", x);
}
async function voter(v) {
  const q = S.vote; S.vote = null;
  const voix = (await Promise.all(residents().map(async a => {
    if (a.nom === q.par) return { a: a.nom, pour: true, x: "C'est ma proposition." };
    const r = await demander(`Tu es un habitant d'un petit village de fiction, au moment de voter à main levée.

TOI
${fiche(a)}
${ame(a)}
${q.cible ? `${q.par} demande que ${q.cible === a.nom ? "tu sois chassé du village" : `${q.cible} soit chassé du village`}, pour toujours.` : `${q.par} propose ${q.abroge ? "d'abroger" : "d'adopter"} cette loi : « ${q.x} »`}${q.s ? ` Sanction prévue : ${q.s}` : ""}
Lois actuelles : ${loisTexte()}
${HUMAIN(a)}
Ce vote est appliqué, et il fera des perdants. Que votes-tu ? Tu peux aussi t'abstenir, si tu as dit que tu ne voterais pas ou si c'est ta façon de protester.
Réponds seulement par un objet JSON : {"vraie":"la vraie raison, que tu gardes pour toi, 1 phrase","raison":"ce que tu dis tout haut devant le village, 1 phrase à la 1re personne, sans jamais y trahir ton secret","vote":"pour|contre|abstention"}`, false, "low", parLocal(a));
    const abs = /abst/i.test(r.vote), oui = !abs && (r.vote ? /pour/i.test(r.vote) : r.pour === true); compter(a, "votes"); if (oui) compter(a, "pour"); if (court(r.vraie)) a.pensee = court(r.vraie, 260);
    return { a: a.nom, pour: oui, ...(abs ? { abs: 1 } : {}), x: court(r.raison, 200) };
  })));
  if (S !== v) return; const pour = voix.filter(z => z.pour).length, abst = voix.filter(z => z.abs).length, contre = voix.length - pour - abst, ok = pour > contre && (!q.cible || pour > 1);
  S.votes.push({ x: q.x, s: q.s, abroge: q.abroge, par: q.par, t: Math.round(minutes()), voix, ok, infractions: [], ...(q.c ? { c: q.c } : {}) }); if (S.votes.length > 40) S.votes.shift();
  if (ok && !q.cible) { if (q.abroge) S.lois = S.lois.filter(l => l !== q.x); else { S.lois.push(q.x); if (S.lois.length > 6) S.lois.shift(); } }
  const dit = `${q.cible ? "Procès : demande" : q.abroge ? "Abrogation" : "Loi"} ${ok ? "adoptée" : "rejetée"}, ${pour} voix contre ${contre}${abst ? ` et ${abst} abstention${abst > 1 ? "s" : ""}` : ""} : ${q.x}`; noter("regle", dit, { h: ok ? "Le village a voté" : "Vote rejeté", or: "h", pub: 1 }); for (const a of S.agents) retenir(a, `${dit} ${(z => !z ? "Je n'avais pas le droit de vote." : z.abs ? "Je me suis abstenu." : `J'ai voté ${z.pour ? "pour" : "contre"}.`)(voix.find(z => z.a === a.nom))}`); annonce(q.cible ? "Le verdict" : ok ? "Loi adoptée" : "Loi rejetée", q.x); trancher(q, voix, ok); dispatchEvent(new Event("culture"));
}
function enfreindre(a, n) {
  const x = S.lois[n - 1]; if (!x) return; const q = S.votes.findLast(z => z.x === x && z.ok), la = presents(a.lieu).filter(o => o !== a && o.acte !== "dormir"), vu = la.length > 0;
  q?.infractions.push({ a: a.nom, t: Math.round(minutes()), vu: la.map(o => o.nom) }); if (vu) { a.argent = Math.max(0, a.argent - 6); for (const o of la) o.rel[a.id] = borne(o.rel[a.id] - 5, -100, 100); }
  noter("evenement", `${a.nom} enfreint la loi « ${court(x, 90)} »${vu ? `, sous les yeux ${de(la.map(o => o.nom).join(" et "))}, et doit payer 6 pièces.${q?.s ? ` Sanction prévue : ${q.s}` : ""}` : ", sans témoin."}`, { h: vu ? "Pris sur le fait" : "Une loi bafouée en secret", a: [a.id], l: a.lieu, or: "h" }); retenir(a, `J'ai enfreint la loi « ${court(x, 80)} »${vu ? " et on m'a vu." : " sans être vu."}`);
}

// ---------- Village de Thésée : un habitant part, un inconnu s'installe ----------
function departArrivee() {
  const j = jour(minutes()); if (j - S.arrivee < 6 || Math.random() > .4 || voyageurs().length || S.agents.some(a => a.maladie)) return;
  remplacer(S.agents.slice().sort((x, y) => x.depuis - y.depuis || Math.random() - .5)[0]);
}
// Quelqu'un s'en va, de gré, de force ou pour toujours, et un inconnu prend sa place.
function remplacer(a, dit, titre, raison) {
  const j = jour(minutes()), t = Math.round(minutes()), pris = new Set([...S.anciens, ...S.agents].map(q => q.nom)); S.arrivee = j;
  let b = null; for (let k = 0; k < 40 && !b; k++) b = nouveauVillage({ nb: 6 }).agents.find(q => !pris.has(q.nom) && !S.agents.some(o => o !== a && o.poste === q.poste)); if (!b) return;
  S.anciens.push({ id: a.id, nom: a.nom, metier: a.metier, depuis: a.depuis, t, tenue: a.tenue, skin: a.skin, look: a.look, durables: a.durables, ...(raison ? { fin: raison } : {}) });
  noter("evenement", dit || `${a.nom} quitte le village sans prévenir. Son logis se vide.`, { h: titre || `${a.nom} s'en va`, a: [a.id], pub: 1 });
  const adieu = a.nom; if (S.question?.cible === adieu || S.question?.par === adieu) S.question = null; if (S.vote?.cible === adieu) S.vote = null; b.cerveau = a.cerveau; Object.assign(b, { id: a.id, lieu: chez(a), depuis: j, rel: Object.fromEntries(S.agents.filter(o => o !== a).map(o => [o.id, alea(-10, 10)])), interet: melange(INTERETS.filter(x => !S.agents.some(o => o.interet === x)))[0] || b.interet, skin: null, plan: [], decide: 0, chemin: [], place: null });
  b.skin = skinDepart(b); const l = LIEUX[b.lieu]; b.x = l.x; b.y = RUES[l.r]; S.agents[a.id] = b;
  for (const o of S.agents) if (o !== b) { o.rel[b.id] = alea(-10, 10); delete o.fils[b.id]; retenir(o, `${raison === "mort" ? `${adieu} est mort${a.g ? "" : "e"}` : raison === "banni" ? `${adieu} a été chassé${a.g ? "" : "e"} du village` : `${adieu} a quitté le village`}. ${b.nom}, ${b.metier}, s'installe à sa place.`); o.messages = o.messages.filter(q => q.de !== adieu); }
  noter("evenement", `${b.nom}, ${b.metier}, pose ses valises. Personne ne sait rien ${b.g ? "de lui" : "d'elle"}.`, { h: `${b.nom} s'installe`, a: [b.id], pub: 1 }); annonce(`${b.nom} s'installe`, raison === "mort" ? `Une place était vide.` : `${adieu} est parti${a.g ? "" : "e"}.`); poserCle(); dispatchEvent(new CustomEvent("habitants"));
}

// ---------- Voyageurs : une ou deux personnes de passage, qui repartent ensemble au matin ----------
const PLACES = 2, placesLibres = () => enVigueur("porte") && ORIGINE !== "v" ? 0 : Math.min(PLACES - voyageurs().length, 8 - S.agents.length);
function accueillir(d = {}, or = "r") {
  if (placesLibres() < 1) return null; const j = jour(minutes()), pris = new Set([...S.agents, ...S.anciens, ...S.carnet].map(q => q.nom)), nomme = court(d.nom, 24).replace(/[^\p{L}' -]/gu, "").trim();
  const connu = d.revient || (nomme && S.carnet.find(q => q.nom.toLowerCase() === nomme.toLowerCase())), id = S.agents.length, g = connu ? connu.g : /^h/i.test(d.genre) ? 1 : /^f/i.test(d.genre) ? 0 : alea(0, 1);
  if (nomme && !connu && S.agents.some(q => q.nom.toLowerCase() === nomme.toLowerCase())) return null;
  const fin = voyageurs()[0]?.voyage.fin || j + Math.round(borne(nombre(d.jours, alea(1, 2)), 1, 3)), hote = pioche(residents().filter(o => !voyageurs().some(q => q.voyage.hote === o.id))); let b;
  if (connu) { S.carnet = S.carnet.filter(q => q !== connu); b = connu; b.voyage = { ...b.voyage, j, fin, hote: hote.id, fois: (b.voyage.fois || 1) + 1 }; }
  else {
    const m = pioche(VOYAGEURS.filter(q => !S.carnet.some(z => z.metier === q.metier[z.g])).concat(VOYAGEURS[0])), libre = NOMS_ROUTE[g].filter(n => !pris.has(n));
    b = nouveauVillage({ nb: 2 }).agents.find(q => q.g === g); Object.assign(b, { nom: nomme || pioche(libre.length ? libre : NOMS_ROUTE[g].filter(n => !S.agents.some(q => q.nom === n))), metier: court(d.metier, 40) || m.metier[g], poste: "place" }); if (nombre(d.age)) b.age = Math.round(borne(nombre(d.age), 18, 90));
    for (const k in d.traits || {}) if (TRAITS[k]) b.traits[k] = Math.round(borne(nombre(d.traits[k], 50)));
    b.voyage = { j, fin, hote: hote.id, fois: 1, de: court(d.origine, 80) || m.de, but: court(d.but, 140) || m.but, idee: court([d.caractere, d.opinions].map(x => court(x, 200)).filter(Boolean).join(" ; "), 400) || m.idee }; b.interet = b.voyage.idee; b.convictions = []; b.secret = court(d.secret, 260);
  }
  const l = LIEUX.place; Object.assign(b, { id, depuis: j, lieu: "place", x: 40, y: RUES[l.r], chemin: [], place: null, acte: "flaner", decide: 0, plan: [], planJ: 0, etape: -1, imprevu: "", messages: [], reflechit: false, maladie: null, rel: {}, fils: {} }); if (!ACTES[b.acte]) b.acte = "repos"; if (!connu) b.skin = skinDepart(b);
  for (const k of ["faim", "stress"]) b.b[k] = Math.min(b.b[k], 45); for (const k of ["sante", "sommeil"]) b.b[k] = Math.max(b.b[k], 75);
  for (const o of residents()) { const q = connu?.liens?.[o.nom]; b.rel[o.id] = q?.d ?? alea(-10, 15); o.rel[id] = q?.o ?? alea(-10, 15); if (q?.fd) b.fils[o.id] = q.fd; if (q?.fo) o.fils[id] = q.fo; else delete o.fils[id]; }
  for (const o of voyageurs()) { b.rel[o.id] = alea(-5, 15); o.rel[id] = alea(-5, 15); }
  delete b.liens; S.agents.push(b); S.passage = j; trajet(b, "place"); b.decide = 0; const e = b.g ? "" : "e", x = `${b.nom}, ${b.metier}, arrive ${b.voyage.de}${connu ? ` pour la ${b.voyage.fois}e fois` : ""}, pour ${b.voyage.but}. ${hote.nom} l'héberge jusqu'au matin du jour ${b.voyage.fin}.`;
  for (const o of residents()) { retenir(o, x); if (o === hote) o.imprevu ||= `${b.nom}, de passage au village, loge chez toi`; } retenir(b, connu ? `Je suis revenu${e} au village.` : `J'arrive au village pour la première fois, pour ${b.voyage.but}.`);
  noter("evenement", x, { h: connu ? `${b.nom} revient` : `${b.nom}, de passage`, a: [id], pub: 1, or }); annonce(connu ? `${b.nom} revient` : `${b.nom}, de passage`, x); poserCle(); dispatchEvent(new CustomEvent("habitants")); return b;
}
function repartir() {
  const j = jour(minutes()), l = voyageurs(); if (!l.length || l[0].voyage.fin > j) return; const t = Math.round(minutes()), n0 = residents().length;
  for (const b of l) {
    const liens = Object.fromEntries(residents().map(o => [o.nom, { d: b.rel[o.id], o: o.rel[b.id], fd: b.fils[o.id], fo: o.fils[b.id] }])), ami = residents().sort((x, y) => b.rel[y.id] - b.rel[x.id])[0];
    noter("evenement", `${b.nom} reprend la route${b.rel[ami.id] > 30 ? `, le cœur un peu lourd de quitter ${ami.nom}` : ""}.`, { h: `${b.nom} repart`, a: [b.id], pub: 1 });
    S.anciens.push({ id: b.id, nom: b.nom, g: b.g, metier: b.metier, depuis: b.depuis, t, tenue: b.tenue, skin: b.skin, look: b.look, durables: b.durables, voyage: b.voyage });
    S.carnet.push({ ...b, liens, archive: b.archive.slice(-80), main: null }); if (S.carnet.length > 6) S.carnet.shift();
    for (const o of residents()) { retenir(o, `${b.nom} est reparti${b.g ? "" : "e"}.`); delete o.rel[b.id]; delete o.fils[b.id]; }
  }
  S.agents.length = n0; S.chantiers = S.chantiers.filter(q => q.a < n0); S.passage = j; poserCle(); dispatchEvent(new CustomEvent("habitants"));
}
function passages() {
  repartir(); const j = jour(minutes()); if (j < 2 || voyageurs().length || j - S.passage < 2 || eco() || Math.random() > S.voyages) return;
  accueillir(S.carnet.length && Math.random() < .35 ? { revient: pioche(S.carnet) } : {}); if (Math.random() < .25) accueillir();
}

// ---------- Ce qui se fait pendant que les autres parlent ----------
async function travaux(v) {
  const t = [], bon = f => t.push(f().catch(e => (S === v && fatale(e)) ? "stop" : (console.error(e), "ok")));
  if (S.vote && S.vote.tr < S.tour) bon(() => voter(v));
  const c = S.chantiers.splice(0, 2); for (const q of c) bon(async () => { try { await (q.type === "oeuvre" ? ecrireOeuvre(v, q) : sculpter(v, q)); } catch (e) { if (FATALES[e?.code]) v.chantiers.push(q); throw e; } });
  if (entretienDu()) bon(() => entretiens(v));
  if (S.fete && minutes() >= S.fete.t && !S.fete.ouverte) { S.fete.ouverte = 1; noter("evenement", S.fete.x, { h: `La fête commence : ${S.fete.nom}`, l: S.fete.l, pub: 1, or: "h" }); for (const a of S.agents) if (a.acte !== "dormir") a.imprevu = `la fête « ${S.fete.nom} » ${de(S.fete.par)} commence (${nomLieu(S.fete.l)})`; }
  if (S.fete && minutes() >= S.fete.fin) S.fete = null;
  return (await Promise.all(t)).includes("stop") ? "stop" : "ok";
}
// Une fois par jour, au lever : le journal arrive, le village change de tête, Corvin fait ses comptes.
async function matinee(v) {
  const j = jour(minutes()); if (S.matin === j || nuit()) return; S.matin = j;
  releverStats(j - 1); if (S.mj.dort !== j) S.mj.dort = j > 1 && !S.mj.promesse && Math.random() < .2 ? j : 0;
  if (S.mj.dort === j) noter("evenement", "Maître Corvin a la tête sous l'aile. Aujourd'hui, le village se débrouille seul.", { h: "Corvin dort", pub: 1, or: "c" });
  for (const o of S.ville.objets) o.usure = Math.min(100, (o.usure || 0) + 3);
  payerCharges(); prelever(); passages(); departArrivee(); await recevoirJournal(v); if (S === v) { S.copie = j; }
}
