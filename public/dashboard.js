const el=id=>document.getElementById(id);
async function api(path,body){const r=await fetch(path,{method:body===undefined?"GET":"POST",headers:{authorization:"Bearer "+el("token").value,"content-type":"application/json"},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok)throw Error("Request failed: "+r.status);return r.json();}
async function refresh(){el("workflows").textContent=JSON.stringify(await api("/v1/workflows"),null,2);el("runs").textContent=JSON.stringify(await api("/v1/runs"),null,2);}
function action(fn){return async()=>{try{await fn();el("status").textContent="Done";}catch(e){el("status").textContent=e.message;}};}
el("refresh").onclick=action(refresh);
el("save").onclick=action(async()=>{await api("/v1/workflows",{name:el("name").value,workflow:JSON.parse(el("definition").value)});await refresh();});
el("run").onclick=action(async()=>{await api("/v1/run",{workflow:JSON.parse(el("definition").value)});await refresh();});
