{
const $ = i => document.getElementById(i);
const lire = k => { try { return localStorage.getItem(k); } catch { return null; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const PLAFOND = 24;                               // heures de village jouées avant de redemander au spectateur
let enMarche = false, occupe = false, sauter = false, faits = 0, onglet = "journal", vu = 0, charge = false, ecrit = false, sale = false, bulles = {}, vieux = [], attendCorvin = false, erreurChat = "", dernier = performance.now();
const ONGLETS = ["journal", "habitants", "corvin", "chroniques", "gazette", "culture", "observatoire"]; let rayon = "affaires";
let ecritJusque = 0, ajour = Promise.resolve();


// ---------- Sauvegarde ----------
const neufs = new Set();                                         // villages fondés, pas encore enregistrés
async function sauver() {
  if (Pont.lecture || !S || (!S.maj && !enMarche)) return;
  S.maj = Date.now(); sale = true;
  if (ecrit || !charge) return ajour; ecrit = true;
  return ajour = (async () => {
    while (sale) {
      sale = false; const v = S, tours = {};
      for (let n = Math.max(1, ecritJusque - 1, v.tour - 30); n <= v.tour; n++) if (v.cles[n]) tours[n] = { j: v.journal.filter(e => e.tr === n), m: v.pistes.filter(e => e.tr === n), k: v.cles[n] };
      try { const t = v.tour, copie = v.copie; await Pont.appel("etat", "PUT", { ...v, copie, tours, nouveau: neufs.has(v.id) }); neufs.delete(v.id); if (v.copie === copie) delete v.copie; if (S === v) ecritJusque = t; } catch (e) { sale = false; if (e?.code === "autre_village") { enMarche = false; boutons(); avis("Un autre village a été ouvert dans un autre onglet. Rechargez cette page pour le rejoindre."); } else avis("La partie n'a pas pu être enregistrée. Vérifiez que la fenêtre du serveur est toujours ouverte."); }
    }
    ecrit = false;
  })();
}
window.sauverTout = async () => { await sauver(); await ajour; };

// ---------- Marche du temps ----------
function avis(t) { $("avis").textContent = t; $("avis").hidden = !t; }
window.pause = t => { enMarche = false; if (t) avis(t); sauver(); boutons(); };
async function lancer() {
  avis("");
  try { const s = await Pont.appel("etat"); if (s?.v === 1 && s.maj > S.maj && !occupe) { S = completer(s); tout(); } } catch { return avis(FATALES.serveur); }
  if (Temps.actif) quitter(); enMarche = true; faits = 0; dernier = performance.now(); boutons(); $("accueil").hidden = true;
}
function avancer(f) { f = Math.min(f, 1 - S.frac); if (f <= 0) return; S.frac = Math.min(1, S.frac + f); vivre(f * S.pas); }
function etape(ms) {
  marcher(sauter ? ms * 5 : ms);
  if (S.phase !== "decide" || aRepondu) avancer(ms / (S.rythme * S.pas * 1000));
  // À vitesse normale, une conversation en cours se lit jusqu'au bout avant que chacun reparte.
  if (occupe || (!sauter && S.rythme >= 1 && ["decide", "attend"].includes(S.phase) && !document.hidden && Object.values(bulles).some(l => l.some(b => b.k === "parole")))) return;
  const faire = (f, apres) => { const v = S; occupe = true; f().then(r => { if (S === v && r !== "stop") S.phase = apres; }).catch(e => { console.error(e); if (S === v) pause("Un incident a arrêté le village. Relancez pour reprendre."); }).finally(() => { occupe = false; if (S === v) { sauver(); rendre(); } }); };
  if (S.phase === "decide") faire(async () => {
    const v = S; await matinee(v); if (S !== v) return "stop"; animer();
    // Au réveil, chacun prépare sa journée de son côté. Ensuite, on agit l'un après l'autre : le suivant décide après avoir vu les précédents.
    const r = (await Promise.all(S.agents.filter(a => a.decide !== S.tour && a.planJ !== jour(minutes()) && !nuit()).map(decider)));
    if (S !== v || r.includes("stop")) return "stop";
    for (let a; a = suivantAAgir();) { const x = await decider(a); if (S !== v || x === "stop") return "stop"; a.decide = S.tour; r.push(x); }
    if (r.length > 1 && r.every(x => x === "repli")) { pause("Claude Code n'a répondu à aucun habitant. Relancez pour réessayer."); }
    rejoindre();
  }, "marche");
  else if (S.phase === "marche") { if (S.agents.every(arrive)) S.phase = "parle"; }
  else if (S.phase === "parle") faire(rencontres, "maitre");
  else if (S.phase === "maitre") { if (S.frac >= .45 || sauter) faire(maitre, "attend"); }
  else if (S.phase === "attend" && (S.frac >= 1 || sauter)) tourSuivant();
}
function tourSuivant() {
  avancer(1); S.base += S.pas; S.frac = 0; S.tour++; S.phase = "decide"; if (sauter && (S.tour - saut.tr >= enTours(3) || S.journal.some(e => e.n > saut.n && ["discussion", "evenement", "pensee", "regle", "reve"].includes(e.k)))) sauter = false; faits++; poserCle(); sauver().then(chroniquer);
  if (faits >= enTours(PLAFOND)) pause("Une journée de village est passée. Le village attend que vous le relanciez.");
  rendre();
}
function passerNuit() {
  const de = minutes(); let n = 0;
  while (nuit() && n++ < enTours(10)) { avancer(1); S.base += S.pas; S.frac = 0; S.tour++; poserCle(); }
  laps = { de, a: minutes(), d: performance.now(), ms: 9000 };      // la nuit défile à l'image
  S.phase = "decide"; S.agents.forEach(a => a.reveil = true); noter("evenement", "La nuit passe sur le village endormi.", { h: "Au matin" }); sauver().then(chroniquer); rendre();
}
function boucle() {
  const t = performance.now(); let d = t - dernier; dernier = t;
  if (!S || !enMarche || Temps.actif || laps) return;
  if (d > 90000) d = 1000;                        // ordinateur en veille : on ne rattrape pas
  etape(d);
}
(function anime() { boucle(); requestAnimationFrame(anime); })();
setInterval(() => { if (performance.now() - dernier > 400) boucle(); }, 500);
setInterval(() => { if (S && enMarche && !document.hidden && !Temps.actif) rendre(); }, 1000);
setInterval(() => { if (enMarche) sauver(); }, 60000);
addEventListener("visibilitychange", () => document.hidden && enMarche && sauver());

// ---------- Bulles ----------
// Un long texte se lit en plusieurs bulles, coupées entre deux phrases plutôt qu'au milieu d'un mot.
window.dire = (qui, x, k, lieu) => { if (Temps.actif) return; const q = lieu || qui, vide = !bulles[q]?.length; (bulles[q] ||= []).push(...morceaux(x, k === "mj" ? 170 : 150).map(x => ({ qui, x, k }))); if (vide) montrer(q); };
function remplir(el, qui, x, t) { const n = document.createElement("b"); n.textContent = qui === "mj" ? "Maître Corvin" : nomA(qui, t); if (qui !== "mj") n.style.color = `color-mix(in srgb, ${TEINTES[qui]} 72%, #1c1020)`; el.replaceChildren(n, document.createTextNode(x)); }
function montrer(q) {
  const b = bulles[q]?.[0]; if (!b) return;
  const el = document.createElement("div"); el.className = b.k; remplir(el, b.qui, b.x); $("bulles").append(el); b.el = el;
  setTimeout(() => { el.remove(); bulles[q]?.shift(); montrer(q); }, Math.max(4200, b.x.length * 65));
}
let minuterie, saut = { n: 0, tr: 0 };
window.annonce = (t, x) => { const el = $("annonce"); el.innerHTML = `<b>${esc(t)}</b>${esc(x)}`; el.style.display = "block"; clearTimeout(minuterie); minuterie = setTimeout(() => el.style.display = "none", 12000); };
const petit = () => $("bulles").parentNode.clientWidth < 620;
// Étiquettes et bulles : du texte HTML posé sur la scène, aux positions projetées par la caméra.
function poser(el, p, dy = 0) { const l = $("bulles").parentNode.clientWidth, m = Math.min(l / 2, el.offsetWidth / 2 + 6); el.style.display = p.vu ? "" : "none"; el.style.transform = `translate(${borne(p.x, m, l - m).toFixed(1)}px,${Math.max(p.y - dy, el.offsetHeight + 4).toFixed(1)}px) translate(-50%,-100%)`; }
const dedans = p => p.x > 0 && p.y > 0 && p.x < $("vue").clientWidth && p.y < $("vue").clientHeight;
function placer(m) {
  const pris = [], libre = (x, y, w, h) => { const o = [x - w / 2, y - h, x + w / 2, y]; if (pris.some(q => o[0] < q[2] && o[2] > q[0] && o[1] < q[3] && o[3] > q[1])) return false; pris.push(o); return true; };
  for (let i = 0; i < 8; i++) { const e = $("nm" + i), q = m.agents[i] && personne(i, m.direct ? Infinity : m.t); if (!q) { e.style.display = "none"; $("pense" + i)?.remove(); } else if (e.textContent !== q.nom) e.textContent = q.nom; if (q) e.classList.toggle("passant", !!q.voyage); }
  const film = !!Temps.film, tetes = m.agents.map(a => V3.tete(a, m)), rien = { vu: false };
  m.agents.forEach((a, i) => {
    const e = $("nm" + a.id), p = { ...(tetes[i] || rien) }; if (p.vu && !dedans(p)) p.vu = false; e.classList.toggle("dort", a.acte === "dormir" && (m.direct ? arrive(a) : !a.va)); if (film) p.vu = false;
    for (let n = 0; n < 4 && p.vu && !libre(p.x, p.y, e.offsetWidth || 60, 21); n++) p.y -= 23; poser(e, p);
    let r = $("pense" + a.id);
    if (S.agents[i]?.reflechit && enMarche && m.direct) { if (!r) { r = document.createElement("div"); r.id = "pense" + a.id; r.className = "pensee attend"; r.textContent = "…"; $("bulles").append(r); } poser(r, p, 34); } else r?.remove();
  });
  // Une bulle qui en couvrirait une autre prend la place libre la plus proche, et la garde tant qu'elle reste libre. Sans place, elle attend.
  const boites = [], lv = $("vue").clientWidth, hv = $("vue").clientHeight, sansChoc = (el, p, dy) => {
    if (!p.vu) return poser(el, p); el.style.display = ""; const w = el.offsetWidth, h = el.offsetHeight, m = Math.min(lv / 2, w / 2 + 6), bon = ([dx, dy_]) => { const x = borne(p.x + dx, m, lv - m), y = borne(p.y - dy + dy_, h + 4, Math.max(h + 4, hv - 12)), q = [x - w / 2 - 3, y - h - 3, x + w / 2 + 3, y + 9]; return boites.some(o => q[0] < o[2] && q[2] > o[0] && q[1] < o[3] && q[3] > o[1]) ? null : { x, y, q }; };
    let d = el.decalage || [0, 0], c = bon(d);
    if (!c) { const l = []; for (let a = -8; a <= 8; a++) for (let b = -10; b <= 8; b++) l.push([a * 45, b * 26]); l.sort((u, v) => Math.hypot(...u) - Math.hypot(...v)); d = l.find(bon); c = d && bon(d); }
    if (!c) { el.style.display = "none"; return; } el.decalage = d; boites.push(c.q); el.classList.toggle("loin", Math.abs(c.x - p.x) > w / 2 || c.y > p.y + 4); poser(el, { x: c.x, y: c.y, vu: true });
  }, place = (el, q) => { if (q === "mj") return sansChoc(el, V3.ecran(662, 310, 8.6), 0); const p = tetes[q]; if (!p) return poser(el, rien); sansChoc(el, p, film ? 4 : 32); };
  if (Temps.actif) {
    const l = film ? [] : Temps.paroles(Temps.t), cle = l.map(p => p.qui + p.x).join("|"), z = $("revues"); if (z.dataset.c !== cle) { z.dataset.c = cle; z.replaceChildren(...l.map(p => { const e = document.createElement("div"); e.className = p.k; remplir(e, p.qui, p.x, Temps.t); return e; })); }
    l.forEach((p, i) => place(z.children[i], p.qui));
  } else { const rang = { mj: 0, parole: 1 }; for (const b of Object.values(bulles).map(l => l[0]).filter(b => b?.el).sort((x, y) => (rang[x.k] ?? 2) - (rang[y.k] ?? 2))) place(b.el, b.qui); }
  const l = Object.keys(LIEUX).map(id => { const L = LIEUX[id]; return [id, id === "pre" ? V3.ecran(L.x - 110, 830, 2) : V3.ecran(L.x, RUES[L.r] - 60, HAUTEURS[id] || 7.4)]; }).sort((a, b) => a[1].p - b[1].p);
  for (const [id, p] of l) { const e = $("nom-" + id); p.vu = p.vu && dedans(p) && !film; poser(e, p); if (!p.vu) continue; e.style.visibility = libre(p.x, p.y, e.offsetWidth, e.offsetHeight) ? "" : "hidden"; }
  astre(m);
}
// Cadran du ciel : le soleil le jour, la lune la nuit, sur un arc.
function astre(m) { const h = m.t / 60 % 24, j = h >= 6 && h < 20.5, q = j ? (h - 6) / 14.5 : ((h + 3.5) % 24) / 9.5, a = $("astre"); a.setAttribute("cx", 50 - Math.cos(q * Math.PI) * 38); a.setAttribute("cy", 44 - Math.sin(q * Math.PI) * 32); a.setAttribute("fill", j ? "#ffd34d" : "#e8ebff"); $("croissant").setAttribute("cx", +a.getAttribute("cx") + (j ? 100 : 5)); $("croissant").setAttribute("cy", a.getAttribute("cy") - 3); const c = j ? (q < .12 || q > .86 ? "#e98a62" : "#5fb4dc") : "#1b1a4a"; $("dome").setAttribute("fill", c); $("croissant").setAttribute("fill", c); $("cadran-h").textContent = horloge(m.t); }
const HAUTEURS = { ecole: 8.6, hopital: 8.8, echoppe: 7.4, bar: 5.6, place: 4.3, magasin: 6.9, pharmacie: 7.3, biblio: 7.6, parc: 5 };
V3.parlent = () => Temps.actif ? Temps.paroles(Temps.t).filter(p => p.k === "parole").map(p => p.qui) : Object.values(bulles).map(b => b[0]).filter(b => b && b.k !== "pensee").map(b => b.qui);
V3.actif = () => enMarche && !Temps.actif; V3.apres = placer;

// ---------- Rendu ----------
const barre = (nom, v, c, inv) => `<div class="jauge"><span>${nom}</span><i><b style="width:${v}%;background:${c || ((inv ? v : 100 - v) > 75 ? "var(--rouge)" : (inv ? v : 100 - v) > 50 ? "var(--moyen)" : "var(--bon)")}"></b></i><span>${Math.round(v)}</span></div>`;
function boutons() {
  $("jouer").textContent = enMarche ? "Pause" : "Lancer"; $("jouer").disabled = !S;
  const dodo = S && tousDorment() && nuit() && !occupe && S.phase !== "decide";
  $("sauter").textContent = dodo ? "Passer la nuit" : sauter ? "On accélère…" : "Tour suivant"; $("sauter").disabled = !enMarche || sauter;
}
function rendre() {
  if (!S) return; boutons();
  const m = minutes(), reste = Math.max(0, Math.ceil((1 - S.frac) * S.rythme * S.pas));
  const etat = Pont.lecture ? "dernier moment publié" : !enMarche ? "en pause" : S.phase === "decide" ? "les habitants réfléchissent" : S.frac >= 1 ? "fin du tour" : `prochain choix dans ${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, "0")}`;
  $("temps").textContent = Temps.actif ? `Rediffusion : jour ${jour(Temps.t)}, ${horloge(Temps.t)}` : `Jour ${jour(m)}, ${horloge(m)}. ${nuit() && S.meteo === "soleil" ? "Nuit claire" : METEOS[S.meteo]}, ${etat}`;
  for (const id in LIEUX) { const e = $("nom-" + id), f = !ouvert(id); e.classList.toggle("clos", f); e.textContent = nomLieu(id) + (f ? ` (fermé${LIEUX[id].f ? "e" : ""})` : ""); }
  const c = $("cartes").children; S.agents.forEach((a, i) => {
    const pire = Object.keys(BESOINS).sort((x, y) => mal(a, y) - mal(a, x))[0];
    c[i].querySelector(".quoi").textContent = (a.voyage ? "De passage. " : "") + (arrive(a) ? `${acteDe(a).nom[0].toUpperCase() + acteDe(a).nom.slice(1)} (${a.emotion})` : `En route vers : ${nomLieu(a.lieu)}`);
    c[i].querySelector(".veut").textContent = a.intention;
    c[i].querySelector(".pire").innerHTML = `${a.maladie ? `<b style="color:var(--rouge)">${esc(a.maladie.nom)}</b>` : `${BESOINS[pire].nom} ${Math.round(a.b[pire])}/100`}`;
  });
  if (onglet === "habitants") fiche_(); if (onglet === "corvin") tete(); frise();
}
const mal = (a, k) => BESOINS[k].inv ? a.b[k] : 100 - a.b[k];
function fiche_() {
  const a = S.agents[vu], K = a.skin, im = V3.images[a.id], T = TEINTES[a.id], li = t => t.map(x => `<li>${esc(x)}</li>`).join("");
  const h = `<h2>${esc(a.nom)}</h2><p>${esc(a.metier)}, ${a.age} ans, ${Math.round(a.argent)} pièces en poche. Rêve : ${esc(a.reve)}.${a.projet?.but ? ` Projet : ${esc(a.projet.but)}.${a.projet.etape ? ` Prochaine étape : ${esc(a.projet.etape)}.` : ""}` : ""} Manie : ${esc(a.manie)}.${a.voyage ? "" : ` Au fond, ${esc(a.interet)}.`}</p>
  ${a.voyage ? `<p><b>De passage</b> jusqu'au matin du jour ${+a.voyage.fin}, chez ${esc(S.agents[a.voyage.hote]?.nom || "un habitant")}. Vient ${esc(a.voyage.de)} pour ${esc(a.voyage.but)}. ${esc(a.nom)} ${esc(a.voyage.idee)}.</p>` : ""}
  ${a.maladie ? `<p><b style="color:var(--rouge)">Malade : ${esc(a.maladie.nom)}</b></p>` : ""}
  ${a.pensee ? `<p class="dit">${esc(a.pensee)}</p>` : ""}
  <h3>En ce moment</h3><p>${esc(a.detail || acteDe(a).nom)} (${esc(nomLieu(a.lieu))}). Se sent : ${esc(a.emotion)}.</p>${a.intention ? `<p><b>Intention :</b> ${esc(a.intention)}</p>` : ""}
  ${a.reve_ ? `<h3>Rêve de la nuit</h3><p><i>${esc(a.reve_)}</i></p>` : ""}
  ${a.plan.length && a.planJ === jour(minutes()) ? `<h3>Programme du jour</h3><ul class="prog">${a.plan.map((p, i) => `<li class="${i === a.etape ? "ici" : i < a.etape ? "fait" : ""}"><b>${horloge(p.t)}</b> ${esc(p.quoi || ACTES[p.k]?.nom)}</li>`).join("")}</ul>` : ""}
  <h3>Tenue : ${esc(a.tenue)}</h3><div class="tenue">${im ? `<img src="${im.pied}" alt="${esc(a.nom)} en pied" width="150" height="190">` : ""}<div><p>${esc(descTenue(K))}</p><p class="pal">${[...new Set(COULEURS.filter(k => (k !== "couleur2" || K.motif !== "uni" || K.haut === "salopette") && (k !== "couleurChapeau" || K.chapeau !== "aucun") && (k !== "couleurAccessoire" || K.accessoire !== "aucun") && (k !== "couleurBas" || !["robe", "salopette"].includes(K.haut))).map(k => K[k]))].map(c => `<i style="background:${esc(c)}"></i>`).join("")}</p>${a.style ? `<p>${esc(a.style)}</p>` : ""}</div></div>
  <h3>Dans sa tête</h3><p>${esc(BIAIS[a.biais]?.[0] || "")}.${TROUBLES[a.trouble] ? ` ${esc(TROUBLES[a.trouble].nom)}.` : ""}${a.voyage || !POLITIQUES[a.politique] ? "" : ` Politique : ${esc(POLITIQUES[a.politique][0].toLowerCase())}.`}${a.dette > 0 ? ` Doit ${Math.round(a.dette)} pièces de charges.` : ""}</p>${a.crise ? `<p><b style="color:var(--rouge)">En crise</b> : ${esc(a.crise.x)}.</p>` : ""}<p class="meta">Pensé par ${pensePar(a) === "local" ? "le modèle local" : "Claude"}</p>
  ${a.convictions?.length ? `<h3>Ce en quoi ${a.g ? "il" : "elle"} croit</h3><ul>${li(a.convictions.map(q => idee(q)[0] + "."))}</ul>${a.vecu ? `<p class="dit">${esc(a.vecu)}</p>` : ""}` : ""}${a.griefs?.length ? `<h3>N'a pas pardonné</h3><ul>${li(a.griefs.slice().reverse().map(q => `${q.de} : ${q.x}`))}</ul>` : ""}${a.secret ? `<details><summary>Son secret</summary><p>${esc(a.nom)} ${esc(secretDe(a))}.${S.agents.some(o => o.connus?.some(k => k.de === a.nom)) ? ` Le sait : ${esc(S.agents.filter(o => o.connus.some(k => k.de === a.nom)).map(o => o.nom).join(", "))}.` : ""}</p></details>` : ""}
  <h3>Besoins</h3>${Object.keys(BESOINS).map(k => barre(BESOINS[k].nom, a.b[k], "", BESOINS[k].inv)).join("")}
  <h3>Priorités</h3>${a.priorites.length ? `<ol>${li(a.priorites)}</ol>` : "<p>Pas encore définies.</p>"}${a.strategie ? `<p><b>Stratégie :</b> ${esc(a.strategie)}</p>` : ""}
  <h3>Liens</h3>${S.agents.filter(o => o !== a).map(o => `<div class="jauge" style="grid-template-columns:80px minmax(0,1fr) 130px"><span>${esc(o.nom)}</span><i><b style="width:${(a.rel[o.id] + 100) / 2}%;background:${TEINTES[o.id]}"></b></i><span>${lien(a.rel[o.id])}</span></div>`).join("")}
  ${a.engagements.length ? `<h3>Engagements</h3><ul>${li(a.engagements.slice().reverse().map(e => `Jour ${jour(e.t)} : ${e.x}`))}</ul>` : ""}
  <h3>Caractère</h3>${Object.entries(TRAITS).map(([k, [b, c]]) => `<div class="trait"><span>${accord(b, a.g)}</span><i><b style="left:${a.traits[k]}%;background:${T}"></b></i><span>${accord(c, a.g)}</span></div>`).join("")}
  ${a.evolution.length ? `<h3>Ce qui change</h3><ul>${li(a.evolution.slice(-5).reverse().map(e => e.x))}</ul>` : ""}
  ${a.objets.length ? `<h3>Objets</h3><p>${esc(a.objets.join(", "))}</p>` : ""}
  ${a.main ? `<h3>Dans sa main : ${esc(a.main.nom)}</h3><p>${esc(a.main.x)}</p>` : ""}${a.durables.length ? `<h3>N'oubliera pas</h3><ul>${li(a.durables.slice(-6).reverse())}</ul>` : ""}
  ${a.sait.length ? `<h3>Croit savoir</h3><ul>${li(a.sait.slice(-6).reverse().map(q => `${q.x} (${q.de ? "tenu de " + q.de : q.lu ? "lu dans " + q.lu : "vu"})`))}</ul>` : ""}
  <h3>Souvenirs</h3>${a.souvenirs.length ? `<ul>${li(a.souvenirs.slice(-8).reverse().map(s => `Jour ${jour(s.t)}, ${horloge(s.t)} : ${s.x}`))}</ul>` : "<p>Aucun pour l'instant.</p>"}`;
  const f = $("fiche"); if (f.dataset.h !== h) { f.dataset.h = ""; const y = f.scrollTop; f.innerHTML = h; f.scrollTop = y; }
}
function tete() {
  const M = S.mj, cle = JSON.stringify([M.humeur, M.estime, S.lois, S.regles, S.ferme, M.promesse, S.ville.n, S.agents.map(a => a.main?.id), Math.floor(M.plumes), M.faveurs, M.dort === jour(minutes()), M.question]); if ($("corvin-tete").dataset.c === cle) return; $("corvin-tete").dataset.c = cle;
  const o = $("corvin-plus").querySelector("details")?.open;
  const r = [...Object.keys(REGLES).filter(k => S.regles[k] !== 1).map(k => `${REGLES[k]} ×${String(S.regles[k]).replace(".", ",")}`), ...S.lois, ...Object.keys(S.ferme).filter(l => S.ferme[l] >= S.tour).map(l => "Fermé : " + nomLieu(l))];
  const mini = (n, v, t, c) => `<div class="mini"><span>${n} <b>${t}</b></span><i><b style="width:${v}%;background:${c}"></b></i></div>`, p = x => `<p>${x}</p>`;
  $("corvin-tete").innerHTML = `<p class="nom">${esc(M.humeur[0]?.toUpperCase() + M.humeur.slice(1))}</p>${mini("Estime", M.estime, `${Math.round(M.estime)}/100`, "#ffd873")}${mini("Plumes", M.plumes / PLUMES.max * 100, `${Math.floor(M.plumes)}/${PLUMES.max}`, "#cfd6ff")}`;
  $("corvin-plus").innerHTML = (M.dort === jour(minutes()) ? p("Il dort, la tête sous l'aile. Le village se débrouille seul aujourd'hui.") : "") + (M.faveurs ? p(`Il vous doit ${M.faveurs} faveur${M.faveurs > 1 ? "s" : ""}.`) : "") + (M.question ? p(`<b>Il portera votre question aux fenêtres :</b> ${esc(M.question)}`) : "") + (M.promesse ? p(`<b>Il prépare :</b> ${esc(M.promesse)}`) : "") + `<details ${o ? "open" : ""}><summary>Règles en vigueur (${r.length})</summary>${r.map(x => p(esc(x))).join("") || p("Les règles d'origine s'appliquent.")}</details>${atelier()}`;
}
function atelier() {
  const l = [...S.ville.objets.map(o => [o, ouEst(o), o.ou]), ...S.agents.filter(a => a.main).map(a => [a.main, "dans la main " + de(a.nom), a.id])].sort((a, b) => b[0].t - a[0].t);
  return `<details ${$("corvin-plus").querySelectorAll("details")[1]?.open ? "open" : ""}><summary>Atelier de Corvin (${l.length})</summary>${l.length ? `<div class="objets">${l.map(([o, ou, c]) => `<button data-va="${esc(c)}"><img src="${V3.vignette(o)}" alt=""><b>${esc(o.nom)}</b><span>${esc(ou)}</span></button>`).join("")}</div>` : "<p>Rien encore. Suggérez-lui une construction ou un objet : s'il est convaincu, il le sculptera.</p>"}</details>`;
}
let chatVu = "";
function chat(bas) {
  const c = $("chat"), h = (S.mj.chat.length ? "" : `<li>Croâ. Une paire d'yeux de plus au balcon. Vous pouvez me parler, spectateur. Quant à être écouté, cela se mérite.</li>`) + S.mj.chat.map(m => `<li class="${m.de === "vous" ? "vous" : m.scene ? "scene" : ""}">${m.t != null ? `<span class="quand">${m.de === "vous" ? "Vous" : m.scene ? "Corvin, au village" : "Corvin"}, jour ${jour(+m.t)}, ${horloge(+m.t)}</span>` : ""}${esc(m.x)}</li>`).join("") + (attendCorvin ? "<li>Corvin lisse ses plumes et réfléchit…</li>" : "") + (erreurChat ? `<li class="scene">${esc(erreurChat)}</li>` : "");
  // On ne ramène pas en bas quelqu'un qui relit plus haut.
  const suivre = bas || !chatVu || c.scrollHeight - c.scrollTop - c.clientHeight < 60, y = c.scrollTop; if (h !== chatVu) { c.innerHTML = h; chatVu = h; } c.scrollTop = suivre ? c.scrollHeight : y;
}
// Journal
const garde = e => { const t = $("f-type").value, q = $("f-qui").value, v = $("f-vu").value; return (!t || t.split(",").includes(e.k)) && (q === "" || e.a.includes(+q)) && (v === "" || vuPar(e, +v)); };
$("f-type").innerHTML = Object.entries(FILTRES).map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
function journal() { const l = [...vieux, ...S.journal].filter(garde).reverse(); $("liste").replaceChildren(...l.map(ligneJournal)); $("vide").hidden = l.length > 0; $("ancien").hidden = !(S.journal[0]?.n > 1 && !vieux.fin); }
addEventListener("journal", ({ detail: e }) => { if (garde(e)) { $("liste").prepend(ligneJournal(e)); $("vide").hidden = true; } });
$("ancien").onclick = async () => {
  const b = $("ancien"); b.disabled = true; const prem = vieux[0] || S.journal[0];
  try { const plus = (await Pont.appel(`tours?id=${S.id}&avant=${prem.tr}`)).filter(e => e.n < prem.n).sort((x, y) => x.n - y.n), fin = !plus.length || plus[0].n === 1; vieux = [...plus, ...vieux]; vieux.fin = fin; journal(); }
  catch { avis("Le journal ancien n'a pas pu être lu. Réessayez dans un instant."); }
  b.disabled = false;
};
function ouvrir(o) { onglet = o; for (const k of ONGLETS) { $("p-" + k).hidden = k !== o; $("t-" + k).setAttribute("aria-selected", k === o); } if (o === "corvin") { tete(); chat(true); } if (o === "habitants") fiche_(); if (o === "chroniques") chroniques(); page(); ecrire("onglet", o); }
function voir(i) { vu = i; [...$("choix").children].forEach((b, j) => b.setAttribute("aria-pressed", j === i)); $("fiche").scrollTop = 0; ouvrir("habitants"); }
function tout() {
  bulles = {}; $("bulles").replaceChildren(); vieux = []; $("corvin-tete").dataset.c = "";
  $("etiq").innerHTML = Object.keys(LIEUX).map(id => `<button class="lieu" id="nom-${id}" data-lieu="${id}" tabindex="-1">${esc(nomLieu(id))}</button>`).join("") + TEINTES.map((c, i) => `<span class="nm" id="nm${i}" style="background:${c}">${esc(S.agents[i]?.nom || "")}</span>`).join("");
  if (Temps.actif) quitter(); S.agents.forEach(a => V3.vetir(a)); $("suivre").innerHTML = `<option value="">Caméra libre</option><option value="r">Réalisateur automatique</option>` + S.agents.map(a => `<option value="${a.id}">Suivre ${esc(a.nom)}</option>`).join(""); V3.suivre(null);
  $("cartes").innerHTML = S.agents.map(a => `<button data-i="${a.id}"><img src="${V3.images[a.id].tete}" alt="" width="48" height="48"><span class="nom">${esc(a.nom)}</span><span class="quoi"></span><span class="pire meta"></span><span class="veut"></span></button>`).join("");
  $("choix").innerHTML = S.agents.map(a => `<button data-i="${a.id}" style="--c:${TEINTES[a.id]}" aria-pressed="${a.id === vu}">${esc(a.nom)}</button>`).join("");
  $("f-qui").innerHTML = `<option value="">Tout le monde</option>` + S.agents.map(a => `<option value="${a.id}">${esc(a.nom)}</option>`).join(""); $("f-vu").innerHTML = `<option value="">Le spectateur</option>` + S.agents.map(a => `<option value="${a.id}">${esc(a.nom)}</option>`).join("");
  vu = Math.min(vu, S.agents.length - 1); $("rythme").value = S.rythme; $("animation").value = S.animation; $("esprits").value = S.esprits; aideRythme(); pari(); page(); journal(); rendre(); chat();
  const neuf = S.tour === 1 && !S.appels, l = S.agents.map(a => a.nom); if (!Pont.lecture) document.querySelector("h1").textContent = S.nom || "Le village de Corvin";
  $("acc-t").textContent = neuf ? `${l.slice(0, -1).join(", ")} et ${l.at(-1)} emménagent` : "Le village vous attendait";
  $("acc-p").textContent = neuf ? `Chacun pensera par lui-même, sous l'œil de Maître Corvin. ${cadence_(S)} Le village s'arrête de lui-même quand sa part de consommation est atteinte.` : `Jour ${jour(minutes())}, ${horloge(minutes())}. La vie reprend là où vous l'aviez laissée.`;
  if (Pont.lecture) { const f = Pont.fiche; document.title = f.titre; document.querySelector("h1").textContent = f.titre; $("acc-t").textContent = f.titre; $("acc-p").textContent = `${f.auteur ? `Une expérience de ${f.auteur}. ` : ""}${l.slice(0, -1).join(", ")} et ${l.at(-1)}, ${jour(minutes())} jour${jour(minutes()) > 1 ? "s" : ""} de vie. Tout ce qui s'est passé peut être revu.`; $("acc-b").textContent = "Revoir depuis le début"; $("acc-r").textContent = "Dernier jour"; $("acc-r").hidden = jour(minutes()) < 2; $("accueil").hidden = false; return; }
  $("acc-r").hidden = !neuf; $("accueil").hidden = enMarche;
}
$("jouer").onclick = () => enMarche ? pause() : lancer(); $("acc-b").onclick = () => Pont.lecture ? revoir(450) : lancer();
$("sauter").onclick = () => { if (tousDorment() && nuit() && !occupe && S.phase !== "decide") passerNuit(); else { sauter = true; saut = { n: S.n, tr: S.tour }; rendre(); } };
$("reglages").onclick = () => { const o = $("options"); o.hidden = !o.hidden; $("reglages").setAttribute("aria-expanded", !o.hidden); };
$("rythme").onchange = e => { S.rythme = e.target.value = Math.round(borne(nombre(e.target.value, 10), 1, 60)); aideRythme(); rendre(); sauver(); };
$("esprits").onchange = e => { S.esprits = e.target.value; S.maj ||= 1; sauver(); page(); };
$("animation").onchange = e => { S.animation = +e.target.value; S.maj ||= 1; sauver(); };
$("neuf").onclick = creation; $("acc-r").onclick = () => Pont.lecture ? revoir(Math.max(450, (jour(minutes()) - 1) * 1440 + 390)) : creation();
for (const z of ["cartes", "choix"]) $(z).addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) voir(+b.dataset.i); });
document.querySelector(".onglets").onclick = e => e.target.id && ouvrir(e.target.id.slice(2));
document.querySelector(".onglets").onkeydown = e => { const t = [...e.currentTarget.children], i = t.indexOf(e.target), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = t[(i + d + t.length) % t.length]; n.focus(); n.click(); } };
$("f-type").onchange = $("f-qui").onchange = $("f-vu").onchange = journal;
$("mot").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("parler").requestSubmit(); } };
$("parler").onsubmit = async e => {
  e.preventDefault(); const t = $("mot").value.trim(); if (!t || attendCorvin) return;
  erreurChat = ""; attendCorvin = true; $("mot").value = ""; $("envoyer").disabled = true; const p = parlerAuMaitre(t); chat(true); const r = await p;
  attendCorvin = false; $("envoyer").disabled = false; if (r !== "ok") { erreurChat = r || ""; if (!$("mot").value) $("mot").value = t; }
  S.maj ||= 1; chat(true); tete(); sauver();
};
// chat() suit aussi les interventions de scène
const direBase = window.dire; window.dire = (...a) => { direBase(...a); if (a[2] === "mj") chat(); };

