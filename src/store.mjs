import {createSeal} from "./seal.mjs";
import {mkdirSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
export function createStore(dir,key=process.env.OPENAGENT_STORAGE_KEY){
 const seal=key?createSeal(key):null;
 mkdirSync(dir,{recursive:true,mode:0o700});
 const path=join(dir,"state.json");
 let state={workflows:[],runs:[]};
 let migrate=false;
 try{const raw=readFileSync(path,"utf8"),parsed=JSON.parse(raw);if(parsed.version===1){if(!seal)throw Error("Encrypted state requires storage key");state=seal.decode(raw);}else{state=parsed;migrate=Boolean(seal);}if(!Array.isArray(state.workflows)||!Array.isArray(state.runs))throw Error("Invalid state");}catch(e){if(e.code!=="ENOENT")throw e;}
 function save(next){const tmp=path+"."+randomUUID();writeFileSync(tmp,seal?seal.encode(next):JSON.stringify(next),{mode:0o600,flag:"wx",flush:true});renameSync(tmp,path);state=next;}
 if(migrate)save(state);
 const makeJob=(workflowId,input,source)=>({id:randomUUID(),workflowId,input,source,status:"queued",createdAt:Date.now()});
 const appendJobs=(jobs,added)=>{const next=[...jobs,...added];if(next.length>100)throw Error("Job queue full");return next;};
 return {
 finalizeExecution(workflow,input,result,{jobId,approvalId}={}){
 const jobs=state.jobs??[],interrupted=state.interrupted??[];
 if(jobId&&!jobs.some(j=>j.id===jobId&&j.status==="running"))throw Error("Job not running");
 if(approvalId&&!interrupted.some(a=>a.id===approvalId))throw Error("Approval not interrupted");
 let next={...state,jobs:jobs.filter(j=>j.id!==jobId),interrupted:interrupted.filter(a=>a.id!==approvalId)};
 if(result.status==="paused"){
 const pending=state.approvals??[];if(pending.length>=20)throw Error("Approval queue full");
 const item={id:randomUUID(),createdAt:new Date().toISOString(),workflow,input,result};
 if(Buffer.byteLength(JSON.stringify(item))>1048576)throw Error("Checkpoint too large");
 next.approvals=[...pending,item];save(next);return item.id;
 }
 const item={id:randomUUID(),status:result.status,events:result.events,usage:Object.values(result.outputs??{}).filter(v=>v&&typeof v.provider==="string"&&v.usage).map(v=>({provider:v.provider,model:v.model,inputTokens:v.usage.inputTokens,outputTokens:v.usage.outputTokens})),createdAt:new Date().toISOString()};
 next.runs=[item,...state.runs].slice(0,100);save(next);
 },
 claimWebhook(signature,now=Date.now()){if(!/^[a-f0-9]{64}$/.test(signature))throw Error("Invalid signature");const seen=(state.webhooks??[]).filter(x=>x.expires>now);if(seen.some(x=>x.signature===signature))return false;if(seen.length>=10000)throw Error("Replay cache full");save({...state,webhooks:[...seen,{signature,expires:now+600001}]});return true;},
 resolveJob(id,decision){const jobs=state.jobs??[],j=jobs.find(j=>j.id===id&&j.status==="uncertain");if(!j)return false;save({...state,jobs:decision==="retry"?jobs.map(x=>x.id===id?{...x,status:"queued"}:x):jobs.filter(x=>x.id!==id)});return true;},
 markUncertain(id){save({...state,jobs:(state.jobs??[]).map(j=>j.id===id?{...j,status:"uncertain"}:j)});},
 resolveInterrupted(id,decision){const items=state.interrupted??[],a=items.find(x=>x.id===id);if(!a)return false;const pending=state.approvals??[];if(decision==="retry"&&pending.length>=20)throw Error("Approval queue full");save({...state,interrupted:items.filter(x=>x.id!==id),approvals:decision==="retry"?[...pending,{...a,id:randomUUID()}]:pending});return true;},
 listJobs:()=>structuredClone((state.jobs??[]).map(({id,workflowId,source,status,createdAt})=>({id,workflowId,source,status,createdAt}))),
 claimJob(sources=["schedule","webhook"]){const jobs=state.jobs??[],job=jobs.find(j=>j.status==="queued"&&sources.includes(j.source));if(!job)return null;save({...state,jobs:jobs.map(j=>j.id===job.id?{...j,status:"running"}:j)});return structuredClone(job);},
 finishJob(id){save({...state,jobs:(state.jobs??[]).filter(j=>j.id!==id)});},
 recoverJobs(){save({...state,jobs:(state.jobs??[]).map(j=>j.status==="running"?{...j,status:"uncertain"}:j)});},
 enqueueWebhook(signature,workflowId,input,now=Date.now()){if(!state.workflows.some(w=>w.id===workflowId))throw Error("Unknown workflow");const seen=(state.webhooks??[]).filter(x=>x.expires>now);if(seen.some(x=>x.signature===signature))return null;if(seen.length>=10000)throw Error("Replay cache full");const job=makeJob(workflowId,input,"webhook");save({...state,webhooks:[...seen,{signature,expires:now+600001}],jobs:appendJobs(state.jobs??[],[job])});return job.id;},
 listSchedules:()=>structuredClone(state.schedules??[]),
 addSchedule(workflowId,intervalMs,now=Date.now()){if(!state.workflows.some(w=>w.id===workflowId)||!Number.isSafeInteger(intervalMs)||intervalMs<60000||intervalMs>2592000000)throw Error("Invalid schedule");const schedules=state.schedules??[];if(schedules.length>=20)throw Error("Schedule limit");const item={id:randomUUID(),workflowId,intervalMs,nextAt:now+intervalMs};save({...state,schedules:[...schedules,item]});return item;},
 removeSchedule(id){save({...state,schedules:(state.schedules??[]).filter(s=>s.id!==id)});},
 claimDueSchedules(now){const schedules=state.schedules??[],due=schedules.filter(s=>s.nextAt<=now);if(due.length)save({...state,jobs:appendJobs(state.jobs??[],due.map(s=>makeJob(s.workflowId,{},"schedule"))),schedules:schedules.map(s=>s.nextAt<=now?{...s,nextAt:now+s.intervalMs}:s)});return structuredClone(due);},
 listInterrupted:()=>structuredClone(state.interrupted??[]),
 finishInterrupted(id){save({...state,interrupted:(state.interrupted??[]).filter(a=>a.id!==id)});},
 listApprovals:()=>structuredClone((state.approvals??[]).map(({id,createdAt,result})=>({id,createdAt,node:result.approvalNode,outputs:result.outputs}))),
 addApproval(workflow,input,result){const pending=state.approvals??[];if(pending.length>=20)throw Error("Approval queue full");const item={id:randomUUID(),createdAt:new Date().toISOString(),workflow,input,result};if(Buffer.byteLength(JSON.stringify(item))>1048576)throw Error("Checkpoint too large");save({...state,approvals:[...pending,item]});return item.id;},
 takeApproval(id){const pending=state.approvals??[],item=pending.find(a=>a.id===id);if(!item)return null;save({...state,approvals:pending.filter(a=>a.id!==id),interrupted:[...(state.interrupted??[]),item]});return structuredClone(item);},
 listWorkflows:()=>structuredClone(state.workflows),
 listRuns:()=>structuredClone(state.runs),
 addWorkflow(name,workflow){if(typeof name!=="string"||!name.trim()||name.length>120||!Array.isArray(workflow?.nodes)||workflow.nodes.length>100)throw Error("Invalid workflow");if(state.workflows.length>=100)throw Error("Storage limit");const item={id:randomUUID(),name,workflow,createdAt:new Date().toISOString()};save({...state,workflows:[...state.workflows,item]});return structuredClone(item);},
 addRun(result){const item={id:randomUUID(),status:result.status,events:result.events,usage:Object.values(result.outputs??{}).filter(v=>v&&typeof v.provider==="string"&&v.usage).map(v=>({provider:v.provider,model:v.model,inputTokens:v.usage.inputTokens,outputTokens:v.usage.outputTokens})),createdAt:new Date().toISOString()};save({...state,runs:[item,...state.runs].slice(0,100)});return structuredClone(item);}
 };
}
