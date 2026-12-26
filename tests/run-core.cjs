const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),scripts=["pwa.js","local-data.js","admin.js","report-pdf.js","commission.js","grouped-pdf.js","admin-overview.js","payroll.js","app.js"];
const environment=fs.readFileSync(path.join(__dirname,"environment.js"),"utf8");
const suite=fs.readFileSync(path.join(__dirname,"core-suite.js"),"utf8");
async function run(selected=[],mutate=null){
 const context=vm.createContext({...new Function(environment+";return testEnvironment()")(),console,Blob,TextEncoder,structuredClone});
 for(const file of scripts){let source=fs.readFileSync(path.join(root,file),"utf8");if(mutate&&mutate.file===file){if(!source.includes(mutate.from))throw Error("Mutation anchor missing: "+mutate.name);source=source.replace(mutate.from,mutate.to)}
 if(file==="app.js"){if(!source.includes("void bootPreview();"))throw Error("App boot anchor changed");source=source.replace("void bootPreview();","rebuildReportIndex();login();")}
 new vm.Script(source,{filename:path.join(root,file)}).runInContext(context)}
 new vm.Script(suite,{filename:path.join(__dirname,"core-suite.js")}).runInContext(context);const appResults=await vm.runInContext("runCoreSuite("+JSON.stringify(selected)+")",context);return [...appResults,...await require("./service-worker.cjs").workerSuite(root,selected)]
}
async function main(){const results=await run(process.argv.slice(2));const folder=path.join(__dirname,"artifacts");fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,"core.json"),JSON.stringify(results,null,2));for(const r of results)console.log(r.status.toUpperCase(),r.id,r.name,r.metrics?JSON.stringify(r.metrics):"",r.error||"");console.log(results.filter(r=>r.status==="pass").length+"/"+results.length+" logic tests passed");if(!results.length||results.some(r=>r.status!=="pass"))process.exitCode=1}
if(require.main===module)main().catch(err=>{console.error(err);process.exitCode=1});module.exports={run,scripts,root};
