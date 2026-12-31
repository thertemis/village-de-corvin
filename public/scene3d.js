// Le village en 3D (three.js). 20 unités de carte = 1 unité de scène. La façade des bâtiments regarde vers +z.
const V3 = (() => {
  const T = THREE, U = 20, X = x => (x - 620) / U, Z = y => (y - 570) / U, calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let rendu, scene, cam, toile, soleil, ciel, ambiance, matFen, matBulbe, eau, etoiles, precip, corbeau, aiguilles, lampes = [], gouttes = [], fumee = [], gens = [], cibleClic = [], mer, statique = [], ville = null, vnVu = -1, disques, effetPts, dedans = null, salles = {}, sceneI, lumI, ambI, vitI;
  const teinteDe = (id, k, d) => ville?.teintes[id]?.[k] || d, sol = () => SOLS[ville?.sol] || SOLS.herbe;

  // ---- Assemblage : tout objet fixe est fondu dans un seul maillage à facettes ----
  const teinte = new Map(), coul = c => { if (!teinte.has(c)) teinte.set(c, new T.Color(c)); return teinte.get(c); };
  const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  class Lot {
    constructor() { this.p = []; this.c = []; this.base = new T.Matrix4(); }
    met(geo, couleur, m = new T.Matrix4()) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone(), a = g.attributes.position, v = new T.Vector3(), mm = this.base.clone().multiply(m), f = typeof couleur === "function";
      for (let i = 0; i < a.count; i += 3) {
        let c; if (f) { const o = new T.Vector3(); for (let k = 0; k < 3; k++) o.add(v.fromBufferAttribute(a, i + k)); c = coul(couleur(o.divideScalar(3), Math.floor(i / 3))); } else c = coul(couleur);
        for (let k = 0; k < 3; k++) { v.fromBufferAttribute(a, i + k).applyMatrix4(mm); this.p.push(v.x, v.y, v.z); this.c.push(c.r, c.g, c.b); }
      }
      return this;
    }
    boite(x, y, z, l, h, p, c, ry = 0) { return this.met(new T.BoxGeometry(l, h, p), c, M(x, y + h / 2, z, 0, ry)); }
    cyl(x, y, z, r1, r2, h, c, n = 8) { return this.met(new T.CylinderGeometry(r1, r2, h, n), c, M(x, y + h / 2, z)); }
    boule(x, y, z, r, c, d = 1, sy = 1) { return this.met(new T.IcosahedronGeometry(r, d), c, M(x, y, z, 0, 0, 0, 1, sy, 1)); }
    toit(x, y, z, l, p, h, haut, c) { return this.met(new T.CylinderGeometry(haut * .7071, .7071, h, 4).rotateY(Math.PI / 4), c, M(x, y + h / 2, z, 0, 0, 0, l, 1, p)); }
    pignon(x, y, z, l, p, h, c) { const s = new T.Shape(); s.moveTo(-l / 2, 0); s.lineTo(l / 2, 0); s.lineTo(0, h); return this.met(new T.ExtrudeGeometry(s, { depth: p, bevelEnabled: false }), c, M(x, y, z)); }
    geo() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
  }
  const matBase = () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .92 });
  let matCommun;
  const maille = (lot, mat = matCommun, ombre = true) => { const m = new T.Mesh(lot.geo(), mat); m.castShadow = ombre; m.receiveShadow = true; return m; };

  // ---- Bâtiments ----
  let L, F;                                         // lot fixe, lot des vitres
  const en = (x, z, ry = 0) => { L.base = M(x, 0, z, 0, ry); F.base = L.base; };
  function fen(x, y, z, l = .8, h = 1, ry = 0) {
    const dx = Math.sin(ry), dz = Math.cos(ry);
    L.boite(x, y - .1, z, l + .24, h + .2, .12, "#fff3dc", ry); F.boite(x + dx * .05, y, z + dz * .05, l, h, .1, "#8fc3dc", ry);
    L.boite(x + dx * .1, y, z + dz * .1, .07, h, .06, "#fff3dc", ry).boite(x + dx * .1, y + h / 2, z + dz * .1, l, .07, .06, "#fff3dc", ry).boite(x + dx * .12, y - .2, z + dz * .12, l + .4, .12, .3, "#e8d3b0", ry);
  }
  function porte(x, c, l = 1.1, h = 1.9) { L.boite(x, 0, .02, l + .3, h + .18, .14, "#fff3dc").boite(x, 0, .08, l, h, .14, c).boule(x + l * .32, h * .5, .2, .07, "#ffd873", 0).boite(x, 0, .5, l + .7, .14, .9, "#cdbca6"); }
  function flancs(l, p, y, h = 1) { for (const s of [-1, 1]) for (const z of p) fen(s * l / 2, y, z, .8, h, s * Math.PI / 2); }
  function auvent(x, y, l, c, n, p = 1.2) { for (let i = 0; i < n; i++) L.met(new T.BoxGeometry(l / n, .1, p), i % 2 ? "#fff8ea" : c, M(x - l / 2 + (i + .5) * l / n, y, p / 2 - .05, .42)); }
  function fleurs(x, z, c, n = 4) { for (let i = 0; i < n; i++) L.cyl(x + i * .34, 0, z + (i % 2) * .22, .03, .03, .4, "#3f8f4a", 4).boule(x + i * .34, .46, z + (i % 2) * .22, .14, c, 0); }
  function arbre(x, z, s = 1, c = "#4f9e4d", sapin) {
    L.base = M(x, 0, z, 0, x * 7, 0, s); L.cyl(0, 0, 0, .16, .28, 1.5, "#7a5236", 6);
    if (sapin) [[1.5, 1.9, .9], [1.15, 1.6, 2], [.75, 1.4, 3]].forEach(([r, h, y]) => L.met(new T.ConeGeometry(r, h, 7), c, M(0, y + h / 2, 0)));
    else { L.boule(0, 2.6, 0, 1.35, c).boule(.7, 2.1, .35, .85, c).boule(-.6, 2.2, -.4, .9, c); }
  }
  function maison(i, mur, toit, bois) {
    mur = teinteDe("maison" + i, "mur", mur); toit = teinteDe("maison" + i, "toit", toit);
    const l = LIEUX["maison" + i]; en(X(l.x), Z(RUES[l.r]) - 1.5);
    L.boite(0, 0, -2.2, 6, 3.3, 4.4, mur).boite(0, 0, -2.2, 6.2, .4, 4.6, "#b9a591").toit(0, 3.2, -2.2, 7.2, 5.6, 2.1, .62, toit).toit(0, 5.3, -2.2, 4.6, 3.6, .7, .3, toit).boite(1.9, 3.6, -3, .8, 2.9, .8, "#a65b45").boite(1.9, 6.4, -3, 1, .22, 1, "#7e4030");
    porte(0, bois); fen(-1.9, 1.1, 0); fen(1.9, 1.1, 0); flancs(6, [-2.2], 1.1); fen(1.5, 1.1, -4.4, .8, 1, Math.PI); fen(-1.5, 1.1, -4.4, .8, 1, Math.PI);
    L.boite(0, 3.5, .15, 1.5, 1.35, 1.2, mur).pignon(0, 4.8, -.9, 1.9, 1.8, .8, toit); fen(0, 3.75, .76, .7, .75);
    fleurs(-2.6, .5, "#f2779a"); fleurs(1.4, .5, "#ffd24d");
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) L.boite(s * 3.8, 0, -k * .8, .12, .8, .3, "#fffaf0"); for (const s of [-1, 1]) L.boite(s * 3.8, .45, -2, .07, .1, 4.4, "#fffaf0");
    fumee.push({ x: X(l.x) + 1.9, y: 6.8, z: Z(RUES[l.r]) - 4.5, id: i });
  }
  function batir() {
    maison(0, "#fbe3c0", "#c4452f", "#2f6f73"); maison(1, "#f6d3cf", "#3e6f8e", "#8c3b2a"); maison(2, "#d9e6ea", "#7a4b8a", "#c4452f"); maison(3, "#ffe9a8", "#5b7d3a", "#4a2a55");
    let tm, tt; const pose = id => en(X(LIEUX[id].x), Z(RUES[LIEUX[id].r]) - 1.5);
    pose("ecole"); tm = teinteDe("ecole", "mur", "#f7c873"); tt = teinteDe("ecole", "toit", "#8a3f33"); L.boite(0, 0, -2.4, 9, 3.5, 4.8, tm).boite(0, 0, -2.4, 9.2, .4, 5, "#c99a55").toit(0, 3.5, -2.4, 10, 6, 1.9, .55, tt).boite(0, 3.4, -.8, 1.8, 3.2, 1.8, tm).toit(0, 6.6, -.8, 2.5, 2.5, 1.5, .02, tt).met(new T.ConeGeometry(.4, .7, 8), "#d79a22", M(0, 5.7, .15)).cyl(3.9, 0, .9, .06, .06, 5, "#e8e1d6", 6).boite(4.5, 4.1, .9, 1.2, .8, .05, "#d8412f");
    porte(0, "#2f6f73", 1.5, 2.2); for (const x of [-3.6, -2.2, 2.2, 3.6]) { fen(x, 1, 0, .95, 1.5); fen(x, 1, -4.8, .95, 1.5, Math.PI); } flancs(9, [-1.4, -3.4], 1, 1.4);
    pose("hopital"); tm = teinteDe("hopital", "mur", "#f4f7f5"); tt = teinteDe("hopital", "toit", "#4f8f9c"); L.boite(0, 0, -2.6, 8.6, 5.6, 5.2, tm).boite(0, 5.6, -2.6, 9.1, .45, 5.7, tt).boite(0, 2.8, -2.6, 8.7, .22, 5.3, "#bcd8d6").boite(0, 6, -.9, 2.2, 2.2, .5, "#fff").boite(0, 6.25, -.6, .5, 1.7, .16, "#d8412f").boite(0, 6.85, -.6, 1.6, .5, .16, "#d8412f").boite(0, 2.5, .8, 3, .2, 1.8, tt).cyl(-1.3, 0, 1.5, .09, .09, 2.5, "#e8f0ee", 6).cyl(1.3, 0, 1.5, .09, .09, 2.5, "#e8f0ee", 6);
    porte(0, "#7fb7c0", 1.8, 2.1); for (const x of [-3.2, -1.6, 1.6, 3.2]) { fen(x, 3.5, 0, .95, 1.2); fen(x, 3.5, -5.2, .95, 1.2, Math.PI); if (Math.abs(x) > 2) fen(x, .95, 0, 1, 1.2); } flancs(8.6, [-1.5, -3.7], 3.5, 1.2); flancs(8.6, [-1.5, -3.7], .95, 1.2);
    en(X(592), Z(RUES[0]) - 1.5); L.boite(0, 0, -1.8, 3.6, 8.2, 3.6, "#d9c7b4").boite(0, 0, -1.8, 4, .6, 4, "#b9a591").boite(0, 8.1, -1.8, 4.3, .4, 4.3, "#b9a591").toit(0, 8.5, -1.8, 4.7, 4.7, 2, .42, "#4a2a55").toit(0, 10.5, -1.8, 1.98, 1.98, 3.2, .01, "#4a2a55").boule(0, 13.8, -1.8, .22, "#ffd873", 0).boite(3, 4.6, -.6, 2.8, .28, .5, "#6b4630").met(new T.BoxGeometry(1.6, .2, .3), "#6b4630", M(2.4, 4.1, -.6, 0, 0, .75)); for (let i = 0; i < 9; i++) L.boite(-1.2 + (i % 2) * 1.7, .8 + i * .6, .01, .8, .26, .06, "#c4ae98");
    porte(0, "#5d3a26", 1.3, 2.2); F.met(new T.CylinderGeometry(1.15, 1.15, .12, 24).rotateX(Math.PI / 2), "#fff6e6", M(0, 6.4, .06)); L.met(new T.TorusGeometry(1.18, .11, 5, 24), "#4a2a55", M(0, 6.4, .1)); flancs(3.6, [-1.8], 6, 1.2); fen(0, 6, -3.6, .8, 1.2, Math.PI);
    pose("echoppe"); tm = teinteDe("echoppe", "mur", "#fff0d2"); tt = teinteDe("echoppe", "toit", "#d98032"); L.boite(0, 0, -2.2, 6.6, 3.4, 4.4, tm).boite(0, 0, -2.2, 6.8, .4, 4.6, "#c99a55").toit(0, 3.4, -2.2, 7.8, 5.6, 2, .6, tt).met(new T.CapsuleGeometry(.42, 2.2, 3, 8), "#d9963f", M(0, 6.1, -1.6, 0, 0, 1.75)); for (const d of [-.7, 0, .7]) L.met(new T.BoxGeometry(.14, .5, .3), "#f7d597", M(d, 6.35 + d * .18, -1.3, 0, 0, .5));
    fen(-1.2, 1, 0, 2.8, 1.3); porte(2, "#8c3b2a"); auvent(-1.2, 2.75, 4, "#d8412f", 8); flancs(6.6, [-2.2], 1.1); L.boite(-1.2, 0, 1.2, 2.6, .8, .7, "#a5703f"); for (let i = 0; i < 5; i++) L.boule(-2.1 + i * .45, .95, 1.2, .24, "#c98338", 0, .7);
    pose("bar"); tm = teinteDe("bar", "mur", "#a8503d"); tt = teinteDe("bar", "toit", "#3a1d3d"); L.boite(0, 0, -2.3, 7.8, 4, 4.6, tm).boite(0, 4, -2.3, 8.3, .7, 5.1, tt).boite(0, 0, -2.3, 8, .5, 4.8, "#6b2f28").boite(4.4, 3.4, .2, 1.3, .14, .14, tt).cyl(4.8, 2.1, .2, .42, .42, 1, "#ffcf55", 10).cyl(4.8, 3.05, .2, .46, .46, .28, "#fff", 10).met(new T.TorusGeometry(.3, .08, 5, 10), "#ffcf55", M(5.3, 2.6, .2));
    fen(-2.3, 1.1, 0, 2.2, 1.6); fen(2.2, 1.1, 0, 2, 1.6); porte(0, "#e09a16", 1.3, 2.3); flancs(7.8, [-1.4, -3.2], 1.3); for (const x of [-3, 2.8]) { L.cyl(x, 0, 1.1, .5, .42, .95, "#8c5a35", 9).cyl(x, .3, 1.1, .52, .52, .1, "#4b4650", 9); }
    pose("magasin"); tm = teinteDe("magasin", "mur", "#5fa39b"); tt = teinteDe("magasin", "toit", "#2f6f73"); L.boite(0, 0, -2.5, 8.8, 4.8, 5, tm).boite(0, 4.8, -2.5, 9.3, .6, 5.5, tt).boite(0, 0, -2.5, 9, .4, 5.2, "#3f7d78").boite(0, 5.3, -.4, 5, 1, .3, "#f7c873"); for (const x of [-2.9, 0, 2.9]) { fen(x, 3.3, 0, 1.2, .95); fen(x, 3.3, -5, 1.2, .95, Math.PI); } fen(-2.6, .8, 0, 2.6, 1.5); fen(2.6, .8, 0, 2.6, 1.5); porte(0, "#f7c873", 1.4, 2.1); auvent(0, 2.85, 9, "#e09a16", 14, 1.3); flancs(8.8, [-1.5, -3.5], 1.2); L.boite(-3.4, 0, 1.4, 1, .8, .8, "#a5703f").boite(-2.4, 0, 1.5, .8, .6, .7, "#c08a54"); for (let i = 0; i < 4; i++) L.boule(-3.7 + i * .22, .9, 1.4 + (i % 2) * .2, .17, i % 2 ? "#d8412f" : "#7fae3a", 0);
    pose("pharmacie"); tm = teinteDe("pharmacie", "mur", "#e6efd9"); tt = teinteDe("pharmacie", "toit", "#3f8f6a"); L.boite(0, 0, -2.2, 6.2, 3.9, 4.4, tm).boite(0, 0, -2.2, 6.4, .4, 4.6, "#9dbb94").met(new T.CylinderGeometry(3.4, 3.4, 5, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).scale(1, .55, 1), tt, M(0, 3.9, -2.2)).boite(0, 5.1, .5, .55, 1.8, .3, "#35b56e").boite(0, 5.72, .5, 1.8, .55, .3, "#35b56e"); fen(-1.9, 1, 0, 1.6, 1.6); fen(2, 1, 0, 1.1, 1.6); porte(.2, tt, 1.2, 2.1); flancs(6.2, [-2.2], 1.1, 1.3);
    pose("biblio"); tm = teinteDe("biblio", "mur", "#efe2cf"); tt = teinteDe("biblio", "toit", "#d9c4a8"); L.boite(0, 0, -2.7, 8.4, 4.4, 4.8, tm).boite(0, 0, -1.9, 9.4, .35, 6.6, "#cbb39a").boite(0, 4.4, -2, 9.4, .5, 6.4, "#cbb39a").pignon(0, 4.9, -5.2, 9.6, 6.4, 2.1, tt).met(new T.BoxGeometry(1.1, .1, .8), "#3e6f8e", M(-.52, 5.75, 1.24, 1.2, .25)).met(new T.BoxGeometry(1.1, .1, .8), "#3e6f8e", M(.52, 5.75, 1.24, 1.2, -.25)); for (const x of [-3.9, -1.5, 1.5, 3.9]) L.cyl(x, .35, .85, .3, .36, 4.05, "#fffaf0", 10); L.base = L.base.clone().multiply(M(0, 0, -.3)); F.base = L.base; porte(0, "#3e6f8e", 1.5, 2.7); fen(-2.7, 1.2, 0, 1, 1.9); fen(2.7, 1.2, 0, 1, 1.9); flancs(8.4, [-1.4, -3.4], 1.4, 1.6);
    pose("place"); L.cyl(0, 0, -2, 3.7, 3.9, .16, "#d9c7b4", 20).cyl(0, .1, -2, 2.6, 2.75, .75, "#b9a591", 16).cyl(0, .1, -2, .32, .42, 2.5, "#cbb8a4", 8).cyl(0, 2.5, -2, 1.1, .35, .35, "#cbb8a4", 12);
    pose("parc"); L.cyl(1.2, 0, -3, 4.9, 5.2, .12, "#d9cfa0", 20); L.boite(-5.2, .55, -.4, 2.6, .14, .8, "#a5703f").boite(-5.2, .9, -.8, 2.6, .5, .12, "#a5703f").boite(-6.2, 0, -.4, .14, .6, .6, "#5b5560").boite(-4.2, 0, -.4, .14, .6, .6, "#5b5560"); fleurs(4.6, .2, "#d8412f", 6); fleurs(-3, .1, "#fff", 5); fleurs(6.4, -2, "#f2779a", 5);
    const p = X(LIEUX.parc.x), pz = Z(RUES[2]); arbre(p - 7.4, pz - 5.5, 1.25); arbre(p - 5, pz - 6.4, 1, "#6fb253");
    // arbres du pourtour, en évitant les rues et les façades
    for (let i = 0; i < 64; i++) { const a = i / 64 * 6.283, r = .8 + ((i * 37) % 13) / 90, x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .72 * 44 * r, z = -2 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .72 * 26 * r; if (Math.abs(z) < 13.4 + 0 && Math.abs(x) < 33.5 && z > -18.6) continue; if (RUES.some(y => Math.abs(Z(y) - z) < 1.9) || Object.values(EMPLACEMENTS).some(e => Math.hypot(X(e.x) - x, Z(e.y) - z) < e.t + 1.6)) continue; arbre(x, z, .75 + (i * 29 % 10) / 18, sol()[1][i * 7 % 11 % 5], i % 3 === 0); }
    for (const [x, y] of [[238, 292], [1000, 262], [690, 505], [996, 500], [980, 725], [256, 740], [724, 742]]) arbre(X(x) + (RUELLES.some(r => Math.abs(r - x) < 25) ? 2 : 0), Z(y), .8, sol()[1][0]);
    // lampadaires
    for (const y of RUES) for (const x of RUELLES) { const a = X(x) + 1.6, z = Z(y) + 1.5; L.base = M(a, 0, z); L.cyl(0, 0, 0, .09, .14, 3, "#3d3346", 6).toit(0, 3.55, 0, .8, .8, .35, .1, "#3d3346"); bulbes.base = L.base; bulbes.boite(0, 3, 0, .45, .55, .45, "#ffe6a8"); if (!lampes.fini && ((RUES.indexOf(y) + RUELLES.indexOf(x)) % 2 === 0 || y === RUES[1])) { const q = new T.PointLight("#ffb958", 0, 15, 1.6); q.position.set(a, 3.4, z); scene.add(q); lampes.push(q); } } lampes.fini = true;
  }
  let bulbes;
  function ile(a, b, n, h, y, c, grain) { const s = new T.Shape(); for (let i = 0; i < 90; i++) { const t = i / 90 * 6.2832, k = 1 + Math.sin(t * 5 + n) * grain + Math.sin(t * 11) * grain * .6, x = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** .6 * a * k, z = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** .6 * b * k; i ? s.lineTo(x, z) : s.moveTo(x, z); } L.base = M(0, y, -2); L.met(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2), c); }
  function rue(x, z, l, p) { L.base = new T.Matrix4(); L.boite(x, .0, z, l + .5, .05, p + .5, "#cfae76").boite(x, .02, z, l, .07, p, "#ecd3a0"); }

  // ---- Habitants ----
  function habit(a) {
    const s = a.skin, peau = a.look.peau, g = new T.Group(), jupe = s.haut === "robe" || s.bas === "jupe";
    const motif = (haut, bas) => (o, i) => { const r = Math.floor((o.y - bas) / (haut - bas) * 6), t = Math.floor((Math.atan2(o.x, o.z) + Math.PI) / 6.2832 * 12); return s.motif === "rayures" ? (r % 2 ? s.couleur2 : s.couleur) : s.motif === "carreaux" ? ((r + t) % 2 ? s.couleur2 : s.couleur) : s.motif === "pois" ? (r % 2 && t % 3 === 0 ? s.couleur2 : s.couleur) : s.couleur; };
    const tronc = (r1, r2, h, y, sup) => corps.met(new T.CylinderGeometry(r1, r2, h, 12, 6), motif(h / 2, -h / 2), M(0, y, 0, 0, 0, 0, 1, 1, .78));
    const corps = new Lot();
    if (s.haut === "robe") tronc(.36, .86, 1.45, 1.17); else { tronc(.38, s.haut === "manteau" ? .66 : .48, s.haut === "manteau" ? 1.25 : .95, s.haut === "manteau" ? 1.27 : 1.42); if (s.bas === "jupe") corps.cyl(0, .5, 0, .44, .8, .62, s.couleurBas, 12); else corps.met(new T.CylinderGeometry(.47, .47, .34, 10), s.haut === "salopette" ? s.couleur2 : s.couleurBas, M(0, .86, 0, 0, 0, 0, 1, 1, .8)); }
    if (s.haut === "salopette") corps.boite(0, 1, .32, .56, .62, .1, s.couleur2).boite(-.22, 1.5, .3, .1, .4, .1, s.couleur2).boite(.22, 1.5, .3, .1, .4, .1, s.couleur2);
    if (s.haut === "veste" || s.haut === "manteau") corps.boite(0, .95, .37, .09, .92, .06, s.couleur2).boule(.12, 1.5, .37, .045, "#ffe6a8", 0).boule(.12, 1.2, .4, .045, "#ffe6a8", 0);
    if (s.haut === "chemise") corps.met(new T.BoxGeometry(.24, .1, .12), s.couleur2, M(-.12, 1.84, .27, .4, 0, -.5)).met(new T.BoxGeometry(.24, .1, .12), s.couleur2, M(.12, 1.84, .27, .4, 0, .5));
    const ac = s.couleurAccessoire;
    if (s.accessoire === "echarpe") corps.met(new T.TorusGeometry(.33, .13, 6, 12).rotateX(1.57), ac, M(0, 1.88, 0)).boite(.2, 1.15, .4, .22, .75, .1, ac);
    if (s.accessoire === "cape") corps.met(new T.CylinderGeometry(.42, .95, 1.4, 10, 1, true, 1.75, 2.8), ac, M(0, 1.15, -.04)).met(new T.CylinderGeometry(.44, .97, 1.4, 10, 1, true, 1.75, 2.8).scale(-1, 1, 1), ac, M(0, 1.15, -.04));
    if (s.accessoire === "sac") corps.boite(.62, .75, .05, .3, .5, .55, ac).met(new T.BoxGeometry(.09, 1.4, .06), ac, M(.12, 1.42, .4, 0, 0, .72));
    if (s.accessoire === "noeud") for (const d of [-1, 1]) corps.met(new T.ConeGeometry(.15, .26, 4), ac, M(d * .13, 1.8, .4, 0, 0, d * 1.57));
    g.add(maille(corps));
    // tête
    const t = new Lot(), ch = s.couleurCheveux; t.met(new T.IcosahedronGeometry(.58, 2), peau, M(0, 0, 0, 0, 0, 0, 1, 1.02, .95)).boule(-.58, -.04, 0, .12, peau, 0).boule(.58, -.04, 0, .12, peau, 0).boule(0, -.07, .57, .085, peau, 0);
    for (const d of [-.2, .2]) t.boule(d, .03, .53, .075, "#241a26", 1, 1.35).boite(d, .19, .53, .2, .045, .05, s.coupe === "chauve" ? "#4a3528" : ch); t.boite(0, -.27, .52, .22, .045, .05, "#8a3a35"); for (const d of [-.33, .33]) t.boule(d, -.14, .42, .1, "#ef9d8c", 0, .7);
    const calotte = (r = .64, th = 1.5) => t.met(new T.SphereGeometry(r, 12, 6, 0, 6.2832, 0, th), ch, M(0, .05, -.05, -.32));
    if (s.coupe !== "chauve") calotte();
    if (s.coupe === "long") t.met(new T.CylinderGeometry(.6, .62, 1.05, 10, 1, false, 1.75, 2.8), ch, M(0, -.42, -.06)).boite(-.52, -.75, .06, .16, .95, .3, ch).boite(.52, -.75, .06, .16, .95, .3, ch);
    if (s.coupe === "carre") t.boite(-.54, -.45, 0, .18, .65, .66, ch).boite(.54, -.45, 0, .18, .65, .66, ch).boite(0, -.45, -.45, 1.1, .7, .3, ch);
    if (s.coupe === "chignon") t.boule(0, .72, -.28, .3, ch);
    if (s.coupe === "crete" && ["aucun", "fleurs"].includes(s.chapeau)) for (let i = 0; i < 5; i++) t.met(new T.ConeGeometry(.14, .5, 5), ch, M(0, .72 - Math.abs(i - 1.6) * .08, .32 - i * .2, .3 - i * .28));
    if (s.coupe === "couettes") for (const d of [-1, 1]) t.boule(d * .7, .12, -.1, .22, ch).boule(d * .82, -.18, -.1, .2, ch).boule(d * .84, -.45, -.1, .14, ch);
    if (s.coupe === "boucles") for (let i = 0; i < 16; i++) { const q = i / 16 * 6.283; t.boule(Math.cos(q) * .52, .26 + Math.sin(i * 2.4) * .2, Math.sin(q) * .5 - .1, .23, ch, 0); }
    if (s.barbe === "barbe") t.met(new T.SphereGeometry(.5, 10, 5, 0, 6.2832, 1.75, 1.4), ch, M(0, -.08, .1)).boite(0, -.2, .55, .34, .08, .07, ch); if (s.barbe === "moustache") for (const d of [-1, 1]) t.met(new T.BoxGeometry(.2, .08, .08), ch, M(d * .1, -.18, .56, 0, 0, -d * .3));
    const cc = s.couleurChapeau;
    if (s.chapeau === "paille") t.cyl(0, .34, -.05, 1, 1.05, .08, cc, 14).cyl(0, .4, -.05, .5, .6, .42, cc, 12).cyl(0, .42, -.05, .605, .615, .12, "#d8412f", 12);
    if (s.chapeau === "bonnet") t.met(new T.SphereGeometry(.68, 12, 6, 0, 6.2832, 0, 1.45), cc, M(0, .12, -.05, -.15)).boule(0, .86, -.12, .2, "#fffaf0", 0).met(new T.TorusGeometry(.62, .1, 5, 14).rotateX(1.42), cc, M(0, .2, -.03));
    if (s.chapeau === "beret") t.met(new T.IcosahedronGeometry(.7, 1), cc, M(.12, .52, -.08, 0, 0, -.22, 1, .34, 1)).cyl(.14, .7, -.08, .04, .04, .14, cc, 5);
    if (s.chapeau === "casquette") t.met(new T.SphereGeometry(.67, 12, 6, 0, 6.2832, 0, 1.4), cc, M(0, .12, -.04)).boite(0, .24, .75, .8, .08, .55, cc);
    if (s.chapeau === "melon") t.cyl(0, .36, -.04, .82, .82, .08, cc, 14).met(new T.SphereGeometry(.56, 12, 6, 0, 6.2832, 0, 1.57), cc, M(0, .4, -.04)).cyl(0, .43, -.04, .57, .58, .12, "#17101f", 12);
    if (s.chapeau === "fleurs") for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283; t.boule(Math.cos(q) * .6, .4, Math.sin(q) * .56 - .04, .15, i % 3 ? cc : "#fff3b0", 0); }
    if (s.accessoire === "lunettes") { for (const d of [-.21, .21]) t.met(new T.TorusGeometry(.16, .035, 5, 12), ac, M(d, .03, .6)); t.boite(0, .02, .62, .1, .04, .04, ac).boite(-.5, .02, .3, .04, .04, .6, ac).boite(.5, .02, .3, .04, .04, .6, ac); }
    const tete = maille(t); tete.position.y = 2.42; g.add(tete);
    const membre = (x, y, f) => { const l = new Lot(); f(l); const m = maille(l); m.position.set(x, y, 0); g.add(m); return m; };
    const nu = jupe || s.bas === "short", jambe = l => l.met(new T.CylinderGeometry(.16, .14, .72, 7), nu ? peau : s.haut === "salopette" ? s.couleur2 : s.couleurBas, M(0, -.36, 0)).boite(0, -.86, .07, .27, .2, .44, "#3b2c35"); if (s.bas === "short" && !jupe) { const j0 = jambe; }
    const j1 = membre(-.21, .86, jambe), j2 = membre(.21, .86, jambe), bras = l => l.met(new T.CylinderGeometry(.14, .12, .56, 7), s.haut === "salopette" ? s.couleur : s.couleur, M(0, -.26, 0)).met(new T.CylinderGeometry(.105, .1, .2, 7), peau, M(0, -.6, 0)).boule(0, -.75, 0, .13, peau, 0);
    const b1 = membre(-.5, 1.78, bras), b2 = membre(.5, 1.78, bras); b1.rotation.z = -.22; b2.rotation.z = .22;
    g.userData = { tete, j1, j2, b1, b2 }; return g;
  }
  const cleSkin = a => JSON.stringify([a.skin, a.look.peau]);
  const liberer = o => o.traverse(m => m.geometry?.dispose());
  function vetir(a, sansPortrait) {
    const v = gens[a.id]; a = { id: a.id, skin: a.skin, look: (Temps.actif ? personne(a.id, Temps.t) : S.agents[a.id] || personne(a.id)).look }; const cle = cleSkin(a); if (!sansPortrait && v.im !== cle) { v.im = cle; portraits(a); } if (v.cle === cle) return false; v.cle = cle;
    if (v.corps) { v.groupe.remove(v.corps); liberer(v.corps); }
    v.corps = habit(a); v.groupe.add(v.corps); return true;
  }
  let studio, camStudio; const images = {};
  function portraits(a) {
    if (!studio) { studio = new T.Scene(); studio.add(new T.HemisphereLight("#fff", "#b9a0c0", 2.2)); const d = new T.DirectionalLight("#fff2dc", 2.6); d.position.set(-3, 5, 6); studio.add(d); camStudio = new T.PerspectiveCamera(26, 1, .1, 30); }
    const t = rendu.getSize(new T.Vector2()), r = rendu.getPixelRatio(), h = habit(a), im = {}; h.rotation.y = .32; studio.add(h); studio.background = new T.Color(TEINTES[a.id]).lerp(new T.Color("#ffffff"), .62); rendu.setPixelRatio(1);
    for (const [n, l, ht, y, z] of [["tete", 160, 160, 2.42, 4.6], ["pied", 300, 380, 1.68, 9.2]]) { rendu.setSize(l, ht, false); camStudio.aspect = l / ht; camStudio.position.set(0, y + .25, z); camStudio.lookAt(0, y, 0); camStudio.updateProjectionMatrix(); rendu.render(studio, camStudio); im[n] = rendu.domElement.toDataURL("image/png"); }
    studio.remove(h); liberer(h); rendu.setPixelRatio(r); rendu.setSize(t.x, t.y, false); images[a.id] = im;
  }
  function vignette(o) {
    if (images[o.id]) return images[o.id]; if (!studio) portraits(S.agents[0]);
    const g = objet3d(o, 1.5), t = rendu.getSize(new T.Vector2()), r = rendu.getPixelRatio(); g.rotation.y = .5; studio.add(g); studio.background = new T.Color("#6b3f76"); rendu.setPixelRatio(1); rendu.setSize(200, 160, false); camStudio.aspect = 1.25; camStudio.position.set(0, 3.2, 8.4); camStudio.lookAt(0, 1.35, 0); camStudio.updateProjectionMatrix(); rendu.render(studio, camStudio); images[o.id] = rendu.domElement.toDataURL("image/png"); studio.remove(g); liberer(g); rendu.setPixelRatio(r); rendu.setSize(t.x, t.y, false); return images[o.id];
  }
  // ---- Objets inventés par Maître Corvin, ramenés à la taille de leur emplacement ----
  const GEO = { boite: () => new T.BoxGeometry(1, 1, 1), cylindre: () => new T.CylinderGeometry(.5, .5, 1, 14), cone: () => new T.ConeGeometry(.5, 1, 14), sphere: () => new T.IcosahedronGeometry(.5, 2), pyramide: () => new T.ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4), tore: () => new T.TorusGeometry(.38, .12, 7, 18) };
  function objet3d(o, rayon) {
    const l = new Lot(), n = new Lot(), g = new T.Group(); for (const p of o.pieces) (p.l ? n : l).met(GEO[p.f](), p.c, M(...p.p, ...p.r.map(v => v * Math.PI / 180), ...p.t));
    const b = new T.Box3(); for (const q of [l, n]) for (let i = 0; i < q.p.length; i += 3) b.expandByPoint(new T.Vector3(q.p[i], q.p[i + 1], q.p[i + 2]));
    const c = b.getCenter(new T.Vector3()), t = b.getSize(new T.Vector3()), k = Math.min(rayon * 2 / Math.max(t.x, t.z, .01), rayon * 2.7 / Math.max(t.y, .01));
    const d = new T.Group(); if (l.p.length) d.add(maille(l)); if (n.p.length) d.add(maille(n, matLueur, false)); d.position.set(-c.x * k, -b.min.y * k, -c.z * k); d.scale.setScalar(k); g.add(d); return g;
  }
  let matLueur;
  function oiseau() {
    const l = new Lot(), n = "#2f2440", d = "#1c1428"; l.met(new T.IcosahedronGeometry(1, 2), n, M(0, 1.2, 0, 0, 0, .3, 1.25, .95, .85)).met(new T.ConeGeometry(.5, 1.7, 5), d, M(-1.6, .75, 0, 0, 0, 2, 1, 1, .5)).boule(-.15, 1.2, .72, .7, d, 1, .7).boule(-.15, 1.2, -.72, .7, d, 1, .7); for (const z of [-.25, .25]) l.cyl(0, 0, z, .06, .06, .5, "#e8a12a", 5).boite(.12, 0, z, .45, .07, .2, "#e8a12a");
    const c = new T.Group(); c.add(maille(l)); const t = new Lot(); t.boule(0, 0, 0, .66, n, 2).met(new T.ConeGeometry(.24, 1, 6), "#e8a12a", M(.95, -.05, 0, 0, 0, -1.65)); for (const z of [-1, 1]) t.boule(.4, .15, z * .42, .19, "#fff", 1).boule(.52, .16, z * .5, .1, "#17101f", 0);
    t.cyl(0, .5, 0, .85, .85, .1, d, 14).cyl(0, .58, 0, .52, .5, .95, d, 12).cyl(0, .62, 0, .53, .53, .22, "#d8412f", 12); for (const z of [-1, 1]) t.met(new T.ConeGeometry(.17, .34, 4), "#d8412f", M(.5, -.62, z * .17, z * 1.57));
    const tete = maille(t); tete.position.set(.85, 2.35, 0); c.add(tete); c.userData.tete = tete; c.scale.setScalar(.95); c.rotation.y = -.75; return c;
  }

  // ---- Caméra : glisser pour tourner, molette ou pincement pour zoomer ----
  const oeil = { a: 0, e: .72, d: 60, x: 0, y: 1.5, z: -3, ca: 0, ce: .72, cd: 60, cx: 0, cy: 1.5, cz: -3 }; let suivi = null, base = 60, plan = null; const touches = new Set();
  function cadrer(ensemble) { suivi = null; plan = null; if (dedans) sortir(); oeil.cy = 1.5; oeil.a %= 6.2832; oeil.ca = 0; oeil.ce = .8; const f = 2 * Math.tan(cam.fov * Math.PI / 360) * cam.aspect; base = borne(61 / f, 42, 84); oeil.cd = ensemble && cam.aspect < 1.1 ? Math.min(92, 70 / f) : cam.aspect < 1.1 ? 50 : base; oeil.cx = 0; oeil.cz = cam.aspect < 1.1 ? -1 : -3.5; }
  function commandes(el) {
    const pts = new Map(); let chemin = 0, ecart = 0;
    el.addEventListener("pointerdown", e => { pts.set(e.pointerId, [e.clientX, e.clientY]); chemin = 0; ecart = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; chemin += Math.abs(dx) + Math.abs(dy);
      if (pts.size === 2) { const [a, b] = [...pts.values()], n = Math.hypot(a[0] - b[0], a[1] - b[1]); if (ecart) zoomer(ecart / n); ecart = n; glisser(dx / 2, dy / 2); }
      else if (e.shiftKey || e.buttons === 2) glisser(dx, dy);
      else { plan = null; oeil.ca -= dx * .006; oeil.ce += dy * .005; limites(); }
    });
    const fin = e => { if (pts.delete(e.pointerId) && e.type === "pointerup" && chemin < 6 && !pts.size) clic(e); ecart = 0; }; el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin);
    el.addEventListener("contextmenu", e => e.preventDefault());
    el.addEventListener("wheel", e => { if (innerWidth < 1040 && !e.ctrlKey) return; e.preventDefault(); const f = Math.exp(borne(e.deltaY, -120, 120) * .0012), p = solSous(e), avant = oeil.cd; zoomer(f); if (p && !dedans && suivi == null && !plan) { const k = 1 - oeil.cd / avant; oeil.cx = borne(oeil.cx + (p.x - oeil.cx) * k, -34, 34); oeil.cz = borne(oeil.cz + (p.z - oeil.cz) * k, -20, 18); } }, { passive: false });
    el.addEventListener("dblclick", e => { const p = solSous(e); if (p && !dedans) { suivi = null; surSuivi(null); plan = null; oeil.cx = borne(p.x, -34, 34); oeil.cz = borne(p.z, -20, 18); oeil.cd = Math.min(oeil.cd, 24); } });
    // z q s d (ou flèches) : se déplacer ; a et e : tourner ; r et f : monter, descendre
    el.addEventListener("keydown", e => { const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === "escape" && dedans) return surSortie(); if (k === "+" || k === "=") return zoomer(.85); if (k === "-") return zoomer(1.18); if ("zqsdwaerf".includes(k) && k.length === 1 || k.startsWith("arrow")) { e.preventDefault(); touches.add(e.code); plan = null; } });
    addEventListener("keyup", e => touches.delete(e.code)); el.addEventListener("blur", () => touches.clear());
  }
  const limites = () => { oeil.ce = borne(oeil.ce, .06, dedans ? 1.2 : 1.5); if (dedans) { oeil.ca = borne(oeil.ca, -.95, .95); } };
  const zoomer = f => { plan = null; oeil.cd = dedans ? borne(oeil.cd * f, 7, 30) : borne(oeil.cd * f, 5, 110); };
  // Les touches sont lues par position physique : z/q/s/d en AZERTY, w/a/s/d en QWERTY.
  function clavier(dt) { if (!touches.size) return; const t = (...c) => c.some(q => touches.has(q)) ? 1 : 0, v = dt * 420; glisser((t("KeyA", "ArrowLeft") - t("KeyD", "ArrowRight")) * v, (t("KeyW", "ArrowUp") - t("KeyS", "ArrowDown")) * v); oeil.ca += (t("KeyQ") - t("KeyE")) * dt * 1.6; oeil.ce += (t("KeyR") - t("KeyF")) * dt; limites(); }
  function solSous(e) { const b = toile.getBoundingClientRect(), r = new T.Raycaster(); r.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); return r.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3()); }
  function glisser(dx, dy) { plan = null; if (suivi != null) { suivi = null; surSuivi(null); } const k = oeil.d * .0011, c = Math.cos(oeil.a), s = Math.sin(oeil.a); const L_ = dedans ? [6, 4, 4] : [36, 20, 18]; oeil.cx = borne(oeil.cx - (dx * c + dy * s) * k, -L_[0], L_[0]); oeil.cz = borne(oeil.cz - (dy * c - dx * s) * k, -L_[1], L_[2]); }
  let surClic = () => {}, surSuivi = () => {}, surSortie = () => {};
  function clic(e) { const b = toile.getBoundingClientRect(), r = new T.Raycaster(); r.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); const h = r.intersectObjects(cibleClic.filter(m => { let o = m; while (o.parent) o = o.parent; return o === (dedans ? sceneI : scene) && m.parent.visible; }), false)[0]; if (h) surClic(h.object.userData.qui); }

  // ---- Temps qu'il fait, heure qu'il est ----
  const CIELS = [[0, "#141338"], [5, "#1d1b47"], [6.5, "#e79a86"], [8, "#9fd6ec"], [12, "#86cdee"], [17.5, "#9ccfe6"], [19.5, "#f0946a"], [21, "#3b2a63"], [22.5, "#161540"], [24, "#141338"]];
  const cA = new T.Color(), cB = new T.Color();
  function cielA(h) { let i = 1; while (CIELS[i][0] < h) i++; const [h0, a] = CIELS[i - 1], [h1, b] = CIELS[i]; return cA.set(a).lerp(cB.set(b), (h - h0) / (h1 - h0)); }
  let nuit_ = 0;
  function ambianceA(h, meteo, ecl) {
    const jour_ = borne(Math.sin((h - 6) / 14.5 * Math.PI) * 1.9, 0, 1) * (h > 6 && h < 20.5 ? 1 : 0), n = 1 - jour_, gris = { pluie: .5, orage: .75, nuages: .3, neige: .35, brouillard: .45 }[meteo] || 0, reste = 1 - ecl * .9;
    ciel.copy(cielA(h)).lerp(cB.set(n > .6 ? "#1b1a30" : "#8d99a8"), gris).lerp(cB.set("#1a0f2e"), ecl * .92); scene.fog.color.copy(ciel); const brume = meteo === "brouillard" || effet === "brume"; scene.fog.near = brume ? 25 : 90; scene.fog.far = brume ? 95 : 300; mer.material.color.set("#3f9dbd").lerp(ciel, .42);
    const t = (borne(h, 6, 20.5) - 6) / 14.5 * Math.PI; soleil.position.set(-Math.cos(t) * 50, 9 + Math.sin(t) * 46, 26); if (jour_ === 0) soleil.position.set(-20, 40, 18);
    soleil.color.set(jour_ === 0 ? "#8fa4ff" : "#ff9a5c").lerp(cB.set("#fff0d6"), jour_ === 0 ? 0 : borne((jour_ - .25) * 1.6, 0, 1)); soleil.intensity = (jour_ === 0 ? .75 : 1 + jour_ * 2.7) * (1 - gris * .75) * reste; ambiance.intensity = (.72 + jour_ * 1.75) * (1 - ecl * .72); ambiance.color.set(jour_ === 0 ? "#6f7bd8" : "#dff1ff").lerp(cB.set("#ffb08a"), jour_ > 0 && jour_ < .7 ? .45 : 0); ambiance.groundColor.set(jour_ === 0 ? "#231c48" : "#a9b67c");
    nuit_ = Math.max(borne((n - .4) * 2, 0, 1), borne(ecl * 1.4 - .2, 0, 1)); matFen.emissiveIntensity = nuit_ * 1.7; matBulbe.emissiveIntensity = nuit_ * 3.4; matLueur.emissiveIntensity = .35 + nuit_ * 1.6; for (const l of lampes) l.intensity = nuit_ * 60; etoiles.material.opacity = nuit_ * (1 - gris);
    // Le soleil puis la lune traversent le ciel derrière le village.
    const nu = ((h + 24 - 19.5) % 24) / 11.5, L1 = q => [-Math.cos(q * Math.PI) * 150, 6 + Math.sin(q * Math.PI) * 74, -210], [sol_, lune, ombre] = disques; sol_.position.set(...L1((h - 5.7) / 15)); sol_.visible = h > 5.4 && h < 21 && gris < .7; lune.position.set(...L1(nu)); lune.visible = nu < 1 && gris < .7; ombre.visible = ecl > .02; ombre.position.copy(sol_.position); ombre.position.z += 3; ombre.position.x += (1 - ecl) * 34;
    precip.visible = ["pluie", "orage", "neige"].includes(meteo); if (precip.visible) { const neige = meteo === "neige"; precip.material.size = neige ? .34 : .2; precip.material.color.set(neige ? "#fff" : "#cfe6ff"); precip.userData.v = neige ? 4 : 34; }
  }

  // ---- Monde fixe : reconstruit quand Corvin transforme la ville ----
  function construireMonde(v) {
    ville = v; vnVu = v.n; for (const m of statique) { scene.remove(m); liberer(m); } statique = []; fumee.length = 0;
    L = new Lot(); F = new Lot(); bulbes = new Lot(); ile(47, 29.5, 1, 2.4, -.55, "#efd9a2", .012); ile(44.5, 27, 1, 1.2, 0, sol()[0], .014); ile(40, 27, 2, 3, -2.4, "#b98e5e", .02);
    for (const y of RUES) rue(0, Z(y), 74, 2.1); for (const x of RUELLES) rue(X(x), (Z(RUES[0]) + Z(RUES[2])) / 2, 2.1, Z(RUES[2]) - Z(RUES[0]) + 2.1); for (const y of RUES) rue(0, Z(y), 73.6, 1.7);
    batir(); L.base = new T.Matrix4(); statique.push(maille(L), maille(F, matFen, false), maille(bulbes, matBulbe, false));
    for (const o of v.objets) { const e = EMPLACEMENTS[o.ou]; if (!e) continue; const g = objet3d(o, e.t); g.position.set(X(e.x), .02, Z(e.y)); g.userData.neuf = temps; statique.push(g); }
    for (const m of statique) scene.add(m);
    fumeurs?.forEach((m, i) => fumee[i] && (fumee[i].m = m)); for (const k in salles) { const q = salles[k]; if (q.vn !== v.n) { liberer(q.g); sceneI.remove(q.g); delete salles[k]; } } if (dedans) salle(dedans).g.visible = true;
  }
  let fumeurs = null;
  // ---- Intérieurs ----
  function salle(id) {
    if (salles[id]) return salles[id]; const l = new Lot(), f = new Lot(), g = new T.Group(), p = meubler(id, l, f, M, T); g.add(maille(l), maille(f, vitI, false));
    for (const o of ville.objets) if (o.ou === id) { const m = objet3d(o, .95); m.position.set(6, .06, 4.1); g.add(m); }
    g.visible = false; sceneI.add(g); return salles[id] = { g, p, vn: ville.n };
  }
  const aInterieur = id => LIEUX[id] && !DEHORS.includes(id);
  function entrer(id) { if (!aInterieur(id) || dedans === id) return; for (const k in salles) salles[k].g.visible = false; const venu = dedans; dedans = id; salle(id).g.visible = true; if (!venu) avantEntree = { ...oeil }; oeil.a = oeil.ca = 0; oeil.ce = .42; oeil.e = .75; oeil.cd = cam.aspect < 1.1 ? 27 : 18.5; oeil.d = oeil.cd * 1.25; oeil.x = oeil.cx = 0; oeil.y = oeil.cy = 1.6; oeil.z = oeil.cz = -.4; surVue(); }
  function sortir() { if (!dedans) return; for (const k in salles) salles[k].g.visible = false; const l = LIEUX[dedans]; dedans = null; if (avantEntree) Object.assign(oeil, avantEntree); oeil.cx = X(l.x); oeil.cz = Z(RUES[l.r]) - 2; oeil.x = oeil.cx; oeil.z = oeil.cz; oeil.cy = 1.5; oeil.cd = borne(oeil.cd, 22, 60); limites(); surVue(); }
  let avantEntree = null, surVue = () => {};
  function placeDans(a, m) { const p = salle(a.lieu).p, tous = m.agents.filter(b => b.lieu === a.lieu && !route(b, m)), pris = new Set(); let moi = 0; for (const b of tous) { const logis = a.lieu === chez(personne(b.id, m.t) || b); let q = /^maison/.test(a.lieu) && !logis ? undefined : p.actes[b.acte]; if (b.acte === "dormir" && pris.has(q)) q = p.divan; if (q == null || pris.has(q)) q = p.autres.find(i => !pris.has(i)) ?? p.s.findIndex((_, i) => !pris.has(i)); pris.add(q); if (b.id === a.id) moi = q; } return p.s[Math.max(0, moi)]; }
  const route = (a, m) => m.direct ? !arrive(a) : a.va;

  // ---- Effets de mise en scène ----
  let effet = "aucun";
  function poserEffet(e) { if (effet === e) return; effet = e; effetPts.visible = ["feu_artifice", "petales", "etincelles", "fete"].includes(e); const p = effetPts.geometry.attributes, c = new T.Color(), pal = { petales: ["#f7b6cf", "#fff0f5", "#f2779a"], etincelles: ["#ffe08a", "#fff6d0"], fete: ["#e4572e", "#17bebb", "#ffc914", "#f7a1c4", "#76b041"], feu_artifice: ["#ff6b4a", "#ffd34d", "#6fd3ff", "#ff8ad1", "#9cff8a"] }[e]; if (!pal) return; for (let i = 0; i < p.position.count; i++) { c.set(pal[e === "feu_artifice" ? Math.floor(i / 90) % 5 : i % pal.length]); p.color.setXYZ(i, c.r, c.g, c.b); } p.color.needsUpdate = true; effetPts.material.size = e === "petales" || e === "fete" ? .42 : .3; }
  function bougerEffet() {
    if (!effetPts.visible) return; const p = effetPts.geometry.attributes.position, n = p.count, ox = dedans ? 0 : oeil.x, oz = dedans ? 0 : oeil.z;
    for (let i = 0; i < n; i++) { const u = (i * .6180339) % 1, v = (i * .7548776) % 1, w = (i * .5698402) % 1;
      if (effet === "feu_artifice") { const f = Math.floor(i / 90), q = (temps * .42 + f * .23) % 1, a = u * 6.283, b = Math.acos(2 * v - 1), r = Math.sqrt(q) * 7.5, cx = Math.sin(f * 2.3 + Math.floor(temps * .42 + f * .23)) * 20; p.setXYZ(i, cx + Math.sin(b) * Math.cos(a) * r, 17 + (f % 3) * 3 + Math.cos(b) * r - q * q * 5, -14 + Math.sin(b) * Math.sin(a) * r); }
      else { const vit = effet === "etincelles" ? -.05 : .07 + w * .06, q = ((v - temps * vit) % 1 + 1) % 1; p.setXYZ(i, ox + (u - .5) * 34 + Math.sin(temps + i) * .8, q * 15, oz + (w - .5) * 28); } }
    p.needsUpdate = true;
  }

  let av = 0, temps = 0;
  const gete = new T.Vector3();
  function viser(m) {                                             // plan de Corvin ou habitant suivi
    let lieu = null, x = null, z = null, y = 1.5; let c = plan ? plan.cible : suivi; if (typeof c === "number" && !m.agents[c]) { if (plan) c = "village"; else c = suivi = null; }
    if (typeof c === "number") { const a = m.agents[c]; lieu = !route(a, m) && aInterieur(a.lieu) ? a.lieu : null; }
    else if (plan && plan.dedans && aInterieur(c)) lieu = c;
    if (plan?.cadrage === "large" && !plan.dedans) lieu = null;
    if (lieu !== dedans && (plan || suivi != null)) { if (lieu) { entrer(lieu); if (plan) plan.d = 0; } else if (dedans) { sortir(); if (plan) plan.d = 0; } }
    if (typeof c === "number") { const g = gens[c].groupe.position; x = g.x; z = g.z; y = 1.7; } else if (plan && !dedans) { const l = LIEUX[c], e = EMPLACEMENTS[c]; x = l ? X(l.x) : e ? X(e.x) : 0; z = l ? Z(RUES[l.r]) - 2.5 : e ? Z(e.y) : -3; y = l || e ? 2.6 : 1.5; }
    if (!plan) { if (x != null) { oeil.cx = dedans ? x * .35 : x; oeil.cz = dedans ? -.4 : z - .5; oeil.cy = 1.7; } return; }
    const [e, d, h, tour = 0] = CADRAGES[plan.cadrage] || CADRAGES.moyen, coupe = !plan.d; plan.d ||= temps; const q = temps - plan.d, bat = typeof c !== "number" && LIEUX[c];
    if (dedans) { oeil.ce = plan.cadrage === "plongee" ? 1.05 : plan.cadrage === "gros_plan" ? .14 : .36; oeil.cd = { gros_plan: 7, moyen: 11, contre_plongee: 8 }[plan.cadrage] || 17; oeil.cx = (x ?? 0) * (oeil.cd < 12 ? .92 : .3); oeil.cz = oeil.cd < 12 && z != null ? z : -.4; oeil.cy = oeil.cd < 9 ? 2.2 : 1.8; oeil.ca = Math.sin(q * .16 + plan.i) * .3; }
    else { oeil.ce = plan.cible === "village" ? .62 : e; oeil.cd = plan.cible === "village" ? 56 : bat ? Math.max(d, 17) : d; oeil.cx = (x ?? 0) + (plan.cadrage === "travelling" ? (q - 3) * .7 : 0); oeil.cz = z ?? -3; oeil.cy = bat ? y : h; if (coupe) plan.a0 = plan.cible === "village" ? -.25 : ((plan.i * 37) % 10 / 10 - .5) * (d < 8 ? .3 : .6); oeil.ca = plan.a0 + q * (plan.cible === "village" ? .05 : tour || .018); }
    if (coupe) for (const k of ["a", "e", "d", "x", "y", "z"]) oeil[k] = oeil["c" + k] * (k === "d" ? 1.07 : 1);
  }
  let ecl = null;                                                 // éclipse en direct : { d: début, ms }
  function animer(t) {
    requestAnimationFrame(animer); if (document.hidden || !S) return; const dt = Math.min(.1, (t - av) / 1000); if (dt < .012) return; const reel = Math.min(1, (t - av) / 1000); av = t; temps += dt;
    V3.avant(reel); const m = monde(); let e = m.eclipse || 0;
    if (ecl && m.direct) { const q = (performance.now() - ecl.d) / ecl.ms; if (q >= 1) ecl = null; else e = Math.max(e, borne(Math.sin(q * Math.PI) * 1.7, 0, 1)); }
    if (effet === "eclipse") e = Math.max(e, .85);
    if (m.ville.n !== vnVu && !(ecl && m.direct && (performance.now() - ecl.d) / ecl.ms < .5)) construireMonde(m.ville);
    const h = m.t / 60 % 24; ambianceA(h, m.meteo, e); clavier(dt); viser(m);
    const k = calme ? 1 : 1 - Math.exp(-dt * 7); for (const q of ["a", "e", "d", "x", "y", "z"]) oeil[q] += (oeil["c" + q] - oeil[q]) * k;
    cam.position.set(oeil.x + Math.sin(oeil.a) * Math.cos(oeil.e) * oeil.d, Math.max(.4, oeil.y + Math.sin(oeil.e) * oeil.d), oeil.z + Math.cos(oeil.a) * Math.cos(oeil.e) * oeil.d); cam.lookAt(oeil.x, oeil.y, oeil.z);
    const parle = V3.parlent(); gens.forEach((v, i) => { if (!m.agents[i]) { v.groupe.visible = false; v.porte = 0; } });
    for (const a of m.agents) {
      const v = gens[a.id]; vetir(a, true); if (v.main !== (S.agents[a.id]?.main?.id || null)) tenir(v, S.agents[a.id]?.main);
      const g = v.groupe, u = v.corps.userData, va = route(a, m) && (!m.direct || V3.actif()), rentre = !route(a, m) && aInterieur(a.lieu), ici = rentre && dedans === a.lieu, sc = ici ? sceneI : scene; if (g.parent !== sc) sc.add(g);
      let ax = X(a.x), az = Z(a.y), but = 0, pose = "debout", s1 = 1.2;
      v.porte = borne((v.porte || 0) + (rentre ? dt : -dt) * (calme ? 99 : 1.6), 0, 1);
      if (ici) { const p = placeDans(a, m); ax = p.x; az = p.z; but = p.ry; pose = p.pose; g.visible = true; if (pose === "debout") { const o = m.agents.filter(b => b !== a && b.lieu === a.lieu && !route(b, m) && parle.includes(b.id))[0]; if (o) { const q = placeDans(o, m); but = Math.atan2(q.x - ax, q.z - az); } } }
      else { g.visible = v.porte < 1; const l = LIEUX[a.lieu]; if (v.porte > 0) { ax += (X(l.x) - ax) * v.porte; az += (Z(RUES[l.r]) - 1.6 - az) * v.porte; but = Math.PI; }
        const dx = ax - g.position.x, dz = az - g.position.z; if (va && Math.hypot(dx, dz) > .001) but = Math.atan2(dx, dz); else if (!rentre) { const o = m.agents.filter(b => b !== a && b.lieu === a.lieu && !route(b, m)); but = o.length ? Math.atan2(o.reduce((s, b) => s + b.x, 0) / o.length - a.x, 45) : 0; } }
      g.position.set(ax, 0, az); let q = but - v.corps.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); v.corps.rotation.y += pose === "debout" ? q * k : q;
      const w = va || (v.porte > 0 && v.porte < 1) ? Math.sin(temps * 11) * .65 : 0, dit = parle.includes(a.id) && !calme, assis = pose === "assis", couche = pose === "couche"; u.j1.rotation.x = assis ? -1.45 : w; u.j2.rotation.x = assis ? -1.45 : -w; u.b1.rotation.x = assis ? -.5 : -w * .8; u.b2.rotation.x = dit ? -1.25 + Math.sin(temps * 7) * .35 : assis ? -.5 : w * .8;
      const s = calme ? 0 : Math.sin(temps * 2.1 + a.id * 1.7); v.corps.rotation.x = couche ? -Math.PI / 2 : 0; v.corps.position.set(0, couche ? 1.02 : assis ? 0 : w ? Math.abs(w) * .13 : 0, couche ? 1.35 : 0); u.tete.rotation.set((dit ? Math.sin(temps * 6) * .07 : 0) + (e > .3 && !ici ? -.45 : 0), couche ? 0 : s * .13, s * .03);
    }
    if (dedans) { ambI.intensity = 1.15 + (1 - nuit_) * 1.25; lumI.intensity = 1.5 + (1 - nuit_) * 1.6; lumI.color.set("#ffc98a").lerp(cB.set("#fff4e0"), 1 - nuit_); vitI.color.set("#ffffff"); vitI.emissive.copy(ciel).lerp(cB.set("#ffd48a"), nuit_ * .25); }
    if (!calme) {
      corbeau.userData.tete.rotation.y = Math.sin(temps * .7) * .45; corbeau.userData.tete.rotation.z = parle.includes("mj") ? Math.sin(temps * 9) * .12 : 0; corbeau.position.y = 4.9 + Math.sin(temps * 1.6) * .03;
      gouttes.forEach((m, i) => { const q = (temps * .9 + i / gouttes.length) % 1, r = i * 2.4; m.position.set(X(LIEUX.place.x) + Math.cos(r) * q * 1.9, 2.8 + q * 1.5 - q * q * 3.6, Z(RUES[1]) - 3.5 + Math.sin(r) * q * 1.9); });
      eau.position.y = Math.sin(temps * .8) * .015; bougerEffet();
      if (precip.visible) { const p = precip.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - precip.userData.v * dt; if (y < 0) y += 34; p.setY(i, y); } p.needsUpdate = true; }
    }
    for (const f of fumee) { const chez = m.agents.some(a => a.lieu === "maison" + f.id && !route(a, m)); f.m?.forEach((o, i) => { const q = (temps * .22 + i / f.m.length) % 1; o.visible = chez && !calme; o.position.set(f.x + q * 1.4, f.y + q * 3.2, f.z); o.scale.setScalar(.25 + q * .6); }); }
    aiguilles[0].rotation.z = -(m.t % 60) / 60 * 6.2832; aiguilles[1].rotation.z = -(m.t / 60 % 12) / 12 * 6.2832;
    const sc = dedans ? sceneI : scene; if (effetPts.visible && effetPts.parent !== sc) sc.add(effetPts); rendu.render(sc, cam); V3.apres(m);
  }
  function tenir(v, o) { v.main = o?.id || null; if (v.tenu) { v.groupe.remove(v.tenu); liberer(v.tenu); v.tenu = null; } if (!o) return; v.tenu = objet3d(o, .42); v.tenu.position.set(.85, .95, .45); v.groupe.add(v.tenu); }

  function creer(conteneur) {
    rendu = new T.WebGLRenderer({ antialias: true }); rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFSoftShadowMap; rendu.setPixelRatio(Math.min(devicePixelRatio, 1.75)); toile = rendu.domElement; toile.id = "toile"; toile.tabIndex = 0; toile.setAttribute("role", "img"); toile.setAttribute("aria-label", "Village en 3D. Flèches pour tourner, plus et moins pour zoomer."); conteneur.prepend(toile);
    scene = new T.Scene(); ciel = scene.background = new T.Color(); scene.fog = new T.Fog("#fff", 90, 260); cam = new T.PerspectiveCamera(33, 1, 1, 500);
    matCommun = matBase(); matCommun.side = T.DoubleSide; matFen = matBase(); matFen.emissive.set("#ffb84d"); matFen.roughness = .3; matBulbe = matBase(); matBulbe.emissive.set("#ffc766");
    soleil = new T.DirectionalLight(); soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); Object.assign(soleil.shadow.camera, { left: -46, right: 46, top: 34, bottom: -34, near: 1, far: 130 }); soleil.shadow.bias = -.0006; soleil.shadow.normalBias = .05; scene.add(soleil); ambiance = new T.HemisphereLight(); scene.add(ambiance);
    matLueur = matBase(); matLueur.emissive.set("#ffd48a"); vitI = matBase(); vitI.emissiveIntensity = .9;
    sceneI = new T.Scene(); sceneI.background = new T.Color("#2a1833"); ambI = new T.HemisphereLight("#fff4e6", "#8a6a70", 1.5); lumI = new T.DirectionalLight("#fff", 2); lumI.position.set(-5, 13, 12); lumI.castShadow = true; lumI.shadow.mapSize.set(1536, 1536); Object.assign(lumI.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 36 }); lumI.shadow.bias = -.0008; lumI.shadow.normalBias = .04; sceneI.add(ambI, lumI);
    const disque = (r, c) => { const m = new T.Mesh(new T.CircleGeometry(r, 32), new T.MeshBasicMaterial({ color: c, fog: false })); scene.add(m); return m; }; disques = [disque(15, "#ffe9a8"), disque(11, "#eef0ff"), disque(15.4, "#120a20")];
    mer = new T.Mesh(new T.CircleGeometry(420, 48), new T.MeshStandardMaterial({ color: "#3f9dbd", roughness: .55 })); mer.rotation.x = -Math.PI / 2; mer.position.y = -1.5; mer.receiveShadow = true; scene.add(mer);
    eau = new T.Group(); const mEau = new T.MeshStandardMaterial({ color: "#55b9d6", roughness: .15, metalness: .1 }); for (const [x, y, z, r] of [[X(LIEUX.parc.x) + 1.2, .16, Z(RUES[2]) - 4.5, 4.5], [X(LIEUX.place.x), .72, Z(RUES[1]) - 3.5, 2.45]]) { const m = new T.Mesh(new T.CircleGeometry(r, 28), mEau); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; eau.add(m); }
    const cy = new Lot(); cy.boule(0, .3, 0, .6, "#fffdf5", 1, .62).cyl(.5, .3, 0, .1, .13, .95, "#fffdf5", 6).boule(.55, 1.3, 0, .2, "#fffdf5").met(new T.ConeGeometry(.08, .3, 5), "#e8872a", M(.82, 1.28, 0, 0, 0, -1.57)); const cygne = maille(cy); cygne.position.set(X(LIEUX.parc.x) + 2.4, .15, Z(RUES[2]) - 4); cygne.rotation.y = .5; eau.add(cygne); scene.add(eau);
    const mG = new T.MeshStandardMaterial({ color: "#dff5fb" }), gG = new T.IcosahedronGeometry(.12, 0); if (!calme) for (let i = 0; i < 26; i++) { const m = new T.Mesh(gG, mG); gouttes.push(m); scene.add(m); }
    const mF = new T.MeshStandardMaterial({ color: "#fff", transparent: true, opacity: .55 }), gF = new T.IcosahedronGeometry(.6, 1); fumeurs = [0, 1, 2, 3].map(() => [0, 1, 2, 3].map(() => { const m = new T.Mesh(gF, mF); scene.add(m); return m; }));
    const pts = (n, f, mat) => { const p = []; for (let i = 0; i < n; i++) p.push(...f(i)); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); const m = new T.Points(g, mat); m.frustumCulled = false; scene.add(m); return m; };
    etoiles = pts(500, () => { const a = Math.random() * 6.283, e = Math.random() * 1.3 + .02; return [Math.cos(a) * Math.cos(e) * 240, Math.sin(e) * 240, Math.sin(a) * Math.cos(e) * 240]; }, new T.PointsMaterial({ color: "#fff", size: 1.7, sizeAttenuation: false, transparent: true, fog: false }));
    precip = pts(1800, () => [(Math.random() - .5) * 90, Math.random() * 34, (Math.random() - .5) * 60], new T.PointsMaterial({ transparent: true, opacity: .8 }));
    effetPts = pts(450, () => [0, 0, 0], new T.PointsMaterial({ vertexColors: true, transparent: true, opacity: .95, size: .3 })); effetPts.geometry.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(1350), 3)); effetPts.visible = false;
    const cx = X(592), cz = Z(RUES[0]) - 1.5; aiguilles = [[.95, .09], [.62, .13]].map(([l, e]) => { const l_ = new Lot(); l_.boite(0, 0, 0, e, l, .05, "#4a2a55"); const m = maille(l_, matCommun, false); m.position.set(cx, 6.4, cz + .2); scene.add(m); return m; });
    const cible = (g, qui, r, h, y) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 6), new T.MeshBasicMaterial({ visible: false })); m.position.y = y; m.userData.qui = qui; g.add(m); cibleClic.push(m); };
    corbeau = oiseau(); corbeau.position.set(cx + 3.6, 4.9, cz - .6); cible(corbeau, "mj", 1.8, 4.6, 2); scene.add(corbeau);
    gens = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const groupe = new T.Group(); cible(groupe, i, .9, 3.4, 1.7); groupe.scale.setScalar(1.2); scene.add(groupe); return { groupe, cle: "" }; });
    for (const id in LIEUX) { const l = LIEUX[id], m = new T.Mesh(new T.BoxGeometry(id === "parc" ? 12 : 7, 5, 4), new T.MeshBasicMaterial({ visible: false })), g = new T.Group(); g.position.set(X(l.x), 2.5, Z(RUES[l.r]) - 3.8); if (id === "pre") g.position.z += 9; m.userData.qui = id; g.add(m); scene.add(g); cibleClic.push(m); }
    commandes(toile); let premier = true;
    new ResizeObserver(() => { const l = conteneur.clientWidth, h = conteneur.clientHeight; if (!l || !h) return; rendu.setSize(l, h, false); cam.aspect = l / h; cam.updateProjectionMatrix(); if (premier) { cadrer(); oeil.d = oeil.cd; oeil.x = oeil.cx; oeil.z = oeil.cz; premier = false; } }).observe(conteneur);
    requestAnimationFrame(animer);
  }
  const pt = new T.Vector3();
  const versEcran = (x, y, z) => { pt.set(x, y, z).project(cam); return { x: (pt.x + 1) / 2 * toile.clientWidth, y: (1 - pt.y) / 2 * toile.clientHeight, vu: pt.z < 1, p: pt.z }; };
  // Position à l'écran d'un point de la carte, en pixels.
  const ecran = (x, y, h) => ({ ...versEcran(X(x), h, Z(y)), ...(dedans ? { vu: false } : {}) });
  // Au-dessus de la tête d'un habitant, ou du toit de la maison où il se trouve ; null s'il est ailleurs que dans la pièce regardée.
  function tete(a, m) { const g = gens[a.id].groupe.position, rentre = !route(a, m) && aInterieur(a.lieu); if (dedans) return rentre && a.lieu === dedans ? versEcran(g.x, placeDans(a, m).pose === "couche" ? 2.2 : 4.1, g.z) : null; if (rentre && gens[a.id].porte >= 1) { const l = LIEUX[a.lieu]; return { ...versEcran(X(l.x), 3.2, Z(RUES[l.r]) - 1), rentre: true }; } return versEcran(g.x, 4.1, g.z); }
  return { creer, vetir, images, vignette, ecran, tete, zoomer, cadrer, entrer, sortir, aInterieur, poserEffet, get dedans() { return dedans; }, get plan() { return plan; }, dessus: () => { plan = null; suivi = null; if (dedans) sortir(); oeil.ca = 0; oeil.ce = 1.5; oeil.cd = 64; oeil.cx = 0; oeil.cz = -2; }, tourner: d => { plan = null; oeil.ca += d; limites(); },
    aller: (id) => { plan = null; suivi = null; surSuivi(null); if (dedans) sortir(); const l = LIEUX[id], e = EMPLACEMENTS[id]; oeil.cx = X((l || e).x); oeil.cz = l ? Z(RUES[l.r]) - 2 : Z(e.y); oeil.cd = 20; oeil.ce = .5; oeil.ca = 0; },
    filmer: p => { plan = p ? { ...p, d: 0 } : null; suivi = null; }, eclipser: () => { ecl = { d: performance.now(), ms: 14000 }; },
    suivre: i => { plan = null; suivi = i; if (i != null) { oeil.cd = Math.min(oeil.cd, 22); oeil.ce = .6; } }, set surClic(f) { surClic = f; }, set surSuivi(f) { surSuivi = f; }, set surSortie(f) { surSortie = f; }, set surVue(f) { surVue = f; }, parlent: () => [], actif: () => false, avant: () => {}, apres: () => {} };
})();