// ---------- Caméra et tenues ----------
let auto = false, autoT = 0, autoC = null;
const entrer = id => { $("suivre").value = ""; auto = false; V3.suivre(null); V3.aInterieur(id) ? V3.entrer(id) : V3.aller(id); };
V3.surClic = q => q === "mj" ? ouvrir("corvin") : typeof q === "number" ? voir(q) : entrer(q);
V3.surSuivi = () => { $("suivre").value = ""; auto = false; };
V3.surSortie = () => { V3.suivre(null); $("suivre").value = ""; auto = false; V3.sortir(); };
V3.surVue = () => { const d = V3.dedans; $("sortir").hidden = !d || !!Temps.film; $("sortir").textContent = d ? `Sortir (${nomLieu(d)})` : ""; };
$("sortir").onclick = () => { V3.suivre(null); $("suivre").value = ""; auto = false; V3.sortir(); };
$("etiq").onclick = e => { const b = e.target.closest("[data-lieu]"); if (b) entrer(b.dataset.lieu); };
$("suivre").onchange = e => { const v = e.target.value; auto = v === "r"; autoC = null; V3.filmer(null); V3.suivre(v === "" || auto ? null : +v); };
$("plus").onclick = () => V3.zoomer(.78); $("moins").onclick = () => V3.zoomer(1.28); $("ensemble").onclick = () => { $("suivre").value = ""; auto = false; V3.cadrer(true); }; $("dessus").onclick = () => { $("suivre").value = ""; auto = false; V3.dessus(); };
$("gauche").onclick = () => V3.tourner(-.5); $("droite").onclick = () => V3.tourner(.5);
$("plein").onclick = () => { const e = document.querySelector(".scene"); (document.fullscreenElement ? document.exitFullscreen() : e.requestFullscreen()).catch(() => {}); };
// Réalisateur automatique : il va vers ceux qui parlent, sinon il se promène d'un habitant à l'autre.
function realiser(m) {
  if (!auto || Temps.film) return; const p = V3.parlent().filter(q => typeof q === "number"), t = performance.now(), c = p[0] ?? null;
  if (V3.plan && t - autoT < (c != null ? 5000 : 9000) && !(c != null && autoC == null)) return; autoT = t;
  const q = c ?? Math.floor(Math.random() * S.agents.length); autoC = c; V3.filmer({ cible: q, cadrage: c != null ? pioche(["moyen", "gros_plan", "moyen", "travelling"]) : pioche(["orbite", "large", "travelling"]), i: Math.floor(Math.random() * 50) });
}
addEventListener("tenue", ({ detail: a }) => { V3.vetir(a); $("cartes").children[a.id].querySelector("img").src = V3.images[a.id].tete; });
addEventListener("eclipse", () => { if (!Temps.actif) V3.eclipser(); if (onglet === "corvin") tete(); }); addEventListener("atelier", () => onglet === "corvin" && tete());
$("corvin-plus").onclick = e => { const b = e.target.closest("[data-va]"); if (!b) return; const c = b.dataset.va; /^\d$/.test(c) ? voir(+c) : entrer(c); };
$("modele").onchange = e => { S.modele = Pont.modele = e.target.value; sauver(); };
$("autofilm").checked = lire("autofilm") === "1"; $("autofilm").onchange = e => ecrire("autofilm", e.target.checked ? "1" : "0");
$("voix").checked = lire("voix") === "1"; $("voix").onchange = e => { ecrire("voix", e.target.checked ? "1" : "0"); if (!e.target.checked) window.speechSynthesis?.cancel(); };

