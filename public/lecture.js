// Mode lecture : le même village, vu depuis le site commun. Les données viennent d'autres personnes : tout est vérifié avant d'être montré.
if (new URLSearchParams(location.search).has("v")) {
  const PUB = new URLSearchParams(location.search).get("v"); let commun = null, jours = {}, brut = null;
  const chercher = async chemin => {
    commun ||= await (await fetch("../commun.json", { cache: "no-cache" })).json();
    const r = await fetch(`${commun.adresse.replace(/\/$/, "")}/tablesdb/${commun.base || "village"}/tables/${chemin}`, { headers: { "x-appwrite-project": commun.projet } }); if (!r.ok) throw { code: r.status === 404 ? "absent" : "serveur" }; return r.json();
  };
  async function ouvrirPaquet(t) {
    const l = new Blob([Uint8Array.from(atob(t), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("gzip")).getReader(), b = []; let n = 0;
    for (;;) { const { done, value } = await l.read(); if (done) break; if ((n += value.length) > 3e7) throw { code: "illisible" }; b.push(value); } return JSON.parse(await new Blob(b).text());
  }
  // Aucun texte reçu ne garde de quoi former une balise ou un attribut.
  const SUR = { "<": "‹", ">": "›", '"': "”", "'": "’", "`": "’" };
  const propre = (v, p = 0) => typeof v === "string" ? v.slice(0, 5000).replace(/[<>"'`]/g, c => SUR[c]) : typeof v === "number" ? (Number.isFinite(v) ? v : 0) : typeof v === "boolean" || v == null ? v ?? null : p > 9 ? null : Array.isArray(v) ? v.slice(0, 2000).map(x => propre(x, p + 1)) : Object.fromEntries(Object.entries(v).slice(0, 2000).filter(([k]) => /^[\p{L}\p{N}_ .'-]{1,60}$/u.test(k) && k !== "__proto__").map(([k, x]) => [k.replace(/'/g, "’"), propre(x, p + 1)]));
  const T = v => Array.isArray(v) ? v : [], N = (v, d = 0) => Number.isFinite(+v) ? +v : d, X = v => typeof v === "string" ? v : "", lieu = l => LIEUX[l] ? l : "place", hex = (c, d) => /^#[0-9a-f]{6}$/i.test(c || "") ? c : d;
  const LISTES = Array.from({ length: 12 }, (_, i) => i);
  function skin(s, i) { const d = { haut: "pull", motif: "uni", bas: "pantalon", coupe: "court", barbe: "aucune", chapeau: "aucun", accessoire: "aucun" }, o = {}; for (const k in GARDE_ROBE) o[k] = GARDE_ROBE[k].includes(s?.[k]) ? s[k] : d[k]; for (const k of COULEURS) o[k] = hex(s?.[k], TEINTES[i % 8]); return o; }
  function objet(o) { const v = (t, m, d) => [0, 1, 2].map(i => borne(N(T(t)[i], d), -m, m)); if (!o || typeof o !== "object") return null; return { ...o, id: X(o.id), nom: X(o.nom), x: X(o.x), usure: N(o.usure), prix: N(o.prix), t: N(o.t), effets: {}, pieces: T(o.pieces).slice(0, 40).filter(p => p && FORMES.includes(p.f)).map(p => ({ f: p.f, p: v(p.p, 20, 0), t: v(p.t, 20, 1).map(x => Math.max(.04, Math.abs(x))), r: v(p.r, 360, 0), c: hex(p.c, "#cbb8a4"), l: p.l ? 1 : 0 })) }; }
  function ville(v) { v ||= {}; const t = {}, n = {}; for (const k in LIEUX) { if (v.teintes?.[k]) t[k] = { mur: hex(v.teintes[k].mur), toit: hex(v.teintes[k].toit) }; if (X(v.noms?.[k])) n[k] = v.noms[k].slice(0, 32); } return { n: N(v.n), sol: SOLS[v.sol] ? v.sol : "herbe", teintes: t, noms: n, objets: T(v.objets).slice(0, 30).map(objet).filter(o => o && o.pieces.length && (EMPLACEMENTS[o.ou] || LIEUX[o.ou])) }; }
  const qui = (i, nb) => Number.isInteger(+i) && +i >= 0 && +i < nb;
  function entree(e, nb) { if (!e || typeof e !== "object") return null; const o = { ...e, i: X(e.i), f: X(e.f), n: N(e.n), t: N(e.t), tr: N(e.tr), k: X(e.k), x: X(e.x), a: T(e.a).map(Number).filter(i => qui(i, nb)) }; if (e.d) o.d = T(e.d).filter(q => q && qui(q.a, nb)).slice(0, 40).map(q => ({ a: +q.a, x: X(q.x), p: X(q.p), g: X(q.g) })); if (!o.d?.length) delete o.d; if (e.vu) o.vu = T(e.vu).map(Number).filter(i => qui(i, nb)); return o; }
  function toursSurs(l, nb, pas) {
    const out = {}; for (const [n, t] of Object.entries(l || {})) {
      if (!/^\d{1,6}$/.test(n) || !t) continue; const q = t.k, k = q && T(q.a).length >= 2 ? { t: N(q.t), w: METEOS[q.w] ? q.w : "soleil", vn: N(q.vn), a: q.a.slice(0, nb).map((z, i) => ({ l: lieu(z?.l), p: borne(N(z?.p, 1), -4, 9), c: ACTES[z?.c] ? z.c : "repos", o: X(z?.o), s: skin(z?.s, i) })) } : null;
      out[n] = { j: T(t.j).slice(0, 400).map(e => entree(e, nb)).filter(Boolean), k, m: T(t.m).slice(0, 400).filter(e => e && typeof e === "object").map(e => { const o = { t: N(e.t), tr: N(e.tr) }; if (qui(e.i, nb) && e.i != null) o.i = +e.i; if (e.l && o.i != null) Object.assign(o, { l: lieu(e.l), p: borne(N(e.p, 1), -4, 9), c: ACTES[e.c] ? e.c : "repos", o: X(e.o) }); if (e.s && o.i != null) o.s = skin(e.s, o.i); if (METEOS[e.w]) o.w = e.w; if (Number.isInteger(e.vn)) o.vn = e.vn; if (e.ecl) o.ecl = 1; return o; }) };
    } return out;
  }
  function etat(s) {
    const nb = T(s.agents).length; if (nb < 2 || nb > 8) throw { code: "illisible" }; const txt = (o, ...k) => { for (const q of k) o[q] = X(o[q]); }, listes = (o, ...k) => { for (const q of k) o[q] = T(o[q]).filter(x => x != null); };
    s.v = 1; s.id = X(s.id); s.nom = X(s.nom); s.pas = [15, 30, 60, 120].includes(s.pas) ? s.pas : 30; s.rythme = borne(N(s.rythme, 10), 1, 60); s.tour = borne(Math.round(N(s.tour, 1)), 1, 999999); s.base = 450 + (s.tour - 1) * s.pas; s.frac = borne(N(s.frac), 0, 1); s.meteo = METEOS[s.meteo] ? s.meteo : "soleil"; s.phase = "attend"; s.n = N(s.n); s.appels = N(s.appels); s.maj = N(s.maj);
    s.ville = ville(s.ville); s.pistes = []; s.cles = {}; s.journal = []; s.ferme = {}; s.vote = s.vote && X(s.vote.x) ? { x: s.vote.x, par: X(s.vote.par) } : null; s.fete = s.fete && X(s.fete.nom) ? { ...s.fete, x: X(s.fete.x), par: X(s.fete.par), l: lieu(s.fete.l), t: N(s.fete.t), fin: N(s.fete.fin) } : null;
    listes(s, "lois", "mots", "oeuvres", "rumeurs", "votes", "anciens", "journaux", "sondages", "temoins", "paris", "stats", "chantiers", "sujets", "affaires", "ecrits"); s.nq = 0; for (const q of s.affaires) { txt(q, "id", "x", "fait", "clos"); q.qui = T(q.qui).map(X); q.t = N(q.t); } for (const q of s.ecrits) { txt(q, "id", "nom", "de", "x"); q.lus = T(q.lus).map(X); q.t = N(q.t); } s.lois = s.lois.map(X); const voyage = v => v && typeof v === "object" ? { j: N(v.j), fin: N(v.fin), hote: borne(Math.round(N(v.hote)), 0, 7), fois: N(v.fois, 1), de: X(v.de), but: X(v.but), idee: X(v.idee) } : undefined, look = l => ({ peau: hex(l?.peau, "#d99e72"), chev: hex(l?.chev, "#2b1b17"), coupe: borne(Math.round(N(l?.coupe)), 0, 3) });
    s.anciens = s.anciens.map(q => ({ id: N(q.id), nom: X(q.nom), metier: X(q.metier), depuis: N(q.depuis, 1), t: N(q.t), look: look(q.look), durables: T(q.durables).map(X), voyage: voyage(q.voyage) })); s.carnet = []; s.animation = 1; s.voyages = 0; s.passage = 0; const R = {}; for (const k in REGLES) R[k] = N(s.regles?.[k], 1); s.regles = R;
    s.agents = s.agents.map((a, i) => { a = { ...a, id: i, g: a.g ? 1 : 0, age: N(a.age), argent: N(a.argent), lieu: lieu(a.lieu), acte: ACTES[a.acte] ? a.acte : "repos", chemin: [], skin: skin(a.skin, i), place: borne(N(a.place, 1), -4, 9), x: N(a.x), y: N(a.y), main: a.main ? objet(a.main) : null, plan: [], planJ: 0, rdv: null, archive: [], messages: [], decide: s.tour, depuis: N(a.depuis, 1), voyage: voyage(a.voyage) };
      txt(a, "nom", "metier", "reve", "manie", "emotion", "pensee", "intention", "strategie", "detail", "tenue", "style", "reve_", "abonne", "interet", "objet", "poste"); a.look = { peau: hex(a.look?.peau, "#d99e72"), chev: hex(a.look?.chev, "#2b1b17"), coupe: borne(Math.round(N(a.look?.coupe)), 0, 3) };
      const b = {}, t = {}, r = {}; for (const k in BESOINS) b[k] = borne(N(a.b?.[k], 50)); for (const k in TRAITS) t[k] = borne(N(a.traits?.[k], 50)); LISTES.slice(0, nb).forEach(j => { if (j !== i) r[j] = borne(N(a.rel?.[j]), -100, 100); }); Object.assign(a, { b, traits: t, rel: r, fils: {}, maladie: X(a.maladie?.nom) ? { nom: a.maladie.nom, g: 1, reste: 1 } : null });
      listes(a, "objets", "priorites", "souvenirs", "evolution", "durables", "engagements", "sait", "lectures"); a.objets = a.objets.map(X); a.priorites = a.priorites.map(X); a.durables = a.durables.map(X); return a; });
    const h = s.chroniques || {}; s.chroniques = { h: T(h.h).filter(Boolean).map(c => ({ t: N(c.t), h: X(c.h), x: X(c.x), plans: T(c.plans).slice(0, 9).filter(Boolean).map(p => ({ m: borne(N(p.m), 0, 58), d: borne(N(p.d, 4), 1, 15), cible: qui(p.cible, 8) && typeof p.cible === "number" ? p.cible : LIEUX[p.cible] || EMPLACEMENTS[p.cible] ? p.cible : "village", cadrage: CADRAGES[p.cadrage] ? p.cadrage : "moyen", effet: EFFETS.includes(p.effet) ? p.effet : "aucun", n: X(p.n) })) })), j: T(h.j).filter(Boolean).map(c => ({ j: N(c.j), h: X(c.h), x: X(c.x) })), s: T(h.s).filter(Boolean).map(c => ({ s: N(c.s), h: X(c.h), x: X(c.x) })) };
    for (const m of s.mots) { txt(m, "m", "s", "par"); m.usages = T(m.usages).filter(Boolean); } for (const o of s.oeuvres) { txt(o, "titre", "genre", "auteur", "x"); o.lecteurs = T(o.lecteurs); } for (const r of s.rumeurs) { r.arbre = T(r.arbre).filter(Boolean).slice(0, 40); txt(r, "x"); } for (const q of s.votes) { q.voix = T(q.voix).filter(Boolean); q.infractions = T(q.infractions).filter(Boolean).map(z => ({ a: X(z.a), vu: T(z.vu) })); }
    for (const q of s.journaux) q.articles = T(q.articles).filter(Boolean).map(a => ({ ...a, lecteurs: T(a.lecteurs).filter(Boolean) })); for (const q of s.sondages) q.l = T(q.l).filter(Boolean).map(r => ({ ...r, notes: r.notes || {} })); for (const q of s.temoins) { q.rep = T(q.rep); q.vu = T(q.vu); if (q.moyennes && typeof q.moyennes !== "object") delete q.moyennes; }
    const M = s.mj || {}; s.mj = { humeur: X(M.humeur), estime: borne(N(M.estime, 50)), intrigue: X(M.intrigue), promesse: "", mot: X(M.mot), chat: [], plumes: borne(N(M.plumes, 12), 0, 20), dort: N(M.dort), faveurs: 0, question: "", dernier: 0 }; return s;
  }
  const jourDuTour = n => Math.floor((450 + (n - 1) * brut.pas) / 1440) + 1;
  const jourLu = j => jours[j] ||= chercher(`journees/rows/${PUB.slice(0, 28)}_${j}`).then(r => ouvrirPaquet(r.contenu)).then(q => { q = propre(q); const v = {}; for (const [n, x] of Object.entries(q.villes || {})) if (/^\d{1,6}$/.test(n)) v[n] = ville(x); return { tours: toursSurs(q.tours, 8), villes: v }; }).catch(e => { delete jours[j]; if (e?.code === "absent") return { tours: {}, villes: {} }; throw e; });
  Object.assign(Pont, {
    lecture: true,
    async appel(chemin, methode = "GET") {
      const u = new URL(chemin, "http://x/"), p = k => +u.searchParams.get(k); if (methode !== "GET") return {}; if (u.pathname === "/sante") return { claude: true };
      if (u.pathname === "/etat") {
        if (!/^[\w-]{5,40}$/.test(PUB)) throw { code: "absent" }; const masques = await chercher(`masques/rows?queries[]=${encodeURIComponent(JSON.stringify({ method: "equal", attribute: "village", values: [PUB] }))}`).catch(() => ({ rows: [] })); if (masques.rows?.length) throw { code: "absent" };
        const r = await chercher(`villages/rows/${PUB}`); brut = etat(propre(await ouvrirPaquet(r.etat))); Pont.fiche = { titre: propre(X(r.titre)), auteur: propre(X(r.auteur)) };
        const d = await jourLu(jourDuTour(brut.tour)); brut.journal = Object.values(d.tours).flatMap(t => t.j).sort((a, b) => a.n - b.n).slice(-160); return brut;
      }
      if (u.pathname === "/histoire") { const o = { tours: {}, villes: {} }; for (let j = jourDuTour(p("de")); j <= jourDuTour(p("a")); j++) { const d = await jourLu(j); Object.assign(o.tours, d.tours); Object.assign(o.villes, d.villes); } return o; }
      if (u.pathname === "/tours") { let j = jourDuTour(p("avant")), l = []; for (; j > 0 && !l.length; j--) l = Object.entries((await jourLu(j)).tours).filter(([n]) => +n <= p("avant")).flatMap(([, t]) => t.j).filter(e => e.n < brut.journal[0]?.n || true); return l; }
      return {};
    },
  });
}
