// Essai réel : cinq appels du village à Claude Code, dans un dossier de données temporaire.
const fs = require("fs"), os = require("os"), path = require("path"), { spawn } = require("child_process");
const D = fs.mkdtempSync(path.join(os.tmpdir(), "village-essai-")), P = 47931, racine = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const s = spawn(process.execPath, ["serveur.js"], { cwd: racine, env: { ...process.env, PORT: P, VILLAGE_DONNEES: D, VILLAGE_SANS_NAVIGATEUR: "1" } });
s.stdout.on("data", d => process.stdout.write(d)); s.stderr.on("data", d => process.stdout.write(d));
const api = async (c, v) => { const r = await fetch(`http://127.0.0.1:${P}/api/${c}`, { method: v ? "POST" : "GET", headers: { "x-village": "1", "content-type": "application/json" }, body: v && JSON.stringify(v) }); return r.json(); };
(async () => {
  await new Promise(r => setTimeout(r, 4000));
  for (const k of ["heure", "heure", "heure"]) {
    const t = Date.now(), r = await api("penser", { prompt: fs.readFileSync(path.join(__dirname, k + ".txt"), "utf8"), modele: "sonnet" });
    console.log("\n==", k, Date.now() - t, "ms\n" + JSON.stringify(r).slice(0, 1800));
  }
  try { console.log("ILLISIBLE", fs.readFileSync(path.join(D, "derniere-reponse-illisible.txt"), "utf8")); } catch { console.log("aucune illisible"); }
  console.log("\nCONSO", fs.readFileSync(path.join(D, "conso.json"), "utf8"));
})().catch(e => console.log("ECHEC", e)).finally(() => { s.kill(); process.exit(); });
