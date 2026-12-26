const fs=require("node:fs"),path=require("node:path"),{run}=require("./run-core.cjs");
const mutants=[
 {name:"permit approved lead deletion",file:"app.js",id:"U06",from:'if(l.approved)return alert("Approved leads cannot be deleted. Contact Admin.");',to:"if(false)return;"},
 {name:"allow same mobile/vehicle",file:"app.js",id:"B05",from:"if(hits.some(l=>sameVehicleMobile(l,p)))",to:"if(false)"},
 {name:"ignore stale owner approval",file:"app.js",id:"D09",from:"if(!l||requestTargetSignature(l)!==r.targetSignature)",to:"if(!l)"},
 {name:"allow agent commission write",file:"commission.js",id:"B07",from:'if(role!=="admin")return false;let r=renewalEvents()',to:"if(false)return false;let r=renewalEvents()"},
 {name:"disable revision protection",file:"local-data.js",id:"A13",from:"(revision.result?.value||0)!==previewRevision",to:"false"}
];
async function main(){const results=[];for(const m of mutants){const baseline=await run([m.id]);if(!baseline.length||baseline.some(x=>x.status!=="pass")){results.push({name:m.name,status:"baseline-failed"});continue}try{const mutated=await run([m.id],m);results.push({name:m.name,status:mutated.some(x=>x.status==="fail")?"killed":"survived"})}catch(e){results.push({name:m.name,status:"not-run",error:String(e)})}}fs.mkdirSync(path.join(__dirname,"artifacts"),{recursive:true});fs.writeFileSync(path.join(__dirname,"artifacts","mutations.json"),JSON.stringify(results,null,2));console.table(results);if(results.some(x=>x.status!=="killed"))process.exitCode=1}main().catch(e=>{console.error(e);process.exitCode=1});
