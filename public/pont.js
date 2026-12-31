// Le lien avec le serveur local : penser (Claude Code), sauvegarder (fichiers), et suivre la part du forfait.
const Pont = {
  modele: "sonnet", budget: null,
  async appel(chemin, methode = "GET", v) {
    let r; try { r = await fetch("/api/" + chemin, { method: methode, headers: { "x-village": "1", "content-type": "application/json" }, body: v && JSON.stringify(v) }); }
    catch { throw { code: "serveur" }; }
    const j = await r.json(); if (j?.budget) Pont.suivre(j.budget); if (!r.ok) throw j; return j;
  },
  suivre(b) { Pont.budget = b; dispatchEvent(new Event("budget")); },
  penser: async (prompt, effort) => (await Pont.appel("penser", "POST", { prompt, modele: Pont.modele, effort })).r,
};