// ---------- Revoir : frise du temps et films ----------
let jourVu = 0, retour = false;
const bornes = () => { const d = (jourVu - 1) * 1440; return [Math.max(d, 450), Math.min(d + 1440, minutes())]; };
function frise() {
  if (!Temps.actif) jourVu = jour(minutes());
  const [a, b] = bornes(), t = Temps.actif ? Temps.t : minutes(), c = $("curseur"); c.min = Math.floor(a); c.max = Math.max(Math.ceil(b), a + 1); if (document.activeElement !== c || Temps.joue) c.value = t;
  c.setAttribute("aria-valuetext", `Jour ${jour(t)}, ${horloge(t)}`);
  $("f-heure").textContent = `Jour ${jour(t)}, ${horloge(t)}`; $("lecture").textContent = Temps.joue ? "Pause" : "Lire"; $("direct").disabled = !Temps.actif; $("frise").classList.toggle("revoit", Temps.actif); $("j-avant").disabled = jourVu <= 1; $("j-apres").disabled = jourVu >= jour(minutes());
  const cle = jourVu + ":" + Object.keys(Temps.h.tours).length + ":" + S.n + ":" + Math.round(b); if ($("reperes").dataset.c === cle) return; $("reperes").dataset.c = cle;
  const vus = new Map(); for (const e of [...Object.values(Temps.h.tours).flatMap(q => q.j), ...S.journal]) if ((e.k === "evenement" || e.d) && e.t >= a && e.t <= b) vus.set(e.n, e);
  $("reperes").innerHTML = [...vus.values()].map(e => `<i class="${e.d ? "mq" : ""}" style="left:${(e.t - a) / Math.max(1, b - a) * 100}%" title="${esc(horloge(+e.t))} : ${esc(e.h || "")}"></i>`).join(""); reperes = [...vus.values()].map(e => e.t).sort((x, y) => x - y);
}
let reperes = [];
async function revoir(t, joue = true) {
  t = borne(t, 450, minutes());
  try { await sauverTout(); const j = jour(t); if (!Temps.h.j?.has(j) || j === jour(minutes()) ) { await Temps.charger(Math.max(450, (j - 1) * 1440 - 30), Math.min(j * 1440, minutes())); (Temps.h.j ||= new Set()).add(j); } } catch { return avis(FATALES.serveur); }
  if (Pont.lecture && !Temps.enregistre(t)) { const n = Object.keys(Temps.h.tours).map(Number).filter(n => Temps.h.tours[n].k && Temps.h.tours[n].k.t >= t).sort((x, y) => x - y)[0]; if (n) t = Temps.h.tours[n].k.t; }
  if (!Temps.enregistre(t)) { const p = Object.keys(Temps.h.tours).find(n => Temps.h.tours[n].k); avis("Ce moment date d'avant l'enregistrement des scènes : il ne peut pas être rejoué."); if (!p || Temps.actif) return; return; }
  if (!Temps.actif) { retour = enMarche; $("bulles").hidden = true; $("accueil").hidden = true; laps = null; }
  avis(""); Temps.actif = true; Temps.t = t; Temps.joue = joue; jourVu = jour(t); $("revues").hidden = false; rendre();
}
window.quitter = () => { finirFilm(); Temps.actif = Temps.joue = false; $("revues").hidden = true; $("revues").replaceChildren(); $("revues").dataset.c = ""; $("bulles").hidden = false; dernier = performance.now(); S.agents.forEach(a => V3.vetir(a, true)); if (retour) enMarche = true; else if (!enMarche && !Pont.lecture) $("accueil").hidden = false; rendre(); };
let cadence = 0;
V3.avant = dt => {
  if (Temps.actif && Temps.film) filmer(dt);
  else if (Temps.actif && Temps.joue) { Temps.t += dt * Temps.allure(Temps.t) * Temps.vit; if (Temps.t >= minutes()) { Temps.t = minutes(); Temps.joue = false; } if ((cadence += dt) > .25) { cadence = 0; $("temps").textContent = `Rediffusion : jour ${jour(Temps.t)}, ${horloge(Temps.t)}`; frise(); } }
  realiser();
};
$("curseur").oninput = e => { const t = +e.target.value; if (Temps.actif && Temps.enregistre(t)) { Temps.t = t; frise(); $("temps").textContent = `Rediffusion : jour ${jour(t)}, ${horloge(t)}`; } };
$("curseur").onchange = e => { const t = +e.target.value; if (!Temps.actif || !Temps.enregistre(t)) revoir(t, false); };
$("lecture").onclick = () => { if (!Temps.actif) return revoir(Math.max(450, minutes() - 60)); Temps.joue = !Temps.joue; if (Temps.joue && Temps.t >= minutes() - .1) Temps.t = bornes()[0]; frise(); };
$("heure-prec").onclick = () => revoir(Math.max(450, (Temps.actif ? Temps.t : Math.floor(minutes() / 60) * 60) - 60));
$("avant").onclick = () => { const t = Temps.actif ? Temps.t : minutes(), q = reperes.filter(x => x < t - 1.5).at(-1); if (q != null) revoir(q, Temps.joue || !Temps.actif); };
$("apres").onclick = () => { const q = reperes.find(x => x > (Temps.actif ? Temps.t : minutes()) + .6); if (q != null) revoir(q, Temps.joue); };
$("vitesse").onchange = e => Temps.vit = +e.target.value;
$("j-avant").onclick = () => revoir(Math.max(450, (jourVu - 2) * 1440 + 390)); $("j-apres").onclick = () => revoir(jourVu * 1440 + 390);
$("direct").onclick = () => quitter();
$("liste").onclick = e => { const b = e.target.closest(".revoir"); if (!b) return; const t = +b.closest("li").dataset.t; revoir(t - .5).then(() => { const e = Temps.actif && Temps.entrees(t - .1, t + .1).find(e => e.d); if (e) Temps.t = Temps.debut(e) - .1; }); };

