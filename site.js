// Le catalogue des villages publiés. Les fiches viennent d'autres personnes : elles ne sont jamais insérées comme du HTML.
"use strict";
const $ = i => document.getElementById(i), el = (t, x, c) => { const e = document.createElement(t); if (x != null) e.textContent = x; if (c) e.className = c; return e; };
let C = null, villages = [], total = 0;
const T = v => Array.isArray(v) ? v : [], N = v => Number.isFinite(+v) ? +v : 0, X = (v, n = 200) => typeof v === "string" ? v.slice(0, n) : "";
const q = o => "queries[]=" + encodeURIComponent(JSON.stringify(o));
async function lire(chemin) { const r = await fetch(`${C.adresse.replace(/\/$/, "")}/tablesdb/${C.base || "village"}/tables/${chemin}`, { headers: { "x-appwrite-project": C.projet } }); if (!r.ok) throw new Error(r.status); return r.json(); }
function fiche(r) { let d = {}; try { d = JSON.parse(r.resume) || {}; } catch {} return { id: X(r.$id, 40), titre: X(r.titre, 80) || "Village sans nom", auteur: X(r.auteur, 40), nb: N(r.nb), pas: N(r.pas), rythme: N(r.rythme), jour: N(r.jour), modele: X(r.modele, 20), maj: Date.parse(r.maj) || 0, h: T(d.h).slice(0, 12).map(z => [X(T(z)[0], 24), X(T(z)[1], 30)]), c: d.c ? [X(T(d.c)[0], 80), X(T(d.c)[1], 500)] : null, l: N(d.l), m: N(d.m), o: N(d.o), f: T(d.f).slice(0, 16).map(z => X(z, 40)) }; }
function carte(v) {
  const li = el("li"), a = el("a", v.titre); a.href = "public/?v=" + encodeURIComponent(v.id); const h = el("h2"); h.append(a);
  const passe = Math.max(0, (Date.now() - v.maj) / 36e5), quand = passe < 1 ? "il y a moins d'une heure" : passe < 48 ? `il y a ${Math.round(passe)} h` : `le ${new Date(v.maj).toLocaleDateString("fr-FR")}`;
  li.append(h, el("p", `${v.auteur ? `Par ${v.auteur}, j` : "J"}our ${v.jour}, actif ${quand}`, "doux"));
  if (v.c) { li.append(el("h3", v.c[0]), el("p", v.c[1])); }
  li.append(el("p", v.h.map(z => `${z[0]}, ${z[1]}`).join(" · "), "gens"));
  const d = el("dl"); for (const [k, x] of [["Mots inventés", v.m], ["Œuvres", v.o], ["Lois", v.l], ["Une heure dure", `${v.rythme} min`], ["Un choix toutes les", `${v.pas} min du village`], ["Modèle", v.modele]]) { const z = el("div"); z.append(el("dt", k), el("dd", x)); d.append(z); }
  li.append(d, el("p", "Journaux lus : " + (v.f[0] === "tous" ? "tous" : v.f.join(", ") || "aucun"), "doux")); return li;
}
function montrer() {
  const m = $("cherche").value.trim().toLowerCase(), t = $("tri").value, l = villages.filter(v => !m || [v.titre, v.auteur, ...v.h.flat()].join(" ").toLowerCase().includes(m)).sort((a, b) => b[t] - a[t]);
  $("villages").replaceChildren(...l.map(carte)); $("etat").textContent = l.length ? `${l.length} village${l.length > 1 ? "s" : ""}` : villages.length ? "Aucun village ne correspond." : "Aucun village n'est encore publié. Le premier peut être le vôtre."; $("plus").hidden = villages.length >= total || !villages.dernier;
}
async function suite() {
  const r = await lire(`villages/rows?${[q({ method: "orderDesc", attribute: "maj" }), q({ method: "limit", values: [50] }), q({ method: "select", values: ["$id", "titre", "auteur", "nb", "pas", "rythme", "jour", "modele", "maj", "resume"] }), ...(villages.dernier ? [q({ method: "cursorAfter", values: [villages.dernier] })] : [])].join("&")}`);
  const caches = new Set((await lire(`masques/rows?${q({ method: "limit", values: [500] })}`).catch(() => ({ rows: [] }))).rows.map(z => z.village)), d = r.rows.length === 50 ? r.rows.at(-1).$id : null;
  villages.push(...r.rows.filter(z => !caches.has(z.$id)).map(fiche)); villages.dernier = d; total = N(r.total); montrer();
}
$("cherche").oninput = $("tri").onchange = montrer; $("plus").onclick = () => suite().catch(() => $("etat").textContent = "La suite n'a pas pu être chargée. Réessayez.");
(async () => {
  const p = location.hostname.match(/^([\w-]+)\.github\.io$/), depot = location.pathname.split("/")[1]; if (p && depot) $("telecharger").href = `https://github.com/${p[1]}/${depot}/archive/refs/heads/main.zip`;
  try { C = await (await fetch("commun.json", { cache: "no-cache" })).json(); } catch { $("etat").textContent = "Le site n'est pas encore relié à sa base de données."; return; }
  try { await suite(); } catch { $("etat").textContent = "Les villages n'ont pas pu être chargés. Réessayez dans un instant."; }
})();
