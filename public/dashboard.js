const el=id=>document.getElementById(id);
async function api(path,body){const r=await fetch(path,{method:body===undefined?"GET":"POST",headers:{authorization:"Bearer "+el("token").value,"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error("Request failed: "+r.status);return r.json();}
async function refresh(){await refreshApprovals();await refreshSchedules();const catalog=await api("/v1/templates");el("catalog").replaceChildren(...catalog.map((w,i)=>new Option(w.name+" · Rayees Yousuf",String(i))));const usage=await api("/v1/usage");el("usage").textContent=JSON.stringify(usage,null,2);renderUsage(usage);const saved=await api("/v1/workflows");el("workflows").textContent=JSON.stringify(saved.map(({id,name,branding})=>({id,name,branding})),null,2);savedCache=saved;filterWorkflows();const runs=await api("/v1/runs");el("runs").textContent=JSON.stringify(runs,null,2);el("metricWorkflows").textContent=saved.length;el("metricRuns").textContent=runs.length;}
let busy=false;
function action(fn){return async(event)=>{if(busy)return;busy=true;const button=event?.currentTarget;const wasDisabled=button?.disabled;if(button)button.disabled=true;el("status").textContent="Working…";el("status").setAttribute("aria-busy","true");try{await fn();el("status").textContent="Done";}catch(e){el("status").textContent=e.message;}finally{busy=false;if(button)button.disabled=wasDisabled;el("status").setAttribute("aria-busy","false");}};}
el("refresh").onclick=action(refresh);
el("save").onclick=action(async()=>{await api("/v1/workflows",{name:el("name").value,workflow:JSON.parse(el("definition").value)});await refresh();});
el("run").onclick=action(async()=>{const result=await api("/v1/run",{workflow:JSON.parse(el("definition").value)});await refresh();if(result.status==="paused")return;if(result.status!=="completed")throw Error("Execution failed at "+result.failedNode);});

let nodes=[{id:"a",type:"input",x:30,y:30}],selected=null;
let undoStack=[],redoStack=[],lastSnapshot=null;
function snapshot(){return JSON.stringify({nodes,selected});}
function restore(value){const s=JSON.parse(value);nodes=s.nodes;selected=s.selected;lastSnapshot=value;render();}

const graph=el("graph"),edges=el("edges");
function render(){
 const current=snapshot();if(lastSnapshot!==null&&JSON.stringify(JSON.parse(current).nodes)!==JSON.stringify(JSON.parse(lastSnapshot).nodes)){undoStack.push(lastSnapshot);if(undoStack.length>100)undoStack.shift();redoStack=[];}lastSnapshot=current;

 el("definition").value=JSON.stringify({nodes},null,2);
 graph.querySelectorAll(".node").forEach(n=>n.remove());edges.replaceChildren();
 for(const n of nodes){
 for(const d of n.dependsOn??[]){const source=nodes.find(v=>v.id===d);if(!source)continue;const line=document.createElementNS("http://www.w3.org/2000/svg","line");for(const [k,v] of Object.entries({x1:source.x+65,y1:source.y+27,x2:n.x+65,y2:n.y+27,stroke:"#a5b4fc","stroke-width":3}))line.setAttribute(k,v);edges.append(line);}
 const b=document.createElement("button");b.className="node"+(selected===n.id?" selected":"");b.textContent=n.type+" · "+n.id.slice(0,8);b.style.left=n.x+"px";b.style.top=n.y+"px";b.draggable=true;b.onclick=()=>{selected=n.id;render();};b.ondragstart=e=>{e.dataTransfer.setData("text/plain",n.id);e.dataTransfer.effectAllowed="move";};graph.append(b);
 }
 const n=nodes.find(v=>v.id===selected);el("selected").textContent=n?n.type+" / "+n.id:"No selection";el("deps").replaceChildren();for(const v of nodes.filter(v=>v.id!==selected)){const o=new Option(v.type+" / "+v.id,v.id);o.selected=Boolean(n?.dependsOn?.includes(v.id));el("deps").append(o);}el("config").value=JSON.stringify(["ai","integration"].includes(n?.type)?n.config??{}:n?.config?.value??null);el("apply").disabled=!n;el("remove").disabled=!n;
}
graph.ondragover=e=>e.preventDefault();graph.ondrop=e=>{e.preventDefault();const n=nodes.find(v=>v.id===e.dataTransfer.getData("text/plain"));if(!n)return;const r=graph.getBoundingClientRect(),scale=graph.offsetWidth/r.width;n.x=Math.max(0,Math.min(870,(e.clientX-r.left)*scale-65));n.y=Math.max(0,Math.min(645,(e.clientY-r.top)*scale-27));render();};
el("add").onclick=()=>{if(nodes.length>=100)return;const id=crypto.randomUUID();nodes.push({id,type:el("kind").value,x:30+(nodes.length%5)*170,y:30+(Math.floor(nodes.length/5)%8)*80});selected=id;render();};
el("template").onclick=()=>{if(!confirm("Replace current draft?"))return;nodes=[{id:"input",type:"input",x:30,y:100},{id:"policy",type:"constant",config:{value:"Review required"},x:30,y:220},{id:"collect",type:"collect",dependsOn:["input","policy"],x:350,y:160}];selected=null;render();};
el("apply").onclick=()=>{const n=nodes.find(v=>v.id===selected);if(!n)return;try{const deps=Array.from(el("deps").selectedOptions,o=>o.value);const config=n.type==="constant"?{value:JSON.parse(el("config").value)}:["ai","integration"].includes(n.type)?JSON.parse(el("config").value):{};const reaches=(id,seen=new Set())=>{if(id===n.id)return true;if(seen.has(id))return false;seen.add(id);return (nodes.find(v=>v.id===id)?.dependsOn??[]).some(d=>reaches(d,seen));};if(deps.some(d=>reaches(d)))throw Error("Connection would create a cycle");n.dependsOn=deps;n.config=config;render();}catch(e){el("status").textContent=e.message;}};
el("remove").onclick=()=>{nodes=nodes.filter(n=>n.id!==selected);for(const n of nodes)n.dependsOn=(n.dependsOn??[]).filter(d=>d!==selected);selected=null;render();};render();

el("load").onclick=action(async()=>{const saved=await api("/v1/workflows");const w=saved.find(w=>w.id===el("saved").value);if(!w)throw Error("Select a workflow");if(!confirm("Replace current draft?"))return;nodes=w.workflow.nodes.map((n,i)=>({...n,x:Number.isFinite(n.x)?n.x:30+(i%5)*170,y:Number.isFinite(n.y)?n.y:30+Math.floor(i/5)*80}));selected=null;el("name").value=w.name;render();});

el("useTemplate").onclick=action(async()=>{const catalog=await api("/v1/templates");const w=catalog[Number(el("catalog").value)];if(!w)throw Error("Select a template");if(!confirm("Replace current draft?"))return;nodes=structuredClone(w.workflow.nodes);selected=null;el("name").value=w.name;render();});

async function refreshApprovals(){const items=await api("/v1/approvals");el("metricApprovals").textContent=items.length;el("approvals").replaceChildren();for(const item of items){const panel=document.createElement("section"),label=document.createElement("p"),preview=document.createElement("pre");label.textContent="Approval: "+item.node+" · "+item.createdAt;preview.textContent=JSON.stringify(item.outputs,null,2);panel.append(label,preview);for(const decision of ["approve","reject"]){const b=document.createElement("button");b.textContent=decision;b.onclick=action(async()=>{if(!confirm("Confirm "+decision+"?"))return;b.disabled=true;try{const result=await api("/v1/approvals/decide",{id:item.id,decision});await refresh();if(result.status==="failed")throw Error("Resumed workflow failed");}finally{b.disabled=false;}});panel.append(b);}el("approvals").append(panel);}}

async function refreshSchedules(){const workflows=await api("/v1/workflows");el("scheduleWorkflow").replaceChildren(...workflows.map(w=>new Option(w.name,w.id)));el("jobs").replaceChildren();const jobs=await api("/v1/jobs");el("metricJobs").textContent=jobs.length;for(const j of jobs)appendRecovery(j,"jobs");for(const j of await api("/v1/interrupted"))appendRecovery({...j,status:"uncertain"},"interrupted");el("schedules").replaceChildren();for(const s of await api("/v1/schedules")){const p=document.createElement("p"),b=document.createElement("button");p.textContent=(workflows.find(w=>w.id===s.workflowId)?.name??s.workflowId)+" · "+new Date(s.nextAt).toLocaleString()+" ";b.textContent="Remove";b.onclick=action(async()=>{await api("/v1/schedules/remove",{id:s.id});await refreshSchedules();});p.append(b);el("schedules").append(p);}}
el("scheduleAdd").onclick=action(async()=>{await api("/v1/schedules",{workflowId:el("scheduleWorkflow").value,intervalMs:Number(el("minutes").value)*60000});await refreshSchedules();});

function appendRecovery(j,kind){const p=document.createElement("p");p.textContent=kind+" "+j.id+" · "+j.status+" ";if(j.status==="uncertain")for(const decision of ["retry","discard"]){const b=document.createElement("button");b.textContent=decision;b.onclick=action(async()=>{if(!confirm(decision+"? Retry may repeat external calls or charges."))return;await api("/v1/"+kind+"/resolve",{id:j.id,decision,confirm:true});await refresh();});p.append(b);}el("jobs").append(p);}

function setTheme(theme){document.documentElement.dataset.theme=theme;el("theme").textContent=theme==="dark"?"Light mode":"Dark mode";el("theme").setAttribute("aria-pressed",String(theme==="light"));try{localStorage.setItem("openagent-theme",theme);}catch{}}
let preference;try{preference=localStorage.getItem("openagent-theme");}catch{}
setTheme(preference==="light"||preference==="dark"?preference:matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");
el("theme").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");

const controls=document.createElement("div");controls.className="toolbar";controls.style.margin="10px 0";el("canvas").before(controls);
function control(label,fn){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;controls.append(b);return b;}
let zoom=1;const zoomLabel=document.createElement("span");
function setZoom(value){zoom=Math.max(.5,Math.min(1.5,value));graph.style.zoom=String(zoom);zoomLabel.textContent=Math.round(zoom*100)+"%";}
control("−",()=>setZoom(zoom-.1));controls.append(zoomLabel);control("+",()=>setZoom(zoom+.1));control("Reset view",()=>{setZoom(1);el("canvas").scrollTo(0,0);});setZoom(1);
control("Undo",()=>{if(!undoStack.length)return;redoStack.push(snapshot());restore(undoStack.pop());});
control("Redo",()=>{if(!redoStack.length)return;undoStack.push(snapshot());restore(redoStack.pop());});
control("Auto layout",()=>{const depth=new Map(),visiting=new Set();function level(n){if(depth.has(n.id))return depth.get(n.id);if(visiting.has(n.id))return 0;visiting.add(n.id);const d=Math.max(0,...(n.dependsOn??[]).map(id=>{const p=nodes.find(x=>x.id===id);return p?level(p)+1:0;}));visiting.delete(n.id);depth.set(n.id,d);return d;}const rows=new Map();for(const n of nodes){const d=level(n),i=rows.get(d)??0;rows.set(d,i+1);n.x=30+(d%5)*170;n.y=30+((i+Math.floor(d/5)*4)%8)*80;}render();});
const canvas=el("canvas");let pan=null;
canvas.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.button!==0||e.target.closest(".node"))return;pan={x:e.clientX,y:e.clientY,left:canvas.scrollLeft,top:canvas.scrollTop};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener("pointermove",e=>{if(pan){canvas.scrollLeft=pan.left+pan.x-e.clientX;canvas.scrollTop=pan.top+pan.y-e.clientY;}});
for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,()=>pan=null);
let touch=null;graph.addEventListener("pointerdown",e=>{const b=e.target.closest(".node");if(e.pointerType!=="touch"||!b)return;const n=nodes[Array.from(graph.querySelectorAll(".node")).indexOf(b)];if(!n)return;touch={n,b,x:e.clientX,y:e.clientY,nx:n.x,ny:n.y};b.setPointerCapture(e.pointerId);});
graph.addEventListener("pointermove",e=>{if(!touch)return;const t=touch;t.n.x=Math.max(0,Math.min(870,t.nx+(e.clientX-t.x)/zoom));t.n.y=Math.max(0,Math.min(645,t.ny+(e.clientY-t.y)/zoom));t.b.style.left=t.n.x+"px";t.b.style.top=t.n.y+"px";});
for(const event of ["pointerup","pointercancel"])graph.addEventListener(event,()=>{if(touch){selected=touch.n.id;touch=null;render();}});
const touchStyle=document.createElement("style");touchStyle.textContent=".node{touch-action:none}";document.head.append(touchStyle);

let savedCache=[];
const search=document.createElement("input");search.id="workflowSearch";search.type="search";search.placeholder="Search saved workflows";search.setAttribute("aria-label","Search saved workflows");el("saved").before(search);
function filterWorkflows(){const q=search.value.trim().toLowerCase(),previous=el("saved").value;const matches=savedCache.filter(w=>w.name.toLowerCase().includes(q));el("saved").replaceChildren(...matches.map(w=>new Option(w.name,w.id)));if(matches.some(w=>w.id===previous))el("saved").value=previous;el("load").disabled=!matches.length;}
search.addEventListener("input",filterWorkflows);
const usageSummary=document.createElement("div");usageSummary.id="usageSummary";el("usage").before(usageSummary);
function renderUsage(usage){usageSummary.replaceChildren();const caption=document.createElement("p");caption.textContent="Retained runs: "+usage.runs;usageSummary.append(caption);const entries=Object.entries(usage.providers??{});if(!entries.length){const p=document.createElement("p");p.textContent="No recorded AI usage yet.";usageSummary.append(p);}for(const [provider,u] of entries){const row=document.createElement("p");row.textContent=provider+" · "+u.calls+" calls · "+u.inputTokens+" input / "+u.outputTokens+" output tokens · "+u.unknown+" unknown token fields";const bar=document.createElement("meter");bar.min=0;bar.max=Math.max(1,...entries.map(([,v])=>v.calls));bar.value=u.calls;bar.setAttribute("aria-label",provider+" recorded calls");row.append(document.createElement("br"),bar);usageSummary.append(row);}}

const exportAgent=document.createElement("button");exportAgent.textContent="Export branded agent";exportAgent.type="button";el("definition").after(exportAgent);exportAgent.onclick=()=>{try{const workflow=JSON.parse(el("definition").value);const url=URL.createObjectURL(new Blob([JSON.stringify({name:el("name").value,workflow,branding:{platform:"OpenAgent Studio",platformCreator:"Rayees Yousuf",creatorUrl:"https://github.com/RayeesYousufGenAi"}},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="openagent-workflow.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{el("status").textContent="Invalid workflow definition";}};