// Un film : les plans choisis par Corvin, et chaque conversation de l'heure jouée en entier, réplique par réplique.
function scenario(c) {
  const dial = Temps.entrees(c.t, c.t + 59.9).filter(e => e.d?.length > 1 && e.a.length > 1), vus = new Set(), out = [];
  const jouer = e => { vus.add(e); const d = Temps.debut(e), p = Temps.pasDe(e); e.d.forEach((q0, i) => morceaux(q0.x, 230).forEach((x, k, M) => { const q = { a: q0.a, x, g: k ? "" : q0.g }; out.push({ t0: d + (i + k / M.length) * p, t1: d + (i + (k + 1) / M.length) * p, cible: +q.a, cadrage: ["moyen", "gros_plan", "gros_plan", "moyen", "contre_plongee", "gros_plan"][i % 6], effet: "aucun", n: "", dit: q, e, dur: Math.max(2.6, (q.x.length + (q.g?.length || 0)) * .058 + .9) }); })); };
  const entre = e => out.push({ t0: Temps.debut(e), t1: Temps.debut(e), cible: e.l && LIEUX[e.l] ? e.l : "village", cadrage: "moyen", effet: "aucun", n: e.h || "", dur: 3 });
  const touche = (e, p) => { const d = Temps.debut(e) - c.t; return d < p.m + p.d && d + 14 > p.m && (p.cible === "village" || p.cible === e.l || e.a.includes(p.cible)); };
  for (const p of c.plans) {
    for (const e of dial) if (!vus.has(e) && Temps.debut(e) + 14 < c.t + p.m) { entre(e); jouer(e); }
    const e = dial.find(e => !vus.has(e) && touche(e, p)); if (!e && dial.some(e => vus.has(e) && touche(e, p)) && !p.n) continue;
    out.push({ t0: c.t + p.m, t1: c.t + p.m + (e ? 0 : p.d), cible: p.cible, cadrage: p.cadrage, effet: p.effet, n: p.n, dur: Math.max(e ? 3 : 4.5, p.n.length * .068 + 1.2) }); if (e) jouer(e);
  }
  for (const e of dial) if (!vus.has(e)) { entre(e); jouer(e); }
  return out;
}
async function jouerFilm(c) {
  if (!c) return; await revoir(c.t + (c.plans[0]?.m || 0)); if (!Temps.actif) return; const plans = scenario(c); if (!plans.length) return quitter();
  Temps.film = { c, plans, i: -1, q: 0, dur: 0 }; $("ecran-film").hidden = false; $("carton").textContent = c.h; $("carton-h").textContent = `Jour ${jour(c.t)}, ${horloge(c.t)}`; $("ecran-film").className = "titre"; $("legende").textContent = ""; $("passer").hidden = true; $("presente").hidden = true; auto = false; $("suivre").value = ""; document.querySelector(".scene").classList.add("film"); V3.filmer({ cible: "village", cadrage: "large", i: 0 });
}
function filmer(dt) {
  const f = Temps.film; f.q += dt;
  if (f.i < 0 ? f.q > 3.4 : f.q > f.plans[f.i].dur) {
    f.i++; f.q = 0; const p = f.plans[f.i], av = f.plans[f.i - 1]; if (!p) return quitter(); f.dit = p.dit ? { a: +p.dit.a, x: p.dit.x } : null; $("passer").hidden = !p.dit;
    if (!p.dit || !av?.dit) { $("ecran-film").className = "effet-" + p.effet; V3.poserEffet(p.effet); toileEffet(p.effet); }
    const L = $("legende"); L.classList.toggle("dit", !!p.dit);
    if (p.dit) { const n = document.createElement("b"), g = document.createElement("i"); n.textContent = nomA(p.dit.a, p.t0); n.style.color = `color-mix(in srgb, ${TEINTES[p.dit.a] || "#fff"} 55%, #fff)`; g.textContent = p.dit.g ? p.dit.g : ""; L.replaceChildren(n, g, document.createTextNode(p.dit.x)); } else L.textContent = p.n;
    V3.filmer({ cible: p.cible, cadrage: p.cadrage, dedans: V3.aInterieur(p.cible) && p.cadrage !== "large" && p.cadrage !== "plongee", i: f.i }); if (!p.dit) dicter(p.n);
  }
  const p = f.plans[f.i]; if (p) Temps.t = Math.min(minutes(), p.t0 + (p.t1 - p.t0) * Math.min(.98, f.q / p.dur));
}
$("passer").onclick = () => { const f = Temps.film; if (!f) return; const e = f.plans[f.i]?.e; while (e && f.plans[f.i + 1]?.e === e) f.i++; f.q = 1e9; };
const toileEffet = e => { const t = $("toile"); if (t) t.style.filter = { sepia: "sepia(.75) contrast(1.05)", noir_et_blanc: "grayscale(1) contrast(1.15)", reve: "blur(1px) saturate(1.35) brightness(1.12)", tension: "contrast(1.3) saturate(.65) brightness(.85)", fete: "saturate(1.3) brightness(1.05)" }[e] || ""; };
function dicter(t) { const s = window.speechSynthesis; if (!s || !$("voix").checked || !t) return; s.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; u.pitch = .7; u.rate = 1.02; const v = s.getVoices().find(q => /^fr/i.test(q.lang)); if (v) u.voice = v; s.speak(u); }
function finirFilm() { if (!Temps.film) return; Temps.film = null; $("ecran-film").hidden = true; document.querySelector(".scene").classList.remove("film"); V3.poserEffet("aucun"); toileEffet("aucun"); V3.filmer(null); window.speechSynthesis?.cancel(); V3.cadrer(true); }
$("couper").onclick = () => quitter();
addEventListener("keydown", e => { if (e.key === "Escape" && Temps.film) quitter(); });

