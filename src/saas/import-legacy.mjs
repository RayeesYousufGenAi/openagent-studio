import {readFile,stat} from "node:fs/promises";
import {randomUUID,createHash} from "node:crypto";
import {createSeal} from "../seal.mjs";
import {connectDatabase} from "./db.mjs";
import {pathToFileURL} from "node:url";
export async function importLegacy(pool,{path,key,userId,workspaceId,apply=false}){
 if((await stat(path)).size>8*1024*1024)throw Error("Source too large");
 const raw=await readFile(path,"utf8");if(Buffer.byteLength(raw)>8*1024*1024)throw Error("Source too large");
 const parsed=JSON.parse(raw),state=parsed.version===1?createSeal(key).decode(raw):parsed;
 if(!Array.isArray(state.workflows)||state.workflows.length>100)throw Error("Invalid workflows");
 const items=state.workflows.map(({name,workflow})=>{
 if(typeof name!=="string"||!name.trim()||name.length>120||!Array.isArray(workflow?.nodes)||workflow.nodes.length>100)throw Error("Invalid workflow");
 const nodes=new Map();for(const n of workflow.nodes){if(typeof n.id!=="string"||!n.id||nodes.has(n.id)||!["input","constant","collect","ai","approval"].includes(n.type)||!Array.isArray(n.dependsOn??[]))throw Error("Unsupported node");nodes.set(n.id,n);}
 const visiting=new Set(),done=new Set();function visit(id){if(done.has(id))return;if(visiting.has(id)||!nodes.has(id))throw Error("Invalid graph");visiting.add(id);for(const d of nodes.get(id).dependsOn??[])visit(d);visiting.delete(id);done.add(id);}for(const id of nodes.keys())visit(id);
 return {name,definition:workflow};});
 const digest=createHash("sha256").update(raw).digest("hex"),c=await pool.connect();
 try{await c.query("BEGIN");await c.query("SELECT id FROM workspaces WHERE id=$1 FOR UPDATE",[workspaceId]);const role=(await c.query("SELECT role FROM memberships WHERE workspace_id=$1 AND user_id=$2",[workspaceId,userId])).rows[0]?.role;if(role!=="owner")throw Error("Forbidden");
 const prior=await c.query("SELECT 1 FROM workspace_audit WHERE workspace_id=$1 AND action='legacy.import' AND target=$2",[workspaceId,digest]);if(prior.rowCount)throw Error("Already imported");
 if(apply){for(const item of items)await c.query("INSERT INTO workspace_workflows(workspace_id,id,name,definition) VALUES($1,$2,$3,$4::jsonb)",[workspaceId,randomUUID(),item.name,JSON.stringify(item.definition)]);await c.query("INSERT INTO workspace_audit(workspace_id,actor_id,action,target) VALUES($1,$2,'legacy.import',$3)",[workspaceId,userId,digest]);}
 await c.query(apply?"COMMIT":"ROLLBACK");return {mode:apply?"applied":"dry-run",workflows:items.length,excluded:["runs","jobs","schedules","approvals","interrupted","webhooks"]};
 }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const pool=await connectDatabase();try{console.log(await importLegacy(pool,{path:process.env.OPENAGENT_LEGACY_FILE,key:process.env.OPENAGENT_STORAGE_KEY,userId:process.env.OPENAGENT_IMPORT_USER,workspaceId:process.env.OPENAGENT_IMPORT_WORKSPACE,apply:process.env.OPENAGENT_CONFIRM_IMPORT==="yes"}));}finally{await pool.end();}}
