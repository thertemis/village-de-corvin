// Le village de Corvin : petit serveur local. Il sert la page et fait penser les personnages avec Claude Code.
// Aucune dépendance. Par défaut, chaque pensée est un appel "claude -p" sur votre connexion Claude Code, sans clé API.
// Une clé API personnelle ne sert que si vous la choisissez dans les réglages de la page.
"use strict";
const http = require("http"), zlib = require("zlib"), crypto = require("crypto"), fs = require("fs"), path = require("path"), os = require("os");
const { spawn, spawnSync } = require("child_process");
let PORT = +process.env.PORT || 47860;
const WIN = process.platform === "win32";
const PUBLIC = path.join(__dirname, "public"), DONNEES = process.env.VILLAGE_DONNEES || path.join(__dirname, "donnees");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const MODELES = ["sonnet", "haiku", "opus"];
fs.mkdirSync(DONNEES, { recursive: true });

// Claude Code travaille dans un dossier vide, sans outil : il ne peut que répondre.
const VIDE = fs.mkdtempSync(path.join(os.tmpdir(), "village-corvin-"));
// On retire toute clé API de l'environnement : seul l'abonnement connecté à Claude Code sert.
const ENV = { ...process.env };
for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX", "CLAUDE_CODE_USE_FOUNDRY", "STRATA_API", "MODELE_LOCAL_API"]) delete ENV[k];

function trouverClaude() {
  if (process.env.VILLAGE_CLAUDE) return process.env.VILLAGE_CLAUDE;
  const r = spawnSync(WIN ? "where" : "which", ["claude"], { encoding: "utf8" });
  const l = (r.stdout || "").split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const vu = WIN ? l.find(f => /\.exe$/i.test(f)) || l.find(f => /\.cmd$/i.test(f)) : l[0];
  if (vu) return vu;
  const natif = path.join(os.homedir(), ".local", "bin", WIN ? "claude.exe" : "claude");
  return fs.existsSync(natif) ? natif : null;
}
const CLAUDE = trouverClaude();
// Un .cmd se lance par l'interpréteur de Windows. Tous les arguments sont fixes : rien ne vient des personnages.
const SHELL = WIN && /\.cmd$/i.test(CLAUDE || "");
const cite = a => SHELL ? `"${a}"` : a;
const lancer = (args, o) => spawn(cite(CLAUDE), args.map(cite), { ...o, shell: SHELL, windowsHide: true });
let options = null;
if (CLAUDE) options = spawnSync(cite(CLAUDE), ["--help"], { encoding: "utf8", shell: SHELL, env: ENV, cwd: VIDE, windowsHide: true, timeout: 30000 }).stdout || "";

