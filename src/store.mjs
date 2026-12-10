import {mkdirSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
export function createStore(dir){
 mkdirSync(dir,{recursive:true,mode:0o700});
 const path=join(dir,"state.json");
 let state={workflows:[],runs:[]};
 try{state=JSON.parse(readFileSync(path,"utf8"));}catch(e){if(e.code!=="ENOENT")throw e;}
 function save(next){const tmp=path+"."+randomUUID();writeFileSync(tmp,JSON.stringify(next),{mode:0o600,flag:"wx"});renameSync(tmp,path);state=next;}
 return {
 listWorkflows:()=>structuredClone(state.workflows),
 listRuns:()=>structuredClone(state.runs),
 addWorkflow(name,workflow){if(typeof name!=="string"||!name.trim()||name.length>120||!Array.isArray(workflow?.nodes)||workflow.nodes.length>100)throw Error("Invalid workflow");if(state.workflows.length>=100)throw Error("Storage limit");const item={id:randomUUID(),name,workflow,createdAt:new Date().toISOString()};save({...state,workflows:[...state.workflows,item]});return structuredClone(item);},
 addRun(result){const item={id:randomUUID(),status:result.status,events:result.events,usage:Object.values(result.outputs??{}).filter(v=>v&&typeof v.provider==="string"&&v.usage).map(v=>({provider:v.provider,model:v.model,inputTokens:v.usage.inputTokens,outputTokens:v.usage.outputTokens})),createdAt:new Date().toISOString()};save({...state,runs:[item,...state.runs].slice(0,100)});return structuredClone(item);}
 };
}
