// node essai.js <dossier du village> <port du serveur d'essai> <etat.json copié> <sortie.txt> [nb de scènes]
const fs=require("fs"),path=require("path"),vm=require("vm");const [,,RAC,PORT,ETAT,SORTIE,NB=3]=process.argv;
const ev=new EventTarget();const ctx={console,setTimeout,Math,Date,JSON,Promise,fetch,Event,CustomEvent,URL,structuredClone,dispatchEvent:e=>ev.dispatchEvent(e),addEventListener:(...a)=>ev.addEventListener(...a)};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const src=["data","engine","mind","culture","intrigues","labo"].map(f=>fs.readFileSync(path.join(RAC,"public",f+".js"),"utf8")).join("\n");
ctx.__s=JSON.parse(fs.readFileSync(ETAT,"utf8"));ctx.__nb=+NB;ctx.__out=[];ctx.__pause=m=>ctx.__out.push("ARRET : "+m);
ctx.Pont={budget:null,modele:"sonnet",penser:async(prompt,effort)=>{const t=Date.now(),r=await fetch(`http://127.0.0.1:${PORT}/api/penser`,{method:"POST",headers:{"content-type":"application/json","x-village":"1"},body:JSON.stringify({prompt,modele:"sonnet",effort})});const j=await r.json();ctx.__out.push(`(appel : ${prompt.length} caractères, ${Math.round((Date.now()-t)/1000)} s, statut ${r.status})`);if(!r.ok||j.erreur)throw j.erreur||j;return j.r??j}};
vm.runInContext(src+`
;var dire=()=>{},annonce=()=>{},pause=__pause;
(async()=>{S=completer(__s);S.scene=jour(minutes());const o=x=>__out.push(x);o("AFFAIRES AU DEPART\\n"+S.affaires.map(affaireTexte).join("\\n"));
const tous=residents();for(let i=0;i<__nb;i++){if(i){S.tour+=2;S.base+=2*S.pas;}
 const g=i===0?tous:melange(tous).slice(0,2),l=i===0?chez(tous[0]):["bar","place","parc","biblio"][i%4];g.forEach((a,k)=>{a.lieu=l;a.place=k;a.chemin=[];a.acte="voir"});tous.filter(a=>!g.includes(a)).forEach(a=>{if(a.lieu===l)a.lieu="hopital"});
 const q=raisonDeParler(g)||{genre:"libre",aff:null};delete q.tetes;const n=S.n;const r=await rencontre(S,l,g,q);const e=S.journal.findLast(e=>e.d&&e.n>n);o("\\n=== SCENE "+(i+1)+" ("+r+") affaire visée : "+(q.aff?.x||"aucune"));
 if(e)o(e.i+" | "+e.h+"\\n"+e.d.map(z=>nomA(z.a)+" : "+(z.g?"("+z.g+") ":"")+z.x).join("\\n")+"\\nRESUME "+e.x+"\\nCHANGE "+e.f);
 o("AFFAIRES "+S.affaires.map(z=>z.id+(z.clos?" CLOSE : "+z.clos:" ouverte : "+z.x+" / "+z.fait)).join("\\n  "));o("ECRITS "+S.ecrits.map(z=>z.nom+" : "+z.x).join("\\n  "));o("RDV "+g.map(a=>a.rdv?a.nom+" "+horloge(a.rdv.t)+" "+a.rdv.l+" "+a.rdv.quoi:"").filter(Boolean).join(" ; "))}
})().catch(e=>__out.push("ERREUR "+(e?.stack||JSON.stringify(e)))).finally(()=>__fin());`.replace("__fin()","globalThis.__fini=1"),ctx);
const t=setInterval(()=>{if(ctx.__fini){clearInterval(t);fs.writeFileSync(SORTIE,ctx.__out.join("\n"));console.log("fini",SORTIE)}},200);
