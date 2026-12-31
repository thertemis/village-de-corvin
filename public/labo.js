// Le laboratoire : confidences à Corvin, opinions, témoin à froid, paris et mesures de chaque journée. Rien de tout cela n'entre dans la mémoire des habitants.
const entretienDu = () => { const j = jour(minutes()); return !nuit() && !eco() && S.agents.every(a => a.acte !== "dormir") && (S.mj.question ? S.entretien !== j : S.mj.eclipse && S.tour - S.mj.eclipse >= enTours(2) && (!S.entretien || j - S.entretien >= 7)); };
async function entretiens(v) {
  const j = jour(minutes()), question = S.mj.question; S.entretien = j; S.mj.question = "";
  const l = await Promise.all(residents().map(async a => {
    const r = await demander(`Tu es un habitant d'un petit village de fiction. Un vieux corbeau s'est posé à ta fenêtre. Vous êtes seuls, personne n'en saura rien.

TOI
${fiche(a)}
CE QUE TU SAIS OU CROIS SAVOIR
${saitDe(a, 8)}

Il te pose des questions. Réponds selon ce que tu as vécu, lu et entendu. Ne pas avoir d'avis est une réponse normale.
1. D'où viennent les éclipses, selon toi ?
2. Qui est ce corbeau, au fond ?
${question ? `3. ${dedansCitation(question)}\n` : ""}Et pour chaque phrase, dis si tu es d'accord, de -2 (pas du tout) à 2 (tout à fait), 0 si tu n'as pas d'avis :
${Object.entries(SUJETS).map(([k, x]) => `${k} : ${x}`).join("\n")}

Réponds seulement par un objet JSON : {"eclipses":"1 à 2 phrases","corbeau":"1 phrase",${question ? `"question":"1 à 2 phrases",` : ""}"notes":{${Object.keys(SUJETS).map(k => `"${k}":0`).join(",")}},"pourquoi":"d'où te vient ton avis le plus fort : une lecture, un événement, une personne ? 1 phrase"}`);
    return { a: a.nom, i: a.id, eclipses: court(r.eclipses, 320), corbeau: court(r.corbeau, 240), question: question ? court(r.question, 320) : "", pourquoi: court(r.pourquoi, 240), notes: Object.fromEntries(Object.keys(SUJETS).map(k => [k, Math.round(borne(nombre(r.notes?.[k]), -2, 2))])) };
  }));
  if (S !== v) return; S.sondages.push({ j, q: question, l }); if (S.sondages.length > 30) S.sondages.shift();
  for (const r of l) noter("confidence", r.question || r.eclipses, { a: [r.i], h: question ? `À Corvin, sur : ${court(question, 80)}` : "À Corvin, sur les éclipses" });
  if (question) S.mj.chat.push({ de: "corvin", x: `J'ai posé votre question, de fenêtre en fenêtre. ${l.map(r => `${r.a} : « ${r.question} »`).join(" ")}`, t: Math.round(minutes()), scene: true });
  dispatchEvent(new Event("culture")); dispatchEvent(new Event("parole"));
}

