// node essai.js <dossier du village> <port du serveur d'essai> <etat.json copié> <sortie.txt> [nb de scènes]
const fs=require("fs"),path=require("path"),vm=require("vm");const [,,RAC,PORT,ETAT,SORTIE,NB=3,MODE='claude']=process.argv;
const ev=new EventTarget();const ctx={console,setTimeout,Math,Date,JSON,Promise,fetch,Event,CustomEvent,URL,structuredClone,dispatchEvent:e=>ev.dispatchEvent(e),addEventListener:(...a)=>ev.addEventListener(...a)};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const src=["data","engine","mind","culture","conflits","esprits","intrigues","labo"].map(f=>fs.readFileSync(path.join(RAC,"public",f+".js"),"utf8")).join("\n");
// usage : node essais/essai-dialogues.js <dossier> <port> - <sortie.txt> <nb max d'appels>. Un village neuf vit quelques tours, avec un plafond d'appels strict.
ctx.MODE=MODE;ctx.PORT=PORT;ctx.__out=[];let appels=0;ctx.__fin=0;
ctx.Pont={budget:null,modele:"sonnet",appel:async()=>{throw {code:"absent"}},annexe:MODE!=="claude",penser:async(prompt,effort,annexe)=>{if(++appels>+NB){ctx.__fin=1;throw {code:"budget"}}const t=Date.now(),r=await fetch(`http://127.0.0.1:${PORT}/api/penser`,{method:"POST",headers:{"content-type":"application/json","x-village":"1"},body:JSON.stringify({prompt,modele:"sonnet",effort,annexe:annexe===true})});const j=await r.json();ctx.__out.push(`(appel ${appels} : ${prompt.length} car., ${Math.round((Date.now()-t)/1000)} s, statut ${r.status}, dépensé ${j.budget?.dollars??"?"})`);if(!r.ok||j.erreur)throw j.erreur||j;return j.r??j}};
vm.runInContext(src+`
;var dire=()=>{},annonce=()=>{},pause=m=>{__out.push("ARRET : "+m);__fin=1};
(async()=>{if(MODE!=="claude"){const q=await fetch("http://127.0.0.1:"+PORT+"/api/annexe",{method:"POST",headers:{"content-type":"application/json","x-village":"1"},body:JSON.stringify({url:"http://127.0.0.1:47831/v1",modele:"qwen4-35b-a3b-gsq-rco-iq3_xxs-abliterated"})});const z=await q.text();__out.push("ANNEXE "+z.trim().slice(0,300));if(!/"actif":true/.test(z)){__fin=1;throw "Strata ne répond pas"}}S=nouveauVillage();S.esprits=MODE;S.animation=1;const o=x=>__out.push(x);
o(S.agents.map(a=>a.nom+", "+a.metier+", "+a.reve+", poste "+a.poste).join("\\n"));
addEventListener("journal",({detail:e})=>{o("["+horloge(e.t)+"] "+e.k+" "+e.a.map(i=>nomA(i)).join("+")+(e.h?" | "+e.h:"")+" : "+e.x);if(e.d)o(e.d.map(z=>"    "+nomA(z.a)+" : "+(z.g?"("+z.g+") ":"")+z.x+(z.p?"   {pense : "+z.p+"}":"")).join("\\n")+(e.f?"\\n    CHANGE : "+e.f:""))});

o(S.agents.map(a=>a.nom+" ["+a.cerveau+"] "+dessous(a,true)).join("\\n"));
const tour=async()=>{animer();await Promise.all(S.agents.filter(a=>a.planJ!==jour(minutes())).map(decider));for(let a;!__fin&&(a=suivantAAgir());){await decider(a);a.decide=S.tour}
 if(__fin)return;rejoindre();S.agents.forEach(a=>{a.chemin=[]});await rencontres();vivre(S.pas);S.base+=S.pas;S.tour++};
// La demande que Corvin avait contournée, mot pour mot.
await tour();const n0=S.agents[0].nom;for(const x of [n0+" a un passé sombre, il a des idées arrêtées sur des sujets clivants, et est très prosélyte","Faites venir un voyageur : un prédicateur prosélyte aux idées clivantes et aux motivations peu recommandables"]){await parlerAuMaitre(x);o("PERSONNE : "+x+"\\nCORVIN : "+S.mj.chat.at(-1).x+"\\nPROMESSE : "+S.mj.promesse+"\\n"+n0+" : "+dessous(S.agents[0],true))}
const saut=(h)=>{o("--- on saute à "+h+" h");S.tour+=Math.round((h*60-minutes()%1440)/S.pas);S.base=(jour(minutes())-1)*1440+h*60;S.agents.forEach(a=>{a.imprevu="";a.garde=0;a.b.faim=30;a.b.sommeil=70;a.refl.n=0})};
saut(14);S.mj.dernier=-99;await maitre();o("CORVIN : "+S.mj.mot);o("VOYAGEURS "+voyageurs().map(a=>a.nom+", "+a.voyage.idee+" / "+a.secret).join());
await tour();await tour();await tour();saut(18.5);
while(!__fin&&heure()<21&&!S.votes.some(v=>v.c))await tour();o("VOTE "+JSON.stringify(S.votes.at(-1)));if(!__fin)await tour();
o("ESPRITS "+JSON.stringify(S.parEsprit)+" "+JSON.stringify(S.issues)+" MORTS "+JSON.stringify(S.morts));o("LIENS "+S.agents.map(a=>a.nom+" "+JSON.stringify(a.rel)+" / "+a.griefs.map(g=>g.de+" "+g.x).join(" ; ")+" / sait "+a.connus.map(k=>k.de+" "+k.x)).join("\\n  "));
o("FAITS "+S.faits.map(f=>f.x+" ("+f.sus+")").join("\\n  "));o("AFFAIRES "+S.affaires.map(z=>z.x+" / "+z.fait+" / "+(z.clos||"ouverte")).join("\\n  "));o("PROJETS "+S.agents.map(a=>a.nom+" : "+projetDe(a)+" "+Math.round(a.argent)+" p. "+a.objets.join(", ")+" RDV "+(a.rdv?horloge(a.rdv.t)+" "+a.rdv.quoi:"")).join("\\n  "));
})().catch(e=>__out.push("ERREUR "+(e?.stack||JSON.stringify(e)))).finally(()=>{globalThis.__fini=1});`,ctx);
const t=setInterval(()=>{fs.writeFileSync(SORTIE+".en-cours",ctx.__out.join("\n"));if(ctx.__fini){clearInterval(t);fs.writeFileSync(SORTIE,ctx.__out.join("\n"));console.log("fini",SORTIE)}},200);
