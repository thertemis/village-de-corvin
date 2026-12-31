// Chaque heure passée devient une chronique, et si Corvin le veut un petit film. Les jours et les semaines se résument à partir des heures.
const heureTxt = h => `${String(h % 24).padStart(2, "0")} h`;
let chroEnCours = null;
// Une seule à la fois : la même heure ne se raconte pas deux fois.
const chroniquer = () => chroEnCours = (chroEnCours || Promise.resolve()).then(chroniquerTout).catch(e => console.error(e));
async function chroniquerTout() {
  const v = S, fin = Math.floor(S.base / 60) * 60, C = S.chroniques, der = C.h.at(-1)?.t ?? -1, deb = fin - 60;
  if (deb > der && deb >= 420) await chroniqueHeure(v, deb).catch(e => console.error(e));
  if (S !== v) return;
  for (let j = 1; j < jour(S.base); j++) if (!C.j.some(q => q.j === j) && C.h.some(q => jour(q.t) === j)) await resumeJour(v, j).catch(e => console.error(e));
  const s = Math.floor((jour(S.base) - 1) / 7); if (S === v && s > 0 && !C.s.some(q => q.s === s) && C.j.some(q => Math.ceil(q.j / 7) === s)) await resumeSemaine(v, s).catch(e => console.error(e));
}
async function chroniqueHeure(v, deb) {
  await sauverTout(); await Temps.charger(deb, deb + 59); if (S !== v) return;
  const l = Temps.entrees(deb, deb + 59.9).filter(e => e.k !== "intention" && e.k !== "evolution");
  // Une heure calme est résumée sans appel ; Corvin ne met en scène que celles qui le méritent.
  const forts = l.filter(e => (e.k === "discussion" && e.d) || (e.k === "evenement" && e.or !== "r")), poids = forts.reduce((s, e) => s + (e.tetes || e.k === "evenement" ? 2 : 1), 0);
  if (!forts.length && l.length < 3) return;
  const m = e => Math.max(0, Math.round(Temps.debut(e) - deb));
  if (poids < 3 || Pont.budget?.eco) { const x = [...forts, ...l.filter(e => e.k === "activite")].slice(0, 4); const plans = forts.filter(e => e.d).slice(0, 4).map(e => ({ m: borne(m(e), 0, 58), d: 4, cible: e.l && LIEUX[e.l] ? e.l : "village", cadrage: "moyen", effet: "aucun", n: e.h || "" })); S.chroniques.h.push({ t: deb, h: court(forts[0]?.h, 80) || "Une heure tranquille", x: court(x.map(e => e.x).join(" "), 700), plans }); if (S.chroniques.h.length > 240) S.chroniques.h.shift(); return dispatchEvent(new CustomEvent("chronique", { detail: {} })); }
  const p = `${PERSO_MJ}

Une heure vient de s'écouler au village (jour ${jour(deb)}, de ${horloge(deb)} à ${horloge(deb + 60)}). Tu en fais une chronique, puis un petit film que le spectateur pourra revoir : tu choisis les moments, la caméra, les effets et ta narration.

CE QUI S'EST PASSÉ, MOMENT PAR MOMENT (numéro du moment, puis minute de l'heure)
${l.map((e, i) => `n° ${i + 1} [minute ${m(e)}] ${e.a.map(i => nomA(i, e.t)).join(" et ")}${e.l ? ` (${nomLieu(e.l)} = ${e.l})` : ""} ${e.h && e.k !== "pensee" ? e.h + " : " : ""}${e.k === "pensee" ? "pense : " : ""}${e.x}${e.d ? "\n   " + e.d.map(q => `${nomA(q.a, e.t)} : ${court(q.x, 220)}`).join("\n   ") : ""}`).join("\n")}

Chronique précédente : ${S.chroniques.h.at(-1)?.x || "aucune"}
Fil d'intrigue : ${S.mj.intrigue || "aucun"}

Le film : 4 à 7 plans, dans l'ordre du temps. Chaque plan montre un moment de la liste, désigné par son numéro. N'ajoute aucun fait, aucune personne ni aucune réaction qui n'y figure pas. Commence large, serre sur l'émotion, garde l'effet fort pour un seul moment. Les conversations se jouent d'elles-mêmes, réplique par réplique, à leur minute : donne seulement un plan d'introduction à chacune, sur son lieu, sans raconter ce qui va s'y dire.
Réponds seulement par un objet JSON :
{"titre":"6 mots max","resume":"2 à 3 phrases factuelles et vivantes, au passé","montrer":true si l'heure mérite vraiment d'être mise en scène,"plans":[{"moment":numéro du moment montré,"duree":2 à 14,"cible":"prénom, id de lieu, ou village","cadrage":"${Object.keys(CADRAGES).join("|")}","effet":"${EFFETS.join("|")}","narration":"ta voix de conteur, 25 mots max, ou vide"}]}
Ids de lieux : ${Object.keys(LIEUX).join(", ")}, ${S.ville.objets.map(o => o.ou).filter(o => EMPLACEMENTS[o]).join(", ")}`;
  const r = await demander(p, false, "low", true); if (S !== v) return;
  const plans = (Array.isArray(r.plans) ? r.plans : []).slice(0, 9).map(q => {
    // La minute et la cible viennent du moment choisi : le modèle ne peut pas filmer quelqu'un d'absent.
    const e = l[Math.round(nombre(q?.moment)) - 1]; if (e) { q.minute = m(e); const o = S.agents.find(o => o.nom === q.cible); if ((o && e.a.length && !e.a.includes(o.id)) || (!o && !LIEUX[q.cible] && !EMPLACEMENTS[q.cible] && q.cible !== "village")) q.cible = e.a.length ? nomA(e.a[0], e.t) : e.l || "village"; }
    const a = S.agents.find(o => o.nom === q?.cible), cible = a ? a.id : LIEUX[q?.cible] || EMPLACEMENTS[q?.cible] ? q.cible : "village", mi = borne(nombre(q?.minute), 0, 58);
    return { m: mi, d: borne(nombre(q?.duree, 5), 1.5, Math.min(15, 60 - mi)), cible, cadrage: CADRAGES[q?.cadrage] ? q.cadrage : "moyen", effet: EFFETS.includes(q?.effet) ? q.effet : "aucun", n: court(q?.narration, 240) };
  }).sort((a, b) => a.m - b.m);
  const c = { t: deb, h: court(r.titre, 80) || "Une heure au village", x: court(r.resume, 700), plans }; S.chroniques.h.push(c); if (S.chroniques.h.length > 240) S.chroniques.h.shift();
  dispatchEvent(new CustomEvent("chronique", { detail: { c, montrer: r.montrer === true && plans.length > 1 } }));
}
async function resumeJour(v, j) {
  const h = S.chroniques.h.filter(q => jour(q.t) === j);
  const r = await demander(`${PERSO_MJ}

Résume le jour ${j} du village à partir de tes chroniques.
${h.map(q => `${heureTxt(q.t / 60)} : ${q.h}. ${q.x}`).join("\n")}

HABITANTS : ${S.agents.map(a => `${a.nom} (${a.metier}, ${a.emotion})`).join(", ")}
TENSIONS : ${tensions().join(" ; ") || "aucune"}
PARIS À JUGER, honnêtement et preuve à l'appui : ${S.paris.filter(q => q.j === j && q.res === null).map(q => `${q.qui === "vous" ? "vous (le spectateur)" : "corvin (toi)"} : « ${dedansCitation(q.x)} »`).join(" ; ") || "aucun"}

Fais aussi ton pari pour la journée qui commence : un fait précis, vérifiable le soir, ni évident ni impossible.
Réponds seulement par un objet JSON : {"titre":"6 mots max","resume":"4 à 6 phrases, avec les moments décisifs et ce qui reste ouvert","paris":{"corvin":{"gagne":true ou false,"preuve":"1 phrase"} ou null,"vous":{"gagne":true ou false,"preuve":"1 phrase"} ou null},"pari":"ton pari du jour, 1 phrase"}`);
  if (S !== v) return; S.chroniques.j.push({ j, h: court(r.titre, 80) || `Jour ${j}`, x: court(r.resume, 1400) });
  reglerParis(j, r.paris); const x = court(r.pari, 220), k = jour(S.base); if (x && !S.paris.some(q => q.j === k && q.qui === "corvin")) S.paris.push({ j: k, qui: "corvin", x, res: null });
  dispatchEvent(new CustomEvent("chronique", { detail: {} }));
}
async function resumeSemaine(v, s) {
  const j = S.chroniques.j.filter(q => Math.ceil(q.j / 7) === s);
  const r = await demander(`${PERSO_MJ}\n\nRésume la semaine ${s} du village.\n${j.map(q => `Jour ${q.j}, ${q.h} : ${q.x}`).join("\n")}\n\nRéponds seulement par un objet JSON : {"titre":"6 mots max","resume":"6 à 9 phrases : les grandes lignes, l'évolution de chacun, ce qui s'annonce"}`);
  if (S !== v) return; S.chroniques.s.push({ s, h: court(r.titre, 80) || `Semaine ${s}`, x: court(r.resume, 2200) }); dispatchEvent(new CustomEvent("chronique", { detail: {} }));
}