// ---------- Chroniques ----------
let echelle = "h";
function chroniques() {
  const C = S.chroniques, l = C[echelle].slice().reverse(); for (const b of $("echelles").children) b.setAttribute("aria-pressed", b.dataset.e === echelle);
  $("chro").innerHTML = l.map(c => `<li><p class="meta">${echelle === "h" ? `Jour ${jour(c.t)}, de ${horloge(c.t)} à ${horloge(c.t + 60)}` : echelle === "j" ? `Jour ${+c.j}` : `Semaine ${+c.s}`}</p><h3>${esc(c.h)}</h3><p>${esc(c.x)}</p>${echelle === "h" ? `<div class="cmd">${c.plans.length ? `<button class="fort" data-film="${+c.t}">Voir le film</button>` : ""}<button data-t="${+c.t}">Rejouer l'heure</button></div>` : ""}</li>`).join("") || `<li><p>${{ h: "La première chronique arrive à la fin de l'heure de village en cours.", j: "Le premier résumé de journée arrive après minuit, heure du village.", s: "Le premier résumé de semaine arrive après sept jours de village." }[echelle]}</p></li>`;
}
$("echelles").onclick = e => { if (e.target.dataset.e) { echelle = e.target.dataset.e; chroniques(); } };
$("chro").onclick = e => { const f = e.target.dataset.film, t = e.target.dataset.t; if (f) jouerFilm(S.chroniques.h.find(c => c.t === +f)); if (t) revoir(+t); };
let propose = null;
addEventListener("chronique", ({ detail: { c, montrer } }) => {
  if (onglet === "chroniques") chroniques(); sauver(); if (!c || !montrer || Temps.actif) return;
  if ($("autofilm").checked && enMarche && !document.hidden) return jouerFilm(c);
  propose = c; $("presente-t").textContent = c.h; $("presente").hidden = false;
});
$("voir-film").onclick = () => jouerFilm(propose); $("plus-tard").onclick = () => $("presente").hidden = true;

// ---------- Gazette, culture, observatoire ----------
function page() {
  if (!S) return; const z = $(onglet); if (!["gazette", "culture", "observatoire"].includes(onglet)) return;
  const y = z.scrollTop, ouverts = [...z.querySelectorAll("details")].map(d => d.open), h = onglet === "gazette" ? pageGazette() : onglet === "culture" ? pageCulture(rayon) : pageObservatoire(!Pont.lecture); if (z.dataset.h === h) return;
  z.dataset.h = ""; z.innerHTML = h; z.dataset.h = h; z.scrollTop = y; z.querySelectorAll("details").forEach((d, i) => d.open = !!ouverts[i]); if (froid) etatFroid();
  if (onglet === "culture") $("rayons").innerHTML = Object.entries(RAYONS).map(([k, n]) => `<button data-r="${k}" aria-pressed="${k === rayon}">${n}</button>`).join("");
}
let attente; addEventListener("culture", () => { clearTimeout(attente); attente = setTimeout(() => { page(); pari(); }, 400); });
addEventListener("parole", () => onglet === "corvin" && chat()); addEventListener("habitants", () => tout()); $("voyageur").onclick = () => { const m = $("mot"); m.value = "Faites venir un voyageur : "; m.focus(); m.setSelectionRange(m.value.length, m.value.length); };
$("rayons").onclick = e => { if (e.target.dataset.r) { rayon = e.target.dataset.r; $("culture").scrollTop = 0; page(); } };
let froid = "", froidOccupe = false; const etatFroid = () => { const e = $("froid-etat"); if (e) e.textContent = froid; for (const b of document.querySelectorAll("[data-froid]")) b.disabled = froidOccupe; };
$("observatoire").onclick = async e => { const k = e.target.dataset?.froid; if (!k || froidOccupe) return; froidOccupe = true; froid = "Huit témoins réfléchissent…"; etatFroid(); const r = await temoinFroid(k); froidOccupe = false; froid = r === "ok" ? "Le résultat est ci-dessous." : r || ""; page(); etatFroid(); sauver(); };
function pari() {
  const m = minutes(), j = jour(m), k = j + (heure() >= 12 ? 1 : 0), deja = S.paris.find(p => p.j === k && p.qui === "vous");
  $("paris").innerHTML = S.paris.filter(p => p.j >= j).map(p => `<p><b>${p.qui === "corvin" ? "Corvin" : "Vous"}, jour ${+p.j}</b> : ${esc(p.x)}</p>`).join("") || `<p>Prédisez un fait. Corvin juge le soir, et chaque pari gagné l'oblige à vous accorder une faveur.</p>`;
  $("f-pari").hidden = !!deja; $("l-pari").textContent = `Votre pari pour le jour ${k}`;
}
$("f-pari").onsubmit = e => { e.preventDefault(); if (parier($("x-pari").value)) { $("x-pari").value = ""; pari(); S.maj ||= 1; sauver(); } };

// ---------- Consommation et moteur ----------
const cadence_ = s => { const m = s.rythme * s.pas / 60; return `Un choix possible toutes les ${m < 1 ? Math.round(m * 60) + " secondes" : String(Math.round(m * 10) / 10).replace(".", ",") + " minutes"}, une journée de village en ${s.rythme * 24 < 100 ? Math.round(s.rythme * 24) + " minutes" : String(Math.round(s.rythme * 24 / 6) / 10).replace(".", ",") + " heures"}.`; };
const aideRythme = () => $("aide-rythme").textContent = cadence_(S);
function jauge() {
  const b = Pont.budget; if (!b) return; const pc = v => String(Math.round(v * 10) / 10).replace(".", ","), api = b.moteur === "api", max = api ? 100 : b.part, u = Math.min(100, b.utilise / max * 100);
  $("jauge").innerHTML = `<p><b>${api ? `${b.dollars.toFixed(2).replace(".", ",")} $ sur ${pc(b.max)} $` : `${pc(b.utilise)} % du forfait, sur ${b.part} % réservés au village`}</b>${b.plus > .05 ? `, plus ${pc(b.plus)} % en champ libre` : ""}, ${b.appels} appels en 7 jours</p><i class="tige"><b style="width:${u}%"></b></i><p class="aide">${api ? "Coût calculé au tarif public." : b.mesure ? "Mesuré sur la jauge de votre compte." : "Estimation prudente : la vraie taille de votre forfait se mesure au fil des appels."}${!api && b.semaine != null ? ` Tous projets confondus : ${pc(b.semaine * 100)} % de la semaine${b.cinq != null ? ` et ${pc(b.cinq * 100)} % des 5 heures` : ""}.` : ""}${b.stop ? ` ${esc(texteBudget(b))}` : b.eco ? " Le village passe en mode économe." : ""}</p>`;
  $("part").value = b.part || 25; $("part").closest("label").hidden = api;
}
addEventListener("budget", jauge);
function champLibre() {
  const b = Pont.budget, L = b?.libre; $("libre").hidden = !b || b.moteur === "api"; $("l-choix").hidden = !!L; $("l-oui").textContent = L ? "Revenir à la part habituelle" : "Laisser le champ libre";
  $("l-etat").textContent = L ? `Champ libre jusqu'à ${new Date(L.fin).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" })}, sans dépasser ${Math.round(L.plafond * 100)} % de la semaine. Ensuite, le village reprend sa part de ${b.part} %.` : "Pas d'autre projet en cours ? Le village peut dépasser sa part pendant un temps.";
}
addEventListener("budget", champLibre);
$("l-oui").onclick = async () => { try { Pont.suivre(await Pont.appel("budget", "POST", { libre: Pont.budget?.libre ? null : { heures: +$("l-heures").value, plafond: +$("l-plafond").value } })); if (Pont.budget.libre && !Pont.budget.stop) avis(""); } catch { avis(FATALES.serveur); } };
$("part").onchange = async e => { try { Pont.suivre(await Pont.appel("budget", "POST", { part: +e.target.value })); } catch { avis(FATALES.serveur); } };
let moteur = null; function vueMoteur(m) { moteur = m; $("moteur").value = m.moteur; $("plafond").value = m.plafond; $("cle").placeholder = m.cle ? "Clé enregistrée " + m.cle : "sk-ant-…"; $("f-cle").hidden = m.moteur !== "api"; }
$("moteur").onchange = async e => { $("e-moteur").textContent = ""; if (e.target.value === "api") { $("f-cle").hidden = false; $("e-moteur").textContent = "Rien ne change tant que vous n'avez pas validé une clé."; return; } try { vueMoteur(await Pont.appel("moteur", "POST", { moteur: "claude-code" })); $("e-moteur").textContent = "Les habitants pensent avec Claude Code."; } catch { avis(FATALES.serveur); } };
$("f-cle").onsubmit = async e => { e.preventDefault(); const cle = $("cle").value.trim(); if (!cle && !moteur?.cle) return $("e-moteur").textContent = "Collez d'abord votre clé."; try { vueMoteur(await Pont.appel("moteur", "POST", { moteur: "api", plafond: +$("plafond").value, ...(cle ? { cle } : {}) })); $("cle").value = ""; $("e-moteur").textContent = "Les habitants pensent avec votre clé API."; } catch (x) { $("e-moteur").textContent = x.code === "cle" ? "Cette clé n'a pas la bonne forme : elle commence par sk-ant-." : FATALES.serveur; } };

function vueAnnexe(a) {
  Pont.annexe = !!a.actif; if (document.activeElement !== $("a-url")) $("a-url").value = a.url; if (document.activeElement !== $("a-modele")) $("a-modele").value = a.modele; $("a-non").hidden = !a.actif;
  $("e-annexe").textContent = !a.actif ? "Pas utilisé : Claude fait tout." : `Utilisé. ${a.faits} tâche${a.faits > 1 ? "s" : ""} faite${a.faits > 1 ? "s" : ""} depuis le lancement${a.rates ? `, ${a.rates} reprise${a.rates > 1 ? "s" : ""} par Claude` : ""}.${a.muet ? " Il ne répond pas en ce moment : Claude prend le relais." : ""}`;
}
$("f-annexe").onsubmit = async e => {
  e.preventDefault(); $("a-oui").disabled = true; $("e-annexe").textContent = "Essai en cours. Le premier chargement d'un modèle peut prendre une minute…";
  try { const a = await Pont.appel("annexe", "POST", { url: $("a-url").value, modele: $("a-modele").value }); vueAnnexe(a); $("e-annexe").textContent = `Le modèle a répondu « ${a.dit} » en ${a.duree} s. Il pense maintenant pour une partie des habitants.`; }
  catch (x) { $("e-annexe").textContent = { adresse: "Adresse ou modèle non valable. L'adresse doit être sur cet ordinateur ou votre réseau.", meme_port: "Cette adresse est celle du village lui-même. Donnez le port de votre serveur de modèles.", cle: "Le serveur refuse la clé. Vérifiez STRATA_API dans le fichier .env.", invalid_json: "Le modèle a répondu, mais pas dans le format demandé." }[x.code] || "Le modèle local ne répond pas. Vérifiez qu'il est lancé."; }
  $("a-oui").disabled = false;
};
$("a-non").onclick = async () => { try { vueAnnexe(await Pont.appel("annexe", "POST", { actif: false })); } catch { avis(FATALES.serveur); } };
$("d-annexe").ontoggle = () => { if ($("d-annexe").open) Pont.appel("annexe").then(vueAnnexe).catch(() => {}); };

// ---------- Site commun ----------
function vuePartage(p) {
  if (!$("p-titre").value) $("p-titre").value = p.titre || S.nom; $("p-auteur").value ||= p.auteur; $("p-publier").disabled = !p.pret; $("p-publier").textContent = p.actif ? "Envoyer maintenant" : "Publier ce village"; $("p-arreter").hidden = !p.actif; $("p-retirer").hidden = !p.t;
  $("p-etat").innerHTML = !p.pret ? "Le site commun n'est pas encore branché : il manque le fichier commun.json." : p.erreur ? esc(p.erreur) : p.t ? `${p.actif ? "Publié" : "Envois suspendus"}. Dernier envoi : ${esc(new Date(p.t).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }))}.${lienSur(p.lien) ? ` <a href="${lienSur(p.lien)}" target="_blank" rel="noopener">Voir en ligne</a>` : ""}` : "Ce village n'est pas publié.";
}
async function partager(v, t) { $("p-etat").textContent = t; try { await sauverTout(); vuePartage(await Pont.appel("partage", "POST", v)); } catch { $("p-etat").textContent = FATALES.serveur; } }
$("f-partage").onsubmit = e => { e.preventDefault(); S.maj ||= 1; partager({ actif: true, titre: $("p-titre").value, auteur: $("p-auteur").value }, "Envoi en cours…"); };
$("p-arreter").onclick = () => partager({ actif: false }, "Un instant…"); $("p-retirer").onclick = () => partager({ retirer: true }, "Retrait en cours…");

// ---------- Fonder un village ----------
let perso = [], modeFlux = false;
const jeter = () => { enMarche = false; sauter = false; for (const f of file.splice(0)) f.ko({ code: "cancelled" }); };
function installer(neuf) {
  vu = 0; if (neuf || !S.cles[S.tour]) poserCle(); ecritJusque = neuf ? 0 : S.tour; Temps.h = { tours: {}, villes: {} }; propose = null; $("presente").hidden = true; $("p-titre").value = ""; $("p-etat").textContent = ""; avis("");
  if (neuf) { S.modele = Pont.modele; S.maj = 1; neufs.add(S.id); } else $("modele").value = Pont.modele = S.modele || "sonnet"; tout(); boutons();
  return (neuf ? sauver().then(() => ajour) : Promise.resolve()).then(() => Pont.appel("partage")).then(vuePartage).catch(() => {});
}
async function mesVillages() {
  $("vi-etat").textContent = ""; $("vi-liste").replaceChildren(); if (!$("villages").open) $("villages").showModal();
  try {
    if (S.maj) await sauverTout(); const l = await Pont.appel("villages");
    $("vi-liste").innerHTML = l.map(v => `<li><div><b>${esc(v.nom || v.habitants.join(", "))}</b><span class="meta">${v.nom ? esc(v.habitants.join(", ")) + ". " : ""}Jour ${+v.jour}${v.maj > 1 ? `, vu le ${esc(new Date(v.maj).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}` : ""}${v.publie ? ", publié" : ""}</span></div>${v.ouvert ? "<span>Ouvert</span>" : `<button data-o="${esc(v.id)}">Ouvrir</button>`}</li>`).join("") || "<li>Aucun village enregistré pour l'instant.</li>";
  } catch { $("vi-etat").textContent = FATALES.serveur; }
}
$("mes").onclick = mesVillages; $("vi-non").onclick = () => $("villages").close();
$("vi-liste").onclick = async e => {
  const id = e.target.dataset?.o; if (!id) return; for (const b of $("vi-liste").querySelectorAll("button")) b.disabled = true; $("vi-etat").textContent = "Ouverture…";
  try { jeter(); if (S.maj) await sauverTout(); const s = await Pont.appel("villages", "POST", { ouvrir: id }); S = completer(s); $("villages").close(); await installer(false); }
  catch { $("vi-etat").textContent = "Ce village n'a pas pu être ouvert. Rechargez la page, puis réessayez."; }
};
$("journaux").onclick = () => creation(true);
function creation(flux) {
  modeFlux = flux === true; $("cr-neuf").hidden = modeFlux; for (const c of $("cr-neuf").querySelectorAll("input,select")) c.disabled = modeFlux; $("cr-t").textContent = modeFlux ? "Journaux et flux RSS" : "Fonder un nouveau village"; $("cr-oui").textContent = modeFlux ? "Enregistrer" : "Fonder ce village"; if ($("villages").open) $("villages").close();
  const parFam = {}; for (const [n, f] of Object.entries(SOURCES)) (parFam[f] ||= []).push(n); const pris = S.flux?.noms; perso = (S.flux?.perso || []).slice();
  $("cr-flux").innerHTML = Object.entries(parFam).map(([f, l]) => `<div><b>${FAMILLES[f]}</b>${l.map(n => `<label><input type="checkbox" name="flux" value="${esc(n)}" ${!pris || pris.includes(n) ? "checked" : ""}> ${esc(n)}</label>`).join("")}</div>`).join("");
  $("cr-nb").value = borne(residents().length, 2, 6); $("cr-voy").value = String([0, .35, .7].includes(S.voyages) ? S.voyages : .35); $("cr-pas").value = S.pas; $("cr-rythme").value = Math.round(borne(S.rythme, 1, 60)); $("cr-titre").value = ""; $("cr-anim").value = S.animation; $("cr-alerte").hidden = !modeFlux && S.tour === 1 && !S.appels; $("cr-alerte").textContent = modeFlux ? "Le changement compte dès le prochain journal du matin. Un habitant abonné à un journal retiré en choisira un autre." : "Votre village actuel est gardé. Vous le retrouverez dans « Mes villages »."; $("cr-essai").textContent = ""; mesFlux(); bilan(); $("creation").showModal();
}
const mesFlux = () => $("cr-perso").innerHTML = perso.map((p, i) => `<p>${esc(p.nom)} <button type="button" data-x="${i}" aria-label="Retirer ${esc(p.nom)}">Retirer</button></p>`).join("");
const bilan = () => $("cr-bilan").textContent = cadence_({ rythme: borne(nombre($("cr-rythme").value, 10), 1, 60), pas: +$("cr-pas").value }) + (+$("cr-nb").value > 5 ? " Plus il y a d'habitants, plus la part du forfait se remplit vite." : "");
$("f-creation").oninput = bilan; $("cr-perso").onclick = e => { const i = e.target.dataset.x; if (i != null) { perso.splice(+i, 1); mesFlux(); } };
$("cr-ajouter").onclick = async () => {
  const nom = $("cr-nom").value.trim(), url = $("cr-url").value.trim(); if (!nom || !/^https?:\/\//.test(url)) return $("cr-essai").textContent = "Donnez un nom et une adresse qui commence par https://.";
  $("cr-essai").textContent = "Lecture du flux…"; let n = 0; try { n = (await Pont.appel("essai-flux", "POST", { url })).n; } catch {}
  if (!n) return $("cr-essai").textContent = "Aucun article récent trouvé à cette adresse. Vérifiez que c'est bien un flux RSS ou Atom."; perso.push({ nom, url }); mesFlux(); $("cr-nom").value = $("cr-url").value = ""; $("cr-essai").textContent = `${n} articles récents. Flux ajouté.`;
};
$("f-creation").onsubmit = e => {
  if (e.submitter?.value !== "oui") return; const noms = [...document.querySelectorAll("[name=flux]:checked")].map(c => c.value), tous = noms.length === Object.keys(SOURCES).length && !perso.length;
  if (modeFlux) { S.flux = tous ? null : { noms, perso: perso.slice() }; for (const a of S.agents) if (a.abonne && !sourcesDispo().includes(a.abonne)) a.abonne = ""; S.maj ||= 1; sauver(); return avis("Les journaux sont changés. Les habitants liront les nouveaux demain matin."); }
  const o = { nom: $("cr-titre").value, nb: nombre($("cr-nb").value, 4), pas: [15, 30, 60].includes(+$("cr-pas").value) ? +$("cr-pas").value : 30, rythme: Math.round(borne(nombre($("cr-rythme").value, 10), 1, 60)), flux: tous ? null : { noms, perso: perso.slice() }, voyages: borne(nombre($("cr-voy").value, .35), 0, 1), animation: +$("cr-anim").value };
  jeter(); (S.maj ? sauverTout() : Promise.resolve()).then(() => { S = nouveauVillage(o); return installer(true); });
};

// ---------- Démarrage ----------
async function demarrer() {
  if (Pont.lecture) document.body.classList.add("lecture");
  ouvrirSansRendu(lire("onglet"));
  try { V3.creer($("vue")); } catch (e) { console.error(e); return avis("La 3D n'a pas pu démarrer. Activez l'accélération matérielle dans votre navigateur, puis rechargez la page."); }
  let s = null;
  try { s = await Pont.appel("etat"); charge = true; if (!(await Pont.appel("sante")).claude) avis(FATALES.introuvable); } catch (e) { if (Pont.lecture) { console.error(e); $("temps").textContent = ""; $("accueil").hidden = true; return avis(e?.code === "absent" ? "Ce village n'est plus en ligne." : "Ce village n'a pas pu être lu. Réessayez dans un instant."); } return avis(FATALES.serveur); }
  S = s?.v === 1 ? completer(s) : nouveauVillage(); ecritJusque = S.tour; if (!S.cles[S.tour]) poserCle(); $("modele").value = Pont.modele = S.modele || "sonnet"; tout();
  if (Pont.lecture) return;
  Pont.appel("moteur").then(vueMoteur).catch(() => {}); Pont.appel("annexe").then(vueAnnexe).catch(() => {}); Pont.appel("partage").then(vuePartage).catch(() => {});
}
function ouvrirSansRendu(o) { onglet = ONGLETS.includes(o) ? o : "journal"; for (const k of ONGLETS) { $("p-" + k).hidden = k !== onglet; $("t-" + k).setAttribute("aria-selected", k === onglet); } }
demarrer();
}