function arguments_(modele, effort) {
  const a = ["-p", "--output-format", "stream-json", "--verbose", "--model", modele, "--tools", "", "--system-prompt", "Tu incarnes des personnages de fiction dans une simulation de village. Tu suis le message et tu reponds seulement par l'objet JSON demande. Ce JSON est strictement valide : dans les textes, cite avec des guillemets francais, jamais avec des guillemets droits."];
  for (const f of ["--safe-mode", "--strict-mcp-config", "--no-session-persistence"]) if (options.includes(f)) a.push(f);
  if (options.includes("--effort ")) a.push("--effort", effort);
  return a;
}
const erreur = (code, message) => Object.assign(new Error(message), { code });
function lireJson(t) {
  const i = t.indexOf("{"), brut = i < 0 ? "" : t.slice(i);
  try { return JSON.parse(brut.slice(0, brut.lastIndexOf("}") + 1)); } catch {}
  try { return JSON.parse(reparer(brut)); } catch {}
  // Gardé sur cet ordinateur seulement, pour comprendre une réponse illisible.
  try { fs.writeFileSync(path.join(DONNEES, "derniere-reponse-illisible.txt"), t); } catch {}
  console.log("  Une réponse était illisible. Elle est gardée dans donnees/derniere-reponse-illisible.txt.");
  throw erreur("invalid_json", "La réponse n'était pas lisible.");
}
// Corrige les fautes courantes : guillemets droits ou retours à la ligne dans un texte, virgule en trop, +1, 05, commentaire, crochet oublié.
function reparer(t) {
  let r = "", txt = false; const pile = [];
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (txt) {
      if (c === "\\") { r += /["\\/bfnrtu]/.test(t[i + 1] || "") ? c + t[++i] : "\\\\"; continue; }
      if (c === "\n" || c === "\r" || c === "\t") { r += " "; continue; }
      if (c !== '"') { r += c; continue; }
      const suite = t.slice(i + 1);
      if (/^\s*(:|[}\]]|$|,\s*(["{[}\]\d+-]|true|false|null))/.test(suite)) { txt = false; r += c; } else r += '\\"';
      continue;
    }
    if (c === '"' && /^\s*[}\]]/.test(t.slice(i + 1))) continue;
    if (c === '"') { txt = true; r += c; }
    else if (c === "{" || c === "[") { pile.push(c === "{" ? "}" : "]"); r += c; }
    else if (c === "}" || c === "]") {
      if (!pile.includes(c)) continue;
      r = r.replace(/,\s*$/, ""); let f; do { f = pile.pop(); r += f; } while (f !== c);
      if (!pile.length) return r;
    }
    else if (c === "/" && t[i + 1] === "/") { while (i + 1 < t.length && t[i + 1] !== "\n") i++; }
    else if (/[+\-\d]/.test(c)) { const n = /^[+-]?[\d.]+(e[+-]?\d+)?/i.exec(t.slice(i)); if (n) { i += n[0].length - 1; r += Number.isFinite(+n[0]) ? +n[0] : 0; } }
    else r += c;
  }
  if (txt) r += '"'; r = r.replace(/,\s*$/, "").replace(/:\s*$/, ":null");
  while (pile.length) r += pile.pop();
  return r;
}
function penser(prompt, modele, effort) {
  return new Promise((ok, ko) => {
    if (!CLAUDE) return ko(erreur("introuvable", "Claude Code est introuvable sur cet ordinateur."));
    let sortie = "", err = "", fini = false;
    const p = lancer(arguments_(modele, effort), { cwd: VIDE, env: ENV });
    const tuer = () => WIN ? spawn("taskkill", ["/pid", String(p.pid), "/T", "/F"], { windowsHide: true }) : p.kill();
    const fin = (f, v) => { if (!fini) { fini = true; clearTimeout(m); f(v); } };
    const m = setTimeout(() => { tuer(); fin(ko, erreur("lent", "Claude Code a mis trop de temps à répondre.")); }, 180000);
    p.stdout.setEncoding("utf8").on("data", d => sortie += d); p.stderr.setEncoding("utf8").on("data", d => err += d);
    p.on("error", e => fin(ko, erreur("introuvable", e.message)));
    p.on("close", () => {
      let r = null, forfait = null;
      for (const l of sortie.split("\n")) { if (!l.trim().startsWith("{")) continue; let q; try { q = JSON.parse(l); } catch { continue; } if (q.type === "rate_limit_event") forfait = q.rate_limit_info || forfait; else if (q.type === "result" || "result" in q) r = q; }
      noterConso(r && Number.isFinite(r.total_cost_usd) ? r.total_cost_usd : .02, forfait);
      if (!r) { return fin(ko, erreur("echec", (err || sortie || "Claude Code s'est arrêté.").slice(0, 300))); }
      const t = String(r.result ?? "");
      if (r.is_error) return fin(ko, erreur(/authenticat|sign(ed)? ?in|log ?in/i.test(t) ? "connexion" : /limit/i.test(t) ? "limite" : "echec", t.slice(0, 300)));
      try { fin(ok, lireJson(t)); } catch (e) { fin(ko, e); }
    });
    p.stdin.on("error", () => {}); p.stdin.end(prompt, "utf8");
  });
}

// ---------- Moteur : Claude Code, ou une clé API personnelle ----------
// La clé reste dans donnees/reglages.json, sur cet ordinateur. Elle n'est jamais renvoyée à la page ni au site commun.
const F_REGLAGES = path.join(DONNEES, "reglages.json");
let REG = null; const reglages = () => REG ||= { moteur: "claude-code", cle: "", plafond: 5, ...(lire(F_REGLAGES) || {}) };
const parApi = () => reglages().moteur === "api";
function regler(v) { Object.assign(reglages(), v); ecrire(F_REGLAGES, REG); try { fs.chmodSync(F_REGLAGES, 0o600); } catch {} }
const vueMoteur = () => { const r = reglages(); return { moteur: r.moteur, cle: r.cle ? "…" + r.cle.slice(-4) : "", plafond: r.plafond, claude: !!CLAUDE }; };
// Modèle, puis prix public en dollars par million de jetons : entrée, sortie, lecture et écriture du cache.
const API = { sonnet: ["claude-sonnet-5-6", 2, 10, .1, 2.5], haiku: ["claude-haiku-5-5", .1, .5, .01, .125], opus: ["claude-opus-5-6", 4, 20, .2, 5] };
const URL_API = process.env.VILLAGE_API || "https://api.anthropic.com";
async function penserApi(prompt, modele, effort) {
  const [id, pe, ps, pl, pc] = API[modele]; let r, j;
  const entetes = { "content-type": "application/json", "x-api-key": reglages().cle, "anthropic-version": "2026-10-21" }, corps = { model: id, max_tokens: 16000, output_config: { effort }, system: "Tu incarnes des personnages de fiction dans une simulation de village. Tu suis le message et tu réponds seulement par l'objet JSON demandé.", messages: [{ role: "user", content: prompt }] };
  if (modele !== "haiku") { entetes["anthropic-beta"] = "server-side-fallback-2026-07-01"; corps.fallbacks = "default"; }
  for (let n = 0; ; n++) {
    try { r = await fetch(URL_API + "/v1/messages", { method: "POST", headers: entetes, body: JSON.stringify(corps), signal: AbortSignal.timeout(240000) }); j = await r.json(); }
    catch (e) { if (n < 2 && e.name !== "TimeoutError") { await pauseMs(1500 * (n + 1)); continue; } throw erreur("echec", "L'API Claude ne répond pas."); }
    if ((r.status === 429 || r.status >= 500) && n < 2) { await pauseMs(Math.min(20, +r.headers.get("retry-after") || 2 * (n + 1)) * 1000); continue; } break;
  }
  if (!r.ok) throw erreur(r.status === 401 || r.status === 403 ? "cle" : r.status === 429 ? "limite_api" : /credit|billing/i.test(j?.error?.message || "") ? "credit" : "echec", String(j?.error?.message || r.status).slice(0, 300));
  const u = j.usage || {}, n = k => +u[k] || 0;
  noterConso((n("input_tokens") * pe + n("output_tokens") * ps + n("cache_read_input_tokens") * pl + n("cache_creation_input_tokens") * pc) / 1e6, null, true);
  if (j.stop_reason === "refusal") throw erreur("echec", "Réponse refusée par le modèle.");
  return lireJson((j.content || []).filter(b => b.type === "text").map(b => b.text).join(""));
}
// ---------- Modèle local facultatif, pour les tâches annexes (votes, chroniques des heures) ----------
// Tout serveur compatible OpenAI sur cet ordinateur ou ce réseau. La clé est lue dans .env (STRATA_API ou MODELE_LOCAL_API) à chaque appel : elle n'est ni copiée, ni affichée, ni envoyée ailleurs.
function cleLocale() {
  let t = ""; try { t = fs.readFileSync(path.join(__dirname, ".env"), "utf8"); } catch {}
  for (const n of ["MODELE_LOCAL_API", "STRATA_API"]) { const v = process.env[n] || new RegExp(`^\\s*(?:export\\s+)?${n}\\s*=\\s*(.*)$`, "m").exec(t)?.[1]; if (v?.trim()) return v.trim().replace(/^(["'])(.*)\1$/, "$2"); } return "";
}
function adresseLocale(x) {
  let u; try { u = new URL(String(x || "").trim()); } catch { return ""; } const h = u.hostname;
  if (!/^https?:$/.test(u.protocol) || u.username || !(h === "localhost" || h === "[::1]" || /^127\.\d+\.\d+\.\d+$/.test(h) || /^10\.\d+\.\d+\.\d+$/.test(h) || /^192\.168\.\d+\.\d+$/.test(h) || /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(h))) return "";
  return u.origin + u.pathname.replace(/\/(chat\/completions)?\/?$/, "");
}
const ANNEXE = { faits: 0, rates: 0, muet: 0 };
async function penserLocal(prompt, a = reglages().annexe) {
  const cle = cleLocale(), r = await fetch(a.url + "/chat/completions", { method: "POST", redirect: "error", signal: AbortSignal.timeout(150000), headers: { "content-type": "application/json", ...(cle ? { authorization: "Bearer " + cle } : {}) },
    body: JSON.stringify({ model: a.modele, temperature: .8, max_tokens: 6000, stream: true, chat_template_kwargs: { enable_thinking: false }, messages: [{ role: "system", content: "Tu travailles pour une simulation de village, une fiction réaliste pour adultes, en français correct et naturel. Tu réponds seulement par l'objet JSON demandé, strictement valide." }, { role: "user", content: prompt }] }) });
  if (!r.ok) throw erreur(r.status === 401 || r.status === 403 ? "cle" : "echec", "Le modèle local a répondu " + r.status + ".");
  // En flux : une liaison locale muette est coupée au bout de 30 s sur certains ordinateurs.
  const brut = await r.text(); let t = "";
  if (/^\s*\{/.test(brut)) t = JSON.parse(brut)?.choices?.[0]?.message?.content || "";
  else for (const l of brut.split(/\r?\n/)) { const m = /^data:\s*(\{.*)$/.exec(l); if (m) try { t += JSON.parse(m[1])?.choices?.[0]?.delta?.content || ""; } catch {} }
  return lireJson(String(t).replace(/^[\s\S]*<\/think>/, ""));
}
// Si le modèle local est éteint ou illisible, Claude prend le relais : le village ne s'arrête pas pour autant.
async function penserAnnexe(prompt, repli) {
  if (ANNEXE.muet > Date.now()) return repli();
  try { let v; try { v = await penserLocal(prompt); } catch (e) { if (e.code === "cle") throw e; v = await penserLocal(prompt); } ANNEXE.faits++; return v; }
  catch (e) { ANNEXE.rates++; if (e.code !== "invalid_json") { ANNEXE.muet = Date.now() + 5 * 6e4; console.log("  Le modèle local ne répond pas. Claude prend le relais pendant cinq minutes."); } return repli(); }
}
const vueAnnexe = () => { const a = reglages().annexe; return { url: a?.url || "", modele: a?.modele || "", actif: !!a?.actif, cle: !!cleLocale(), faits: ANNEXE.faits, rates: ANNEXE.rates, muet: ANNEXE.muet > Date.now() }; };
const pauseMs = ms => new Promise(ok => setTimeout(ok, ms));

// ---------- Part du forfait ----------
// Anthropic ne publie pas la taille du forfait. On additionne le coût que Claude Code annonce à chaque appel (équivalent au tarif public, rien n'est facturé)
// et on le compare à la jauge hebdomadaire réelle du compte, que Claude Code transmet aussi. Entre deux relevés, coût / hausse donne une taille minimale du forfait :
// la hausse contient aussi vos autres projets, donc on ne se trompe que dans le sens prudent. Sans mesure, on part d'une estimation basse.
const SEMAINE = 7 * 864e5, DEFAUT = 170, FIN_PROMO = Date.UTC(2027, 0, 4);
let CONSO = null;
const conso = () => CONSO ||= { part: 25, l: [], mes: [], base: null, fen: null, ...(lire(path.join(DONNEES, "conso.json")) || {}) };
function noterConso(cout, info, api) {
  const C = conso(), t = Date.now(), w = info?.unifiedWindows; C.l.push(api ? [t, cout, 1] : libre() ? [t, cout, 0, 1] : [t, cout]); C.l = C.l.filter(e => t - e[0] < SEMAINE);
  if (w) {
    C.fen = { t, cinq: w.five_hour, sem: w.seven_day }; const s = w.seven_day;
    if (Number.isFinite(s?.utilization)) {
      if (C.base && C.base.r === s.resetsAt && s.utilization >= C.base.u) {
        C.base.c += cout; const d = s.utilization - C.base.u;
        if (d >= .04) { C.mes.push({ t, w: C.base.c / (d + .005) }); C.mes = C.mes.slice(-40); C.base = { u: s.utilization, r: s.resetsAt, c: 0 }; }
      } else C.base = { u: s.utilization, r: s.resetsAt, c: 0 };
    }
  }
  try { ecrire(path.join(DONNEES, "conso.json"), C); } catch (e) { console.error("  Consommation non enregistrée :", e.message); }
}
// Champ libre : la personne n'a pas d'autre projet. Le village dépasse sa part jusqu'à une heure et un niveau choisis ; ce qu'il dépense alors ne compte pas dans sa part.
const libre = () => { const q = conso().libre; return q && q.fin > Date.now() ? q : null; };
function budget() {
  const C = conso(), t = Date.now(), api = parApi(), l = C.l.filter(e => t - e[0] < SEMAINE && !!e[2] === api);
  if (api) { const max = reglages().plafond, use = l.reduce((s, e) => s + e[1], 0); let reprise = null, u = use; if (use >= max) for (const e of l) { u -= e[1]; if (u < max * .95) { reprise = e[0] + SEMAINE; break; } } return { moteur: "api", max, dollars: use, utilise: use / max * 100, reste: Math.max(0, max - use), mesure: true, appels: l.length, eco: use >= max * .7, stop: use >= max ? "plafond" : null, reprise }; }
  const mes = C.mes.filter(m => t - m.t < 2 * SEMAINE && !(t >= FIN_PROMO && m.t < FIN_PROMO));
  const taille = mes.length ? Math.max(...mes.map(m => m.w)) : DEFAUT, l25 = l.filter(e => !e[3]), use = l25.reduce((s, e) => s + e[1], 0), plus = l.reduce((s, e) => s + e[1], 0) - use, max = taille * C.part / 100, L = libre();
  const frais = f => f && Number.isFinite(f.utilization) && !(f.resetsAt * 1000 < t) ? f : null, cinq = frais(C.fen?.cinq), sem = frais(C.fen?.sem);
  let stop = null, reprise = null;
  if (L) { if (sem?.utilization >= L.plafond) { stop = "libre"; reprise = null; } else if (cinq?.utilization >= .95) { stop = "cinq"; reprise = cinq.resetsAt * 1000; } }
  else if (use >= max) { stop = "part"; let u = use; for (const e of l25) { u -= e[1]; if (u < max * .95) { reprise = e[0] + SEMAINE; break; } } }
  else if (sem?.utilization >= .95) { stop = "semaine"; reprise = sem.resetsAt * 1000; }
  else if (cinq?.utilization >= .8) { stop = "cinq"; reprise = cinq.resetsAt * 1000; }
  return { moteur: "claude-code", part: C.part, utilise: use / taille * 100, dollars: use, libre: L, plus: plus / taille * 100, reste: L ? Math.max(0, L.plafond - (sem?.utilization ?? 0)) * taille : Math.max(0, max - use), mesure: mes.length > 0, appels: l.length, eco: L ? sem?.utilization >= L.plafond - .05 : use >= max * .7, stop, reprise, cinq: cinq?.utilization ?? null, semaine: sem?.utilization ?? null };
}

// ---------- Le journal du matin : flux RSS et Atom ----------
const FLUX_BASE = [
  ["gauche", "Politis", "https://www.politis.fr/flux-rss-apps/"], ["gauche", "L'Humanité", "https://www.humanite.fr/feed"], ["gauche", "Libération", "https://www.liberation.fr/arc/outboundfeeds/rss/?outputType=xml"], ["gauche", "Mediapart", "https://www.mediapart.fr/articles/feed"],
  ["droite", "Causeur", "https://www.causeur.fr/feed"], ["droite", "Le Figaro", "https://www.lefigaro.fr/rss/figaro_actualites.xml"], ["droite", "L'Opinion", "https://www.lopinion.fr/index.rss"],
  ["autre", "Marianne", "https://www.marianne.net/rss.xml"], ["autre", "La Croix", "https://www.la-croix.com/feeds/rss/site.xml"],
  ["general", "Ouest-France", "https://www.ouest-france.fr/rss/une"], ["general", "Public Sénat", "https://www.publicsenat.fr/feed"],
  ["culture", "Télérama", "https://www.telerama.fr/rss/une.xml"], ["culture", "Le Figaro Culture", "https://www.lefigaro.fr/rss/figaro_culture.xml"],
  ["sciences", "The Conversation", "https://theconversation.com/fr/articles.atom"], ["sciences", "CNRS Le Journal", "https://lejournal.cnrs.fr/rss"], ["sciences", "Futura", "https://www.futura-sciences.com/rss/actualites.xml"],
].map(([fam, nom, url]) => ({ fam, nom, url: process.env.VILLAGE_FLUX ? process.env.VILLAGE_FLUX + "/" + encodeURIComponent(nom) : url }));
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", acirc: "â", ccedil: "ç", ocirc: "ô", icirc: "î", ucirc: "û", ugrave: "ù", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»", hellip: "…", ndash: "–", mdash: "–", euro: "€", oelig: "œ" };
const entites = t => t.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, c) => { if (c[0] !== "#") return ENT[c] ?? m; const n = /^#x/i.test(c) ? parseInt(c.slice(2), 16) : +c.slice(1); return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : " "; });
const propre = (t, n) => { t = entites(entites(String(t || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ")).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, " ").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s\S*$/, "") + "…" : t; };
function lireFlux(xml) {
  return (xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) || []).slice(0, 40).map(b => {
    const v = n => (b.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, "i")) || [])[1];
    const href = (b.match(/<link[^>]*rel=["']alternate["'][^>]*>/i) || b.match(/<link[^>]*href=[^>]*>/i) || [""])[0].match(/href=["']([^"']+)/i)?.[1], lien = propre(href || v("link") || "", 600);
    return { titre: propre(v("title"), 160), resume: propre(v("description") || v("summary") || v("content"), 420), lien: /^https?:\/\//i.test(lien) ? lien : "", date: Date.parse(propre(v("pubDate") || v("published") || v("updated") || v("dc:date"), 60)) || 0 };
  }).filter(a => a.titre && a.lien && (!a.date || Date.now() - a.date < 12 * 864e5));
}
const cacheFlux = {};
async function ouvrirFlux(f) {
  const c = cacheFlux[f.url]; if (c && Date.now() - c.t < (c.l.length ? 3 : .25) * 36e5) return c.l;
  let l = [];
  try {
    const r = await fetch(f.url, { signal: AbortSignal.timeout(9000), headers: { "user-agent": "Mozilla/5.0 (compatible; lecteur RSS personnel)", accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*" } });
    if (r.ok) { const b = Buffer.from(await r.arrayBuffer()).subarray(0, 4e6), e = (r.headers.get("content-type")?.match(/charset=([\w-]+)/i) || b.subarray(0, 200).toString("latin1").match(/encoding=["']([\w-]+)/i) || [])[1] || "utf-8"; let d; try { d = new TextDecoder(e); } catch { d = new TextDecoder(); } l = lireFlux(d.decode(b)); }
    if (!l.length) console.log(`  Journal : rien à lire chez ${f.nom} (${r.status}).`);
  } catch (e) { console.log(`  Journal : ${f.nom} ne répond pas (${e.cause?.code || e.name}).`); }
  cacheFlux[f.url] = { t: Date.now(), l }; return l;
}
const hasard = t => t.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
// Une composition fixe par famille : aucun camp ne domine par hasard. Un flux en panne est remplacé par un autre de la même famille.
const urlOk = u => { try { const q = new URL(u); return /^https?:$/.test(q.protocol) ? q.href : null; } catch { return null; } };
async function tirerJournal(pref, choix) {
  const perso = (Array.isArray(choix?.perso) ? choix.perso : []).slice(0, 12).map(p => ({ fam: "perso", nom: propre(p?.nom, 40), url: urlOk(p?.url) })).filter(p => p.nom && p.url);
  const FLUX = [...FLUX_BASE.filter(f => !Array.isArray(choix?.noms) || choix.noms.includes(f.nom)), ...perso], fams = [...new Set(FLUX.map(f => f.fam))]; if (!fams.length) return [];
  // Les familles que ce village n'a pas choisies cèdent leur place à tour de rôle aux autres.
  let k = 0; const places = ["gauche", "droite", "general", Math.random() < .5 ? "general" : "autre", "culture", "sciences"]; if (perso.length) places.splice(3, 1, "perso");
  const quotas = places.map(p => fams.includes(p) ? p : fams[k++ % fams.length]);
  const F = path.join(DONNEES, "articles-lus.json"), lus = lire(F) || [], out = [];
  await Promise.all(quotas.map(async (fam, i) => {
    const l = hasard(FLUX.filter(f => f.fam === fam)).sort((a, b) => pref.includes(b.nom) - pref.includes(a.nom)); if (quotas.indexOf(fam) < i) l.reverse();
    for (const f of l) { const a = hasard((await ouvrirFlux(f)).filter(a => !lus.includes(a.lien) && !out.some(o => o?.lien === a.lien)))[0]; if (a) { out[i] = { src: f.nom, fam, titre: a.titre, resume: a.resume, lien: a.lien }; return; } }
  }));
  const l = out.filter(Boolean); try { ecrire(F, [...lus, ...l.map(a => a.lien)].slice(-400)); } catch {} return l;
}

// ---------- Fichiers de partie ----------
const lire = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
function ecrire(f, v) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".tmp", JSON.stringify(v)); fs.renameSync(f + ".tmp", f); }
const ETAT = path.join(DONNEES, "etat.json"), idOk = i => /^v[a-z0-9]{1,20}$/.test(i || "");

const fichier = (id, n) => path.join(DONNEES, id, `t${String(n).padStart(6, "0")}.json`);
const tour = t => Array.isArray(t) ? { j: t, m: [], k: null } : t || { j: [], m: [], k: null };
const corps = q => new Promise((ok, ko) => { let t = "", n = 0; q.setEncoding("utf8"); q.on("data", d => { if ((n += d.length) > 8e6) { ko(erreur("trop", "Trop long")); q.destroy(); } else t += d; }); q.on("end", () => { try { ok(JSON.parse(t)); } catch (e) { ko(e); } }); });
// ---------- Le site commun : Appwrite ----------
// Rien ne part sans votre accord. Le journal, les habitants et la ville sont publiés ; jamais vos messages à Corvin, vos réglages, votre clé ni les textes des articles de presse.
const COMMUN = () => { const c = lire(process.env.VILLAGE_COMMUN || path.join(__dirname, "commun.json")); return c?.projet && /^https?:\/\//.test(c.adresse || "") ? c : null; };
// Un seul village est ouvert, dans etat.json. Les autres attendent dans leur dossier, avec leur propre etat.json.
let COURANT; const courant = () => COURANT ??= lire(ETAT)?.id || "";
const rangement = id => path.join(DONNEES, id, "etat.json");
function ranger() { const s = lire(ETAT); if (idOk(s?.id)) ecrire(rangement(s.id), s); }
function dernierEtat(id) {
  const s = lire(rangement(id)); if (s) return s; const d = path.join(DONNEES, id);
  const f = fs.readdirSync(d).filter(f => /^matin-j\d+\.json$/.test(f)).sort((a, b) => parseInt(b.slice(7)) - parseInt(a.slice(7)))[0]; return f ? lire(path.join(d, f)) : null;
}
function mesVillages() {
  const ici = courant(), ids = new Set(fs.existsSync(DONNEES) ? fs.readdirSync(DONNEES).filter(f => idOk(f) && fs.statSync(path.join(DONNEES, f)).isDirectory()) : []); if (ici) ids.add(ici);
  return [...ids].map(id => { const s = id === ici ? lire(ETAT) : dernierEtat(id); return s?.agents ? { id, nom: s.nom || "", habitants: s.agents.filter(a => !a.voyage).map(a => a.nom), jour: jourTour(s.tour, s.pas || 30), maj: s.maj || 0, ouvert: id === ici, publie: !!partVillage(id).actif } : null; }).filter(Boolean).sort((a, b) => b.ouvert - a.ouvert || b.maj - a.maj);
}
const F_PARTAGE = path.join(DONNEES, "partage.json");
let PART = null, envoi = null; const partage = () => PART ||= { actif: false, titre: "", auteur: "", villages: {}, ...(lire(F_PARTAGE) || {}) };
// Chaque village se publie à part : en fonder ou en ouvrir un autre ne le rend pas public.
const partVillage = id => { const p = partage(), v = p.villages[id] ||= {}; if (v.actif === undefined) Object.assign(v, { actif: !!(p.actif && v.t), titre: v.t ? p.titre : "" }); return v; };
const vuePartage = () => { const p = partage(), c = COMMUN(), id = courant(), v = id ? partVillage(id) : {}; return { pret: !!c, actif: !!v.actif, titre: v.titre || "", auteur: p.auteur, t: v?.t || 0, erreur: p.erreur || "", lien: c?.site && v?.t ? `${c.site.replace(/\/?$/, "/")}public/?v=${v.pub}` : "", site: c?.site || "" }; };
async function appwrite(chemin, methode, donnees, session = true) {
  const c = COMMUN(), p = partage(), h = { "content-type": "application/json", "x-appwrite-project": c.projet }; if (session && p.cookie) h.cookie = p.cookie;
  const r = await fetch(c.adresse.replace(/\/$/, "") + chemin, { method: methode, headers: h, body: donnees && JSON.stringify(donnees), signal: AbortSignal.timeout(30000) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.message || "Erreur " + r.status), { status: r.status }); return { j, r };
}
async function sessionCommune() {
  const p = partage(), c = COMMUN(); if (p.cookie && p.projet === c.projet) return;
  const { j, r } = await appwrite("/account/sessions/anonymous", "POST", {}, false);
  Object.assign(p, { projet: c.projet, qui: j.userId, cookie: r.headers.getSetCookie().map(x => x.split(";")[0]).join("; "), villages: Object.fromEntries(Object.entries(p.villages).map(([i]) => { const v = partVillage(i); return [i, { actif: v.actif, titre: v.titre }]; })) }); ecrire(F_PARTAGE, p);
}
const paquet = v => zlib.gzipSync(JSON.stringify(v), { level: 9 }).toString("base64");
const jourTour = (n, pas) => Math.floor((450 + (n - 1) * pas) / 1440) + 1;
function publicEtat(s) {
  const { journal, pistes, cles, carnet, ...e } = s, { chat, promesse, question, ...mj } = s.mj;
  return { ...e, affaires: (s.affaires || []).map(({ secret, ...q }) => q), ecrits: (s.ecrits || []).filter(q => q.lus?.length), flux: s.flux ? { noms: s.flux.noms, perso: (s.flux.perso || []).map(p => ({ nom: p.nom })) } : null, mj: { ...mj, chat: [] }, agents: s.agents.map(({ archive, plan, messages, secret, connus, ...a }) => a), journaux: (s.journaux || []).map(q => ({ j: q.j, articles: q.articles.map(({ resume, ...a }) => a) })), paris: (s.paris || []).map(q => q.qui === "vous" ? { j: q.j, qui: "vous", x: "", res: q.res } : q) };
}
async function envoyer(v, table, id, data) {
  const p = partage(), qui = `user:${p.qui}`; await appwrite(`/tablesdb/${COMMUN().base || "village"}/tables/${table}/rows/${id}`, "PUT", { data, permissions: ['read("any")', `update("${qui}")`, `delete("${qui}")`] });
}
function synchroniser(tout) {
  const p = partage(), ici = courant(); if (!ici || !partVillage(ici).actif || !COMMUN()) return Promise.resolve(); if (envoi) return envoi;
  if (!tout && Date.now() - (p.essai || 0) < 10 * 60e3) return Promise.resolve(); p.essai = Date.now();
  return envoi = (async () => {
    const s = lire(ETAT); if (!s) return;
    try {
      await sessionCommune();
      const v = partVillage(s.id); if (!v.actif) return; if (!v.pub) Object.assign(v, { pub: `${s.id}_${crypto.randomBytes(5).toString("hex")}`, j: 0, t: 0 }); const pas = s.pas || 30, fin = jourTour(s.tour, pas), der = s.chroniques?.h?.at(-1);
      for (let j = Math.max(1, v.j); j <= fin; j++) {
        const tours = {}, villes = {}; let nb = 0;
        for (let n = Math.max(1, Math.floor(((j - 1) * 1440 - 450) / pas)); n <= s.tour && jourTour(n, pas) <= j; n++) {
          if (jourTour(n, pas) !== j) continue; const t = lire(fichier(s.id, n)); if (!t) continue; const q = tours[n] = tour(t); nb += q.j.length;
          for (const w of [q.k?.vn, ...q.m.map(e => e.vn)]) if (Number.isInteger(w)) villes[w] ??= lire(path.join(DONNEES, s.id, `ville${w}.json`));
        }
        if (nb) await envoyer(v, "journees", `${v.pub.slice(0, 28)}_${j}`, { village: v.pub, j, nb, contenu: paquet({ v: 1, j, tours, villes }) }); v.j = j;
      }
      await envoyer(v, "villages", v.pub, { titre: v.titre || s.nom || "Village sans nom", auteur: p.auteur, nb: s.agents.filter(a => !a.voyage).length, pas, rythme: Math.round(s.rythme), jour: fin, modele: String(s.modele || "sonnet"), maj: new Date().toISOString(), resume: JSON.stringify({ h: s.agents.filter(a => !a.voyage).map(a => [a.nom.slice(0, 24), a.metier.slice(0, 30)]), c: der ? [der.h.slice(0, 80), der.x.slice(0, 500)] : null, l: s.lois.length, m: (s.mots || []).length, o: (s.oeuvres || []).length, f: (s.flux?.noms || ["tous"]).slice(0, 16) }).slice(0, 4000), etat: paquet(publicEtat(s)) });
      v.t = Date.now(); p.erreur = "";
    } catch (e) { if (e.status === 401) p.cookie = ""; p.erreur = e.status === 401 ? "La session du site commun a expiré. Elle sera recréée au prochain envoi." : "Envoi impossible : " + String(e.message).slice(0, 160); console.log("  Site commun :", p.erreur); }
    ecrire(F_PARTAGE, p);
  })().finally(() => envoi = null);
}
async function retirerPartage() {
  const p = partage(), id = courant(), v = partVillage(id), b = COMMUN()?.base || "village"; v.actif = false; if (!v.pub || !COMMUN()) return ecrire(F_PARTAGE, p);
  try {
    for (let j = 1; j <= v.j; j++) await appwrite(`/tablesdb/${b}/tables/journees/rows/${v.pub.slice(0, 28)}_${j}`, "DELETE").catch(e => { if (e.status !== 404) throw e; });
    await appwrite(`/tablesdb/${b}/tables/villages/rows/${v.pub}`, "DELETE").catch(e => { if (e.status !== 404) throw e; }); p.villages[id] = { actif: false, titre: v.titre }; p.erreur = "";
  } catch (e) { p.erreur = "Le retrait n'a pas abouti : " + String(e.message).slice(0, 160); } ecrire(F_PARTAGE, p);
}
const hotes = () => [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
process.on("unhandledRejection", e => console.error("  Erreur :", e));

const serveur = http.createServer((q, r) => repondre(q, r).catch(e => { console.error("  Erreur :", e); if (!r.headersSent) r.writeHead(500); r.end(); }));
async function repondre(q, r) {
  // Certains antivirus coupent une requête locale muette depuis 30 s : une espace toutes les 5 s la garde ouverte. L'erreur voyage alors dans le corps.
  const longue = async f => {
    r.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); r.write(" "); const bat = setInterval(() => r.write(" "), 5000);
    try { r.end(JSON.stringify(await f())); } catch (e) { r.end(JSON.stringify({ erreur: { code: e.code || "echec", message: e.message }, budget: budget() })); } finally { clearInterval(bat); }
  };
  const rep = (s, v) => { r.writeHead(s, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); r.end(JSON.stringify(v)); };
  // Seule la page servie ici peut parler au serveur, pas un autre site ouvert dans le navigateur.
  if (!hotes().includes(q.headers.host)) return rep(403, { code: "refus" });
  const u = new URL(q.url, "http://localhost");
  if (u.pathname.startsWith("/api/")) {
    if (q.headers["x-village"] !== "1") return rep(403, { code: "refus" });
    try {
      if (u.pathname === "/api/sante") return rep(200, { village: true, claude: !!CLAUDE || parApi() });
      if (u.pathname === "/api/etat" && q.method === "GET") return rep(200, lire(ETAT));
      if (u.pathname === "/api/etat" && q.method === "PUT") {
        const s = await corps(q); if (!idOk(s?.id) || !Number.isInteger(s.tour)) return rep(400, { code: "refus" });
        const { tours = {}, copie, nouveau, ...etat } = s; if (courant() && courant() !== s.id) { if (nouveau !== true) return rep(409, { code: "autre_village" }); if (envoi) await envoi; ranger(); } ecrire(ETAT, etat); COURANT = s.id;
        if (Number.isInteger(copie)) { const f = path.join(DONNEES, s.id, `matin-j${copie}.json`); if (!fs.existsSync(f)) ecrire(f, etat); }
        for (const n in tours) if (/^\d{1,6}$/.test(n)) ecrire(fichier(s.id, n), tours[n]);
        const v = etat.ville; if (v && Number.isInteger(v.n)) { const f = path.join(DONNEES, s.id, `ville${v.n}.json`); if (!fs.existsSync(f)) ecrire(f, v); }
        synchroniser().catch(() => {}); return rep(200, {});
      }
      if (u.pathname === "/api/villages") {
        if (q.method === "POST") {
          const { ouvrir: id } = await corps(q); if (!idOk(id) || !fs.existsSync(path.join(DONNEES, id))) return rep(404, { code: "absent" }); if (id === courant()) return rep(200, lire(ETAT));
          const s = dernierEtat(id); if (!s) return rep(404, { code: "absent" }); if (envoi) await envoi; ranger(); ecrire(ETAT, s); COURANT = id; return rep(200, s);
        }
        return rep(200, mesVillages());
      }
      if (u.pathname === "/api/tours") {
        const id = u.searchParams.get("id"), av = +u.searchParams.get("avant"); if (!idOk(id)) return rep(400, []);
        const d = path.join(DONNEES, id), l = fs.existsSync(d) ? fs.readdirSync(d).filter(f => /^t\d+\.json$/.test(f) && +f.slice(1, -5) <= av).sort().slice(-8) : [];
        return rep(200, l.flatMap(f => tour(lire(path.join(d, f))).j));
      }
      if (u.pathname === "/api/histoire") {
        const id = u.searchParams.get("id"), de = +u.searchParams.get("de"), a = +u.searchParams.get("a"); if (!idOk(id) || !(a - de <= 60)) return rep(400, {});
        const tours = {}, villes = {};
        for (let n = Math.max(1, de); n <= a; n++) { const t = lire(fichier(id, n)); if (!t) continue; tours[n] = tour(t); for (const v of [tours[n].k?.vn, ...tours[n].m.map(e => e.vn)]) if (Number.isInteger(v)) villes[v] ??= lire(path.join(DONNEES, id, `ville${v}.json`)); }
        return rep(200, { tours, villes });
      }
      if (u.pathname === "/api/penser" && q.method === "POST") {
        const { prompt, modele, effort, annexe } = await corps(q); if (typeof prompt !== "string" || !prompt) return rep(400, { code: "refus" });
        const B = budget(), local = !!reglages().annexe?.actif, fini = !!B.stop; if (fini && !local) return rep(429, { code: "budget", budget: B });
        const claude = async () => { if (fini) throw Object.assign(erreur("budget"), { budget: B }); return (parApi() ? penserApi : penser)(prompt, B.eco ? "haiku" : MODELES.includes(modele) ? modele : "sonnet", effort === "medium" && !B.eco ? "medium" : "low"); };
        return longue(async () => ({ r: await ((annexe === true || fini) && local ? penserAnnexe(prompt, claude) : claude()), budget: budget() }));
      }
      if (u.pathname === "/api/budget") {
        if (q.method === "POST") { const { part, libre: L } = await corps(q); if (L !== undefined) { const h = +L?.heures, p = +L?.plafond; conso().libre = [3, 8, 24, 72].includes(h) && [60, 75, 90].includes(p) ? { fin: Date.now() + h * 36e5, plafond: p / 100 } : null; ecrire(path.join(DONNEES, "conso.json"), conso()); } if ([10, 15, 25, 40].includes(part)) { conso().part = part; ecrire(path.join(DONNEES, "conso.json"), conso()); } }
        return rep(200, budget());
      }
      if (u.pathname === "/api/journal" && q.method === "POST") { const c = await corps(q); return longue(async () => ({ articles: await tirerJournal(Array.isArray(c.pref) ? c.pref : [], c.flux), sources: FLUX_BASE.map(f => f.nom) })); }
      if (u.pathname === "/api/essai-flux" && q.method === "POST") { const v = urlOk((await corps(q)).url); return rep(200, { n: v ? (await ouvrirFlux({ nom: v, url: v })).length : 0 }); }
      if (u.pathname === "/api/moteur") {
        if (q.method === "POST") { const c = await corps(q), v = {}; if (typeof c.cle === "string") { const k = c.cle.trim(); if (k && !/^sk-ant-[\w-]{10,300}$/.test(k)) return rep(400, { code: "cle" }); v.cle = k; } if (Number.isFinite(c.plafond)) v.plafond = Math.max(.5, Math.min(500, c.plafond)); if (["api", "claude-code"].includes(c.moteur)) v.moteur = c.moteur; if ((v.moteur || reglages().moteur) === "api" && !(v.cle ?? reglages().cle)) v.moteur = "claude-code"; regler(v); }
        return rep(200, { ...vueMoteur(), budget: budget() });
      }
      if (u.pathname === "/api/annexe") {
        if (q.method === "POST") {
          const c = await corps(q); if (c.actif === false) { regler({ annexe: { ...reglages().annexe, actif: false } }); return rep(200, vueAnnexe()); }
          const a = { url: adresseLocale(c.url), modele: propre(c.modele, 160), actif: true }; if (!a.url || !a.modele) return rep(400, { code: "adresse" });
          if (new URL(a.url).port === String(PORT)) return rep(400, { code: "meme_port" });
          return longue(async () => { const t = Date.now(), v = await penserLocal('Réponds seulement par cet objet JSON : {"bonjour": "un mot de bienvenue en français"}', a); if (typeof v.bonjour !== "string") throw erreur("echec", "Réponse inattendue."); regler({ annexe: a }); ANNEXE.muet = 0; return { ...vueAnnexe(), duree: Math.round((Date.now() - t) / 1000), dit: propre(v.bonjour, 80) }; });
        }
        return rep(200, vueAnnexe());
      }
      if (u.pathname === "/api/partage") {
        if (q.method === "POST") { const c = await corps(q), p = partage(), id = courant(); if (!id) return rep(400, { code: "refus" }); const w = partVillage(id); if (typeof c.titre === "string") w.titre = propre(c.titre, 80); if (typeof c.auteur === "string") p.auteur = propre(c.auteur, 40); if (typeof c.actif === "boolean") w.actif = c.actif; ecrire(F_PARTAGE, p); return longue(async () => { if (c.retirer) await retirerPartage(); else if (w.actif) { if (envoi) await envoi; await synchroniser(true); } return vuePartage(); }); }
        return rep(200, vuePartage());
      }
      return rep(404, {});
    } catch (e) { return rep(500, { code: e.code || "echec", message: e.message }); }
  }
  const f = path.join(PUBLIC, path.normalize(u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname)));
  if (!f.startsWith(PUBLIC + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-cache" }); fs.createReadStream(f).pipe(r);
}
// Port déjà pris : soit le village tourne déjà, soit c'est un autre programme, et on essaie le port suivant.
const dejaVillage = p => new Promise(ok => { const q = http.get({ host: "127.0.0.1", port: p, path: "/api/sante", headers: { "x-village": "1" }, timeout: 1500, agent: false }, r => { let t = ""; r.on("data", d => t += d); r.on("end", () => { try { ok(JSON.parse(t).village === true); } catch { ok(false); } }); r.on("error", () => ok(false)); }); q.on("error", () => ok(false)); q.on("timeout", () => { q.destroy(); ok(false); }); });
let essais = 0;
serveur.on("error", async e => {
  if (!["EADDRINUSE", "EACCES"].includes(e.code) || ++essais > 30) { console.error("\n  Le village n'a pas pu démarrer :", e.message); process.exit(1); }
  if (e.code === "EADDRINUSE" && await dejaVillage(PORT)) { console.log(`\n  Le village tourne déjà : http://127.0.0.1:${PORT}\n`); ouvrir(); return setTimeout(() => process.exit(0), 1500); }
  PORT++; serveur.listen(PORT, "127.0.0.1");
});
serveur.on("listening", () => {
  console.log(`\n  Le village de Corvin est ouvert : http://127.0.0.1:${PORT}\n  Gardez cette fenêtre ouverte. Fermez-la pour arrêter le village.\n`);
  console.log(CLAUDE ? `  Claude Code : ${CLAUDE}\n` : "  ATTENTION : Claude Code est introuvable. Installez-le, connectez-vous avec la commande claude, puis relancez.\n");
  ouvrir();
});
serveur.listen(PORT, "127.0.0.1");
function ouvrir() {
  if (process.env.VILLAGE_SANS_NAVIGATEUR) return;
  const url = `http://127.0.0.1:${PORT}`, [c, a] = WIN ? ["cmd", ["/c", "start", "", url]] : process.platform === "darwin" ? ["open", [url]] : ["xdg-open", [url]];
  spawn(c, a, { stdio: "ignore", windowsHide: true }).on("error", () => {});
}
