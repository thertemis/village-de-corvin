// node essai.js <dossier du village> <port du serveur d'essai> <etat.json copié> <sortie.txt> [nb de scènes]
const fs=require("fs"),path=require("path"),vm=require("vm");const [,,RAC,PORT,ETAT,SORTIE,NB=3]=process.argv;
const ev=new EventTarget();const ctx={console,setTimeout,Math,Date,JSON,Promise,fetch,Event,CustomEvent,URL,structuredClone,dispatchEvent:e=>ev.dispatchEvent(e),addEventListener:(...a)=>ev.addEventListener(...a)};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const src=["data","engine","mind","culture","intrigues","labo"].map(f=>fs.readFileSync(path.join(RAC,"public",f+".js"),"utf8")).join("\n");
// usage : node essais/essai-dialogues.js <dossier> <port> - <sortie.txt> <nb max d'appels>. Un village neuf vit quelques tours, avec un plafond d'appels strict.
ctx.__out=[];let appels=0;ctx.__fin=0;
ctx.Pont={budget:null,modele:"sonnet",appel:async()=>{throw {code:"absent"}},penser:async(prompt,effort)=>{if(++appels>+NB){ctx.__fin=1;throw {code:"budget"}}const t=Date.now(),r=await fetch(`http://127.0.0.1:${PORT}/api/penser`,{method:"POST",headers:{"content-type":"application/json","x-village":"1"},body:JSON.stringify({prompt,modele:"sonnet",effort})});const j=await r.json();ctx.__out.push(`(appel ${appels} : ${prompt.length} car., ${Math.round((Date.now()-t)/1000)} s, statut ${r.status}, dépensé ${j.budget?.dollars??"?"})`);if(!r.ok||j.erreur)throw j.erreur||j;return j.r??j}};
vm.runInContext(src+`
;var dire=()=>{},annonce=()=>{},pause=m=>{__out.push("ARRET : "+m);__fin=1};
(async()=>{S=nouveauVillage();S.animation=1;const o=x=>__out.push(x);
o(S.agents.map(a=>a.nom+", "+a.metier+", "+a.reve+", poste "+a.poste).join("\\n"));
addEventListener("journal",({detail:e})=>{o("["+horloge(e.t)+"] "+e.k+" "+e.a.map(i=>nomA(i)).join("+")+(e.h?" | "+e.h:"")+" : "+e.x);if(e.d)o(e.d.map(z=>"    "+nomA(z.a)+" : "+(z.g?"("+z.g+") ":"")+z.x+(z.p?"   {pense : "+z.p+"}":"")).join("\\n")+(e.f?"\\n    CHANGE : "+e.f:""))});
for(let i=0;i<24&&!__fin;i++){
 animer();await Promise.all(S.agents.filter(a=>a.planJ!==jour(minutes())).map(decider));for(let a;!__fin&&(a=suivantAAgir());){await decider(a);a.decide=S.tour}
 if(__fin)break;rejoindre();S.agents.forEach(a=>{a.chemin=[]});await rencontres();vivre(S.pas);S.base+=S.pas;S.tour++;
 if(i===7)o("--- fin de matinée");}
o("FAITS "+S.faits.map(f=>f.x+" ("+f.sus+")").join("\\n  "));o("AFFAIRES "+S.affaires.map(z=>z.x+" / "+z.fait+" / "+(z.clos||"ouverte")).join("\\n  "));o("PROJETS "+S.agents.map(a=>a.nom+" : "+projetDe(a)+" "+Math.round(a.argent)+" p. "+a.objets.join(", ")+" RDV "+(a.rdv?horloge(a.rdv.t)+" "+a.rdv.quoi:"")).join("\\n  "));
})().catch(e=>__out.push("ERREUR "+(e?.stack||JSON.stringify(e)))).finally(()=>{globalThis.__fini=1});`,ctx);
const t=setInterval(()=>{if(ctx.__fini){clearInterval(t);fs.writeFileSync(SORTIE,ctx.__out.join("\n"));console.log("fini",SORTIE)}},200);
