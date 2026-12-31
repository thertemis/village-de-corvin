// Revoir le passé : lit l'enregistrement et reconstitue le village à n'importe quelle minute.
const tourDe = t => Math.floor((t - 450) / S.pas) + 1, PAS = 250;   // PAS : unités de carte parcourues par minute de village
// Une longue réplique s'affiche par morceaux, coupés aux fins de phrase.
function morceaux(t, n) {
  const out = []; let c = "";
  for (const mot of String(t).trim().split(/\s+/)) { if (c && c.length + mot.length + 1 > n) { const i = Math.max(...[". ", "! ", "? ", "… "].map(f => c.lastIndexOf(f))); if (i > n * .4) { out.push(c.slice(0, i + 1)); c = c.slice(i + 2); } else { out.push(c + " …"); c = ""; } } c += (c ? " " : "") + mot; }
  if (c) out.push(c); return out;
}
const Temps = {
  actif: false, joue: false, t: 0, vit: 1, h: { tours: {}, villes: {} }, film: null, reprise: false,
  async charger(de, a) {                                         // minutes de village
    const r = await Pont.appel(`histoire?id=${S.id}&de=${Math.max(1, tourDe(de))}&a=${Math.max(1, tourDe(a))}`);
    Object.assign(Temps.h.tours, r.tours); Object.assign(Temps.h.villes, r.villes);
  },
  entrees: (de, a) => Object.keys(Temps.h.tours).filter(n => n >= tourDe(de) && n <= tourDe(a)).flatMap(n => Temps.h.tours[n].j).filter(e => e.t >= de && e.t <= a).sort((x, y) => x.n - y.n),
  enregistre: t => { for (let n = tourDe(t); n > 0 && n > tourDe(t) - enTours(12); n--) if (Temps.h.tours[n]?.k) return n; return 0; },
  // Où en est chacun à la minute t : image clé de la demi-heure, puis départs enregistrés.
  monde(t) {
    const n = Temps.enregistre(t), T = Temps.h.tours[n]; if (!T) return null;
    const m = T.m.filter(e => e.t <= t); let w = T.k.w, vn = T.k.vn, ecl = 0;
    const agents = T.k.a.map((k, i) => {
      const a = { id: i, lieu: k.l, place: k.p, acte: k.c, objet: k.o, skin: k.s, x: LIEUX[k.l].x + (k.p - 1.5) * 58, y: RUES[LIEUX[k.l].r], va: false, sens: 0 };
      const mv = m.filter(e => e.i === i && e.l);
      mv.forEach((e, j) => {
        const fin = mv[j + 1]?.t ?? t; let d = (fin - e.t) * PAS; const c = e.l === a.lieu ? [] : chemin(a, e.l, e.p); a.va = false;
        for (const [x, y] of c) { const dx = x - a.x, dy = y - a.y, l = Math.hypot(dx, dy); if (l > d) { a.x += dx / l * d; a.y += dy / l * d; a.va = true; break; } a.x = x; a.y = y; d -= l; }
        Object.assign(a, { lieu: e.l, place: e.p, acte: e.c, objet: e.o });
      });
      for (const e of m) if (e.i === i && e.s) a.skin = e.s; return a;
    });
    for (const e of m) { if (e.w) w = e.w; if (e.vn != null) vn = e.vn; }
    for (const e of T.m) if (e.ecl) ecl = Math.max(ecl, borne(1.6 - Math.abs(t - e.t - .2) / 1.6, 0, 1));
    return { t, agents, meteo: w, ville: Temps.h.villes[vn] || S.ville, eclipse: ecl };
  },
  // Une discussion ne commence, à l'image, que lorsque tout le monde est arrivé.
  debut(e) {
    const T = Temps.h.tours[e.tr]; if (!e.d || !T?.k) return e.t; let t = e.t;
    for (const i of e.a) { const k = T.k.a[i], v = T.m.find(q => q.i === i && q.l && q.t <= e.t + 1); if (!k || !v || v.l === k.l) continue; const p = { x: LIEUX[k.l].x + (k.p - 1.5) * 58, y: RUES[LIEUX[k.l].r] }; let d = 0, o = [p.x, p.y]; for (const c of chemin(p, v.l, v.p)) { d += Math.hypot(c[0] - o[0], c[1] - o[1]); o = c; } t = Math.max(t, v.t + d / PAS + .3); }
    return Math.min(t, 450 + e.tr * S.pas - 3);
  },
  // Durée d'une réplique en minutes de village : la conversation tient dans son tour.
  pasDe: e => Math.max(.02, Math.min(1.6, 14 / e.d.length, (450 + e.tr * S.pas - .2 - Temps.debut(e)) / e.d.length)),
  // Pendant une conversation, le temps ralentit assez pour que chaque réplique se lise.
  allure(t) { let v = .5; for (const e of Temps.entrees(t - 30, t + 4)) if (e.d) { const p = Temps.pasDe(e), i = Math.floor((t - Temps.debut(e)) / p); if (i >= 0 && i < e.d.length) v = Math.min(v, p / Math.max(2.2, e.d[i].x.length * .055)); } return v; },
  // Ce qui se dit ou se pense à la minute t.
  paroles(t) {
    const dit = Temps.film?.dit; if (Temps.film) return dit ? [{ qui: dit.a, x: dit.x, k: "parole" }] : [];
    const out = []; for (const e of Temps.entrees(t - 30, t + 4)) {
      if (e.d) { const pas = Temps.pasDe(e), i = Math.floor((t - Temps.debut(e)) / pas); if (i >= 0 && i < e.d.length) { const M = morceaux(e.d[i].x, 170), f = (t - Temps.debut(e)) / pas - i; out.push({ qui: +e.d[i].a, x: M[Math.min(M.length - 1, Math.floor(f * M.length))], k: "parole" }); } }
      else if (e.k === "pensee" && t >= e.t && t - e.t < 2.2) out.push({ qui: e.a[0], x: e.x, k: "pensee" });
    } return out.filter((p, i) => p.k === "parole" || !out.some(q => q !== p && q.k === "parole" && q.qui === p.qui));
  },
};
let laps = null;                                                 // défilement accéléré de la nuit
function monde() {
  if (Temps.actif) { const m = Temps.monde(Temps.t); if (m) return m; }
  const m = { t: minutes(), agents: S.agents, meteo: S.meteo, ville: S.ville, eclipse: 0, direct: true };
  if (laps) { const q = (performance.now() - laps.d) / laps.ms; if (q >= 1) laps = null; else { m.t = laps.de + (laps.a - laps.de) * q; m.dort = true; } }
  return m;
}
