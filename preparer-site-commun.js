// Prépare la base Appwrite du site commun, puis écrit commun.json. À lancer une seule fois, par la personne qui tient le site.
// La clé d'administration demandée ici sert à créer les tables. Elle n'est ni affichée, ni recopiée, ni publiée.
"use strict";
const fs = require("fs"), path = require("path"), rl = require("readline").createInterface({ input: process.stdin, output: process.stdout });
const demander = t => new Promise(ok => rl.question(t, r => ok(r.trim())));
const LISIBLE = ['read("any")', 'create("users")'];
const TABLES = {
  villages: { permissions: LISIBLE, columns: [["titre", "varchar", 128, true], ["auteur", "varchar", 64], ["nb", "integer"], ["pas", "integer"], ["rythme", "integer"], ["jour", "integer"], ["modele", "varchar", 20], ["maj", "datetime"], ["resume", "text"], ["etat", "mediumtext"]], indexes: [{ key: "recents", type: "key", attributes: ["maj"], orders: ["DESC"] }] },
  journees: { permissions: LISIBLE, columns: [["village", "varchar", 64, true], ["j", "integer", 0, true], ["nb", "integer"], ["contenu", "mediumtext"]], indexes: [{ key: "du_village", type: "key", attributes: ["village", "j"] }] },
  // Pour masquer un village indésirable : ajoutez ici une ligne avec son identifiant, depuis la console Appwrite.
  masques: { permissions: ['read("any")'], columns: [["village", "varchar", 64, true]], indexes: [] },
};
(async () => {
  console.log("\n  Préparation du site commun du village de Corvin\n");
  // Un commun.json et un .env (ligne APPWRITE_API=...) déjà présents évitent de répondre aux questions.
  const deja = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "commun.json"), "utf8")); } catch { return {}; } })();
  const env = (() => { try { return (/^\s*APPWRITE_API\s*=\s*(.+?)\s*$/m.exec(fs.readFileSync(path.join(__dirname, ".env"), "utf8")) || [])[1]?.replace(/^(["'])(.*)\1$/, "$2"); } catch { return ""; } })();
  const adresse = (deja.adresse || await demander("  Adresse de l'API (comme https://fra.cloud.appwrite.io/v1) : ")).replace(/\/$/, ""), projet = deja.projet || await demander("  Identifiant du projet Appwrite : "), site = deja.site || await demander("  Adresse de la page GitHub Pages (comme https://nom.github.io/village-de-corvin/) : ");
  const cle = env || await demander("  Clé d'API du projet (elle ne sera pas enregistrée) : ");
  if (!/^https?:\/\//.test(adresse) || !projet || !cle) throw new Error("Il manque l'adresse, le projet ou la clé.");
  const api = async (chemin, corps) => {
    const r = await fetch(adresse + chemin, { method: "POST", headers: { "content-type": "application/json", "x-appwrite-project": projet, "x-appwrite-key": cle }, body: JSON.stringify(corps) }), j = await r.json().catch(() => ({}));
    if (r.status === 409) return "déjà là"; if (!r.ok) throw new Error(`${j.message || r.status} (${chemin})`); return "créé";
  };
  console.log("\n  Base village :", await api("/tablesdb", { databaseId: "village", name: "Village de Corvin" }));
  for (const [id, t] of Object.entries(TABLES)) console.log(`  Table ${id} :`, await api("/tablesdb/village/tables", { tableId: id, name: id, permissions: t.permissions, rowSecurity: id !== "masques", columns: t.columns.map(([key, type, size, required]) => ({ key, type, ...(size ? { size } : {}), required: !!required })), indexes: t.indexes }));
  if (site) { const hote = new URL(site).hostname; try { console.log(`  Site autorisé (${hote}) :`, await api("/project/platforms/web", { platformId: "site-commun", name: "Site commun", hostname: hote })); } catch (e) { console.log(`  Site autorisé (${hote}) : non.\n  Ajoutez-le à la main dans la console Appwrite (plateforme Web). Motif : ${e.message}`); } }
  fs.writeFileSync(path.join(__dirname, "commun.json"), JSON.stringify({ adresse, projet, base: "village", site }, null, 2) + "\n");
  console.log("\n  C'est prêt : commun.json est écrit. Il ne contient aucun secret, publiez-le avec le reste.\n");
})().catch(e => { console.error("\n  Échec :", e.message, "\n"); process.exitCode = 1; }).finally(() => rl.close());
