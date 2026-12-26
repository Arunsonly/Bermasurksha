/* Lightweight DOM/history model for deterministic logic tests, not a real browser. */
function testEnvironment(){
 const nodes=new Map(),listeners=new Map(),stack=[null];let pos=0,seq=0;
 const get=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:"",values:{},value:"",hidden:false,querySelector:()=>null,querySelectorAll:()=>[],reportValidity:()=>true,scrollIntoView(){},lastElementChild:{disabled:false},classList:{add(){},remove(){},toggle(){}}});return nodes.get(k)};
 const document={querySelector:get,querySelectorAll:()=>[],getElementById:()=>null,addEventListener(){},body:get("body")};
 const fire=(type,ev)=>{for(const f of listeners.get(type)||[])f(ev)};
 const history={get state(){return stack[pos]},replaceState(s){stack[pos]=s},pushState(s){stack.splice(pos+1);stack.push(s);pos++},go(n){const target=pos+n;if(target>=0&&target<stack.length){pos=target;fire("popstate",{state:stack[pos]})}},back(){this.go(-1)}};
 const window={addEventListener(t,f){if(!listeners.has(t))listeners.set(t,[]);listeners.get(t).push(f)},history,matchMedia:()=>({matches:false}),scrollTo(){}};
 const storage=new Map(),localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 class FormDataMock{constructor(f){this.v=f?.values||{}}get(k){return this.v[k]??null}*[Symbol.iterator](){yield* Object.entries(this.v)}}
 const alerts=[];return {document,window,navigator:{},setInterval:()=>0,setTimeout:()=>0,clearInterval(){},clearTimeout(){},localStorage,FormData:FormDataMock,alert:m=>alerts.push(m),confirm:()=>true,crypto:{randomUUID:()=> "00000000-0000-0000-0000-"+String(++seq).padStart(12,"0")},structuredClone:x=>x===undefined?undefined:JSON.parse(JSON.stringify(x)),TextEncoder:class{encode(s){return {length:[...s].reduce((n,c)=>{const v=c.codePointAt(0);return n+(v<128?1:v<2048?2:v<65536?3:4)},0)}}}}
}
