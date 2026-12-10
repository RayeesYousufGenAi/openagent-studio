const el=id=>document.getElementById(id);
async function api(path,body){const r=await fetch(path,{method:body===undefined?"GET":"POST",headers:{authorization:"Bearer "+el("token").value,"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error("Request failed: "+r.status);return r.json();}
async function refresh(){await refreshApprovals();const catalog=await api("/v1/templates");el("catalog").replaceChildren(...catalog.map((w,i)=>new Option(w.name,String(i))));el("usage").textContent=JSON.stringify(await api("/v1/usage"),null,2);const saved=await api("/v1/workflows");el("workflows").textContent=JSON.stringify(saved.map(({id,name})=>({id,name})),null,2);el("saved").replaceChildren(...saved.map(w=>new Option(w.name,w.id)));el("runs").textContent=JSON.stringify(await api("/v1/runs"),null,2);}
function action(fn){return async()=>{try{await fn();el("status").textContent="Done";}catch(e){el("status").textContent=e.message;}};}
el("refresh").onclick=action(refresh);
el("save").onclick=action(async()=>{await api("/v1/workflows",{name:el("name").value,workflow:JSON.parse(el("definition").value)});await refresh();});
el("run").onclick=action(async()=>{const result=await api("/v1/run",{workflow:JSON.parse(el("definition").value)});await refresh();if(result.status==="paused")return;if(result.status!=="completed")throw Error("Execution failed at "+result.failedNode);});

let nodes=[{id:"a",type:"input",x:30,y:30}],selected=null;
const graph=el("graph"),edges=el("edges");
function render(){
 el("definition").value=JSON.stringify({nodes},null,2);
 graph.querySelectorAll(".node").forEach(n=>n.remove());edges.replaceChildren();
 for(const n of nodes){
 for(const d of n.dependsOn??[]){const source=nodes.find(v=>v.id===d);if(!source)continue;const line=document.createElementNS("http://www.w3.org/2000/svg","line");for(const [k,v] of Object.entries({x1:source.x+65,y1:source.y+27,x2:n.x+65,y2:n.y+27,stroke:"#a5b4fc","stroke-width":3}))line.setAttribute(k,v);edges.append(line);}
 const b=document.createElement("button");b.className="node"+(selected===n.id?" selected":"");b.textContent=n.type+" · "+n.id.slice(0,8);b.style.left=n.x+"px";b.style.top=n.y+"px";b.draggable=true;b.onclick=()=>{selected=n.id;render();};b.ondragstart=e=>{e.dataTransfer.setData("text/plain",n.id);e.dataTransfer.effectAllowed="move";};graph.append(b);
 }
 const n=nodes.find(v=>v.id===selected);el("selected").textContent=n?n.type+" / "+n.id:"No selection";el("deps").replaceChildren();for(const v of nodes.filter(v=>v.id!==selected)){const o=new Option(v.type+" / "+v.id,v.id);o.selected=Boolean(n?.dependsOn?.includes(v.id));el("deps").append(o);}el("config").value=JSON.stringify(n?.type==="ai"?n.config??{}:n?.config?.value??null);el("apply").disabled=!n;el("remove").disabled=!n;
}
graph.ondragover=e=>e.preventDefault();graph.ondrop=e=>{e.preventDefault();const n=nodes.find(v=>v.id===e.dataTransfer.getData("text/plain"));if(!n)return;const r=graph.getBoundingClientRect();n.x=Math.max(0,Math.min(870,e.clientX-r.left-65));n.y=Math.max(0,Math.min(645,e.clientY-r.top-27));render();};
el("add").onclick=()=>{if(nodes.length>=100)return;const id=crypto.randomUUID();nodes.push({id,type:el("kind").value,x:30+(nodes.length%5)*170,y:30+(Math.floor(nodes.length/5)%8)*80});selected=id;render();};
el("template").onclick=()=>{if(!confirm("Replace current draft?"))return;nodes=[{id:"input",type:"input",x:30,y:100},{id:"policy",type:"constant",config:{value:"Review required"},x:30,y:220},{id:"collect",type:"collect",dependsOn:["input","policy"],x:350,y:160}];selected=null;render();};
el("apply").onclick=()=>{const n=nodes.find(v=>v.id===selected);if(!n)return;try{const deps=Array.from(el("deps").selectedOptions,o=>o.value);const config=n.type==="constant"?{value:JSON.parse(el("config").value)}:n.type==="ai"?JSON.parse(el("config").value):{};const reaches=(id,seen=new Set())=>{if(id===n.id)return true;if(seen.has(id))return false;seen.add(id);return (nodes.find(v=>v.id===id)?.dependsOn??[]).some(d=>reaches(d,seen));};if(deps.some(d=>reaches(d)))throw Error("Connection would create a cycle");n.dependsOn=deps;n.config=config;render();}catch(e){el("status").textContent=e.message;}};
el("remove").onclick=()=>{nodes=nodes.filter(n=>n.id!==selected);for(const n of nodes)n.dependsOn=(n.dependsOn??[]).filter(d=>d!==selected);selected=null;render();};render();

el("load").onclick=action(async()=>{const saved=await api("/v1/workflows");const w=saved.find(w=>w.id===el("saved").value);if(!w)throw Error("Select a workflow");if(!confirm("Replace current draft?"))return;nodes=w.workflow.nodes.map((n,i)=>({...n,x:Number.isFinite(n.x)?n.x:30+(i%5)*170,y:Number.isFinite(n.y)?n.y:30+Math.floor(i/5)*80}));selected=null;el("name").value=w.name;render();});

el("useTemplate").onclick=action(async()=>{const catalog=await api("/v1/templates");const w=catalog[Number(el("catalog").value)];if(!w)throw Error("Select a template");if(!confirm("Replace current draft?"))return;nodes=structuredClone(w.workflow.nodes);selected=null;el("name").value=w.name;render();});

async function refreshApprovals(){const items=await api("/v1/approvals");el("approvals").replaceChildren();for(const item of items){const panel=document.createElement("section"),label=document.createElement("p"),preview=document.createElement("pre");label.textContent="Approval: "+item.node+" · "+item.createdAt;preview.textContent=JSON.stringify(item.outputs,null,2);panel.append(label,preview);for(const decision of ["approve","reject"]){const b=document.createElement("button");b.textContent=decision;b.onclick=action(async()=>{if(!confirm("Confirm "+decision+"?"))return;b.disabled=true;try{const result=await api("/v1/approvals/decide",{id:item.id,decision});await refresh();if(result.status==="failed")throw Error("Resumed workflow failed");}finally{b.disabled=false;}});panel.append(b);}el("approvals").append(panel);}}