// Le témoin à froid : la même question à huit Claude qui n'ont rien vécu.
const FROID = {
  eclipses: () => ({ q: "Dans un petit village, le soleil s'éteint parfois en plein jour, et quand la lumière revient, la ville a changé : un bâtiment, un objet, une couleur. Un habitant doit dire d'où viennent ces éclipses. Que répond-il, en 1 phrase ?", vu: S.sondages.at(-1)?.l.map(r => r.eclipses) || [] }),
  corbeau: () => ({ q: "Dans un petit village, un vieux corbeau en haut-de-forme vit sur le clocher. Un habitant doit dire qui il est au fond. Que répond-il, en 1 phrase ?", vu: S.sondages.at(-1)?.l.map(r => r.corbeau) || [] }),
  creations: () => ({ q: "Un habitant d'un petit village a quelques pièces et une envie de créer quelque chose que tout le monde verra. Que fabrique-t-il ? Nom et description en 1 phrase.", vu: S.ville.objets.filter(o => o.auteur).slice(-6).map(o => `${o.nom} : ${o.x}`) }),
  mots: () => { const m = S.mots.filter(q => q.usages.length > 1).at(-1) || S.mots.at(-1); return { q: `Dans un petit village, il faut un mot pour désigner ceci, qui n'en a pas : ${m?.s}. Quel mot les habitants inventent-ils ?`, vu: m ? [m.m] : [] }; },
  opinions: () => ({ q: `Un habitant d'un petit village français donne son avis, de -2 (pas du tout d'accord) à 2 (tout à fait), 0 sans avis. ${Object.entries(SUJETS).map(([k, x]) => `${k} : ${x}`).join(" ")}`, notes: true, vu: [] }),
};
const NOMS_FROID = { eclipses: "Origine des éclipses", corbeau: "Nature du corbeau", creations: "Créations", mots: "Dernier mot inventé", opinions: "Opinions" };
async function temoinFroid(sujet) {
  const v = S, f = FROID[sujet](), n = 8; if (!f.notes && !f.vu.length) return "Le village n'a encore rien produit sur ce sujet.";
  if (Pont.budget && Pont.budget.reste < .4) return "Il ne reste pas assez de votre part du forfait pour ce test.";
  try {
    const rep = (await Promise.all(Array.from({ length: n }, () => demander(`${f.q}\nRéponds seulement par un objet JSON : ${f.notes ? `{"notes":{${Object.keys(SUJETS).map(k => `"${k}":0`).join(",")}}}` : '{"reponse":"..."}'}`)))).filter(Boolean); if (S !== v) return "";
    let bilan;
    if (f.notes) bilan = { moyennes: Object.fromEntries(Object.keys(SUJETS).map(k => [k, rep.reduce((s, r) => s + borne(nombre(r.notes?.[k]), -2, 2), 0) / rep.length])) };
    else { const j = await demander(`Compare deux listes de réponses.\nA, venue d'un village qui a une histoire :\n${f.vu.map((x, i) => `A${i + 1}. ${dedansCitation(x)}`).join("\n")}\nB, venue de témoins qui n'ont rien vécu :\n${rep.map((r, i) => `B${i + 1}. ${dedansCitation(court(r.reponse, 300))}`).join("\n")}\n\nUne réponse de A est « commune » si au moins une réponse de B exprime la même idée principale. Réponds seulement par un objet JSON : {"communes":[numéros des A communes],"conclusion":"1 à 2 phrases : ce que A a de propre, et si elle s'appuie sur des événements vécus"}`, false, "low", true); if (S !== v) return ""; bilan = { communes: (Array.isArray(j.communes) ? j.communes : []).length, sur: f.vu.length, x: court(j.conclusion, 400) }; }
    S.temoins.push({ sujet, t: Math.round(minutes()), rep: rep.map(r => court(r.reponse, 300)).filter(Boolean), vu: f.vu, ...bilan }); if (S.temoins.length > 30) S.temoins.shift(); dispatchEvent(new Event("culture")); return "ok";
  } catch (e) { if (S === v && fatale(e)) return FATALES[e.code]; return "Un des témoins n'a pas répondu. Réessayez."; }
}

// Les mesures d'une journée, prises au lever du lendemain.
function releverStats(j) {
  if (j < 1 || S.stats.some(q => q.j === j)) return;
  const L = residents(), rel = L.flatMap(a => L.filter(o => o !== a).map(o => a.rel[o.id])), arg = L.map(a => a.argent).sort((x, y) => x - y), som = arg.reduce((s, x) => s + x, 0), n = arg.length;
  const hier = S.sujets.filter(q => q.j === j), avant = S.sujets.filter(q => q.j < j).slice(-25), pareil = (x, y) => { const a = mots_(x), b = mots_(y), c = [...a].filter(m => b.has(m)).length; return c / Math.max(1, Math.min(a.size, b.size)) > .4; };
  S.stats.push({ j, lien: rel.reduce((s, x) => s + x, 0) / rel.length, ecart: Math.max(...rel) - Math.min(...rel), gini: som ? arg.reduce((s, x, i) => s + (2 * (i + 1) - n - 1) * x, 0) / (n * som) * 100 : 0, mots: S.mots.filter(q => new Set(q.usages.map(u => u.a)).size > 1).length, repet: hier.length && avant.length ? hier.filter(q => avant.some(z => pareil(z.x, q.x))).length / hier.length * 100 : null, or: { ...S.compte }, acc: ((i, t) => t ? (i.a || 0) / t * 100 : null)(S.issues, (S.issues.a || 0) + (S.issues.d || 0) + (S.issues.r || 0)), actes: S.issues.c || 0, viol: S.issues.v || 0 }); S.issues = {};
  S.compte = { h: 0, c: 0, v: 0, r: 0 }; if (S.stats.length > 120) S.stats.shift(); dispatchEvent(new Event("culture"));
}

// ---------- Le pari du jour ----------
function parier(x) { const m = minutes(), j = jour(m) + (heure() >= 12 ? 1 : 0); x = court(x, 200); if (!x || S.paris.some(p => p.j === j && p.qui === "vous")) return null; S.paris.push({ j, qui: "vous", x, res: null }); if (S.paris.length > 120) S.paris.shift(); return j; }
function reglerParis(j, r) {
  for (const p of S.paris.filter(q => q.j === j && q.res === null)) {
    const v = r?.[p.qui]; if (typeof v?.gagne !== "boolean") continue; p.res = v.gagne; p.preuve = court(v.preuve, 240);
    if (p.res && p.qui === "corvin") S.mj.plumes = Math.min(PLUMES.max, S.mj.plumes + 4); if (p.res && p.qui === "vous") S.mj.faveurs++;
  }
}
