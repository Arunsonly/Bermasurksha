const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),assert=require("node:assert/strict");
async function workerSuite(root,selected=[]){
 const results=[],cases=[];
 const t=(id,name,fn)=>cases.push({id,name,fn});
 function fixture(){
  const handlers={},entries=new Map(),writes=[],deleted=[],installed=[];let claims=0,networkCalls=0,network=async()=>({ok:true,type:"basic",clone(){return {...this}}});
  const cache={addAll:async list=>installed.push(...list),put:async(k,v)=>{writes.push(k);entries.set(k,v)}};
  const self={location:{origin:"https://test.invalid"},clients:{claim:async()=>{claims++}},addEventListener:(name,fn)=>{handlers[name]=fn}};
  const caches={open:async()=>cache,keys:async()=>["bima-shell-v1","bima-shell-v31","unrelated"],delete:async k=>{deleted.push(k);return true},match:async k=>entries.get(k)};
  const context=vm.createContext({self,caches,URL,Response:{error:()=>({error:true})},fetch:async req=>{networkCalls++;return network(req)}});
  const file=path.join(root,"sw.js");new vm.Script(fs.readFileSync(file,"utf8"),{filename:file}).runInContext(context);
  const version=vm.runInContext("CACHE",context);
  async function trigger(name,request){const waits=[];let response;handlers[name]({request,waitUntil:p=>waits.push(p),respondWith:p=>{response=p}});const value=await response;await Promise.all(waits);return {handled:response!==undefined,value}}
  return {entries,writes,deleted,installed,version,trigger,setNetwork:fn=>{network=fn},get claims(){return claims},get networkCalls(){return networkCalls},caches};
 }
 const request=(pathname="/app.js",over={})=>({url:"https://test.invalid"+pathname,method:"GET",mode:"same-origin",...over});
 t("X16","service worker installs full shell and removes obsolete app caches only",async()=>{const f=fixture();await f.trigger("install");assert(f.installed.includes("/")&&f.installed.includes("/app.js")&&f.installed.includes("/sw.js")===false);f.caches.keys=async()=>["bima-shell-obsolete",f.version,"unrelated"];await f.trigger("activate");assert.deepEqual(f.deleted,["bima-shell-obsolete"]);assert.equal(f.claims,1)});
 t("X17","service worker network-first, cache eligibility and ignored requests",async()=>{const f=fixture();assert.equal((await f.trigger("fetch",request())).handled,true);assert.deepEqual(f.writes,["/app.js"]);for(const req of [request("/app.js",{method:"POST"}),request("/app.js",{url:"https://other.invalid/app.js"}),request("/not-in-shell")])assert.equal((await f.trigger("fetch",req)).handled,false);assert.equal(f.networkCalls,1);f.setNetwork(async()=>({ok:false,type:"basic"}));assert.equal((await f.trigger("fetch",request())).value.ok,false);f.setNetwork(async()=>({ok:true,type:"opaque"}));assert.equal((await f.trigger("fetch",request())).value.type,"opaque");f.setNetwork(async()=>({ok:true,type:"basic",clone(){throw Error("must not cache navigation outside shell")}}));assert.equal((await f.trigger("fetch",request("/route",{mode:"navigate"}))).handled,true);assert.deepEqual(f.writes,["/app.js"])});
 t("X18","service worker offline cached file, navigation fallback and uncached error",async()=>{const f=fixture();const js={name:"cached-js"},home={name:"cached-home"};f.entries.set("/app.js",js);f.entries.set("/",home);f.setNetwork(async()=>{throw Error("offline")});assert.equal((await f.trigger("fetch",request())).value,js);assert.equal((await f.trigger("fetch",request("/other",{mode:"navigate"}))).value,home);assert.equal((await f.trigger("fetch",request("/admin.js"))).value.error,true);f.entries.delete("/");assert.equal((await f.trigger("fetch",request("/other",{mode:"navigate"}))).value.error,true)});
 for(const c of cases){if(selected.length&&!selected.includes(c.id))continue;const start=Date.now();try{await c.fn();results.push({id:c.id,name:c.name,status:"pass",ms:Date.now()-start})}catch(e){results.push({id:c.id,name:c.name,status:"fail",error:String(e.stack||e),ms:Date.now()-start})}}
 return results;
}
module.exports={workerSuite};
