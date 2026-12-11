import {writeIntent,loadWriteApproval,executeApprovedWrite} from "./approved-write.mjs";
import {reserveRun} from "./entitlements.mjs";
import {randomUUID,createHmac} from "node:crypto";
import {createSeal} from "../seal.mjs";
import {validateAutomation} from "./automation-policy.mjs";
import {refreshGoogle} from "./google-tokens.mjs";
import {createIntegrations} from "./integrations.mjs";
import {createAI} from "../ai.mjs";
import {runWorkflow,builtinHandlers} from "../engine.mjs";
import {summarizeUsage} from "../usage.mjs";
const keys={openai:"OPENAI_API_KEY",deepseek:"DEEPSEEK_API_KEY",anthropic:"ANTHROPIC_API_KEY",gemini:"GEMINI_API_KEY",github:"GITHUB_TOKEN",google:"GOOGLE_TOKEN",shopify:"SHOPIFY_CREDENTIAL"};
const deny=()=>{throw Error("Forbidden");};
export function execution(pool,{key,fetcher=fetch,oauthConfig,simulateWrites=false}={}){
 if(key!==undefined)createSeal(key);
 function seal(id,provider){if(!key)throw Error("Credential storage disabled");return createSeal(createHmac("sha256",Buffer.from(key,"hex")).update(id+":"+provider).digest("hex"));}
 async function tx(fn){const c=await pool.connect();try{await c.query("BEGIN");const result=await fn(c);await c.query("COMMIT");return result;}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}}
 async function authorize(c,user,id,roles){await c.query("SELECT id FROM workspaces WHERE id=$1 FOR UPDATE",[id]);const q=await c.query("SELECT role FROM memberships WHERE workspace_id=$1 AND user_id=$2",[id,user]);if(!roles.includes(q.rows[0]?.role))deny();}
 const readers=["owner","admin","editor","viewer"],writers=readers.slice(0,3),managers=readers.slice(0,2);
 return {
 credentials(user,id){return tx(async c=>{await authorize(c,user,id,managers);return (await c.query("SELECT provider FROM workspace_credentials WHERE workspace_id=$1",[id])).rows;});},
 setCredential(user,id,provider,secret){return tx(async c=>{await authorize(c,user,id,managers);if(!Object.hasOwn(keys,provider)||typeof secret!=="string"||!secret.trim()||secret.length>4096||/[\r\n]/.test(secret))throw Error("Invalid credential");await c.query("INSERT INTO workspace_credentials(workspace_id,provider,ciphertext) VALUES ($1,$2,$3) ON CONFLICT(workspace_id,provider) DO UPDATE SET ciphertext=excluded.ciphertext",[id,provider,seal(id,provider).encode(secret)]);await c.query("INSERT INTO workspace_audit(workspace_id,actor_id,action,target) VALUES ($1,$2,'credential.set',$3)",[id,user,provider]);return {provider};});},
 setGoogleOAuth(user,id,envelope){return tx(async c=>{await authorize(c,user,id,managers);await c.query("INSERT INTO workspace_credentials(workspace_id,provider,ciphertext) VALUES ($1,\'google\',$2) ON CONFLICT(workspace_id,provider) DO UPDATE SET ciphertext=excluded.ciphertext",[id,seal(id,"google").encode(envelope)]);await c.query("INSERT INTO workspace_audit(workspace_id,actor_id,action,target) VALUES ($1,$2,\'credential.set\',\'google\')",[id,user]);return {provider:"google"};});},
 deleteCredential(user,id,provider){return tx(async c=>{await authorize(c,user,id,managers);if(!Object.hasOwn(keys,provider))throw Error("Invalid provider");await c.query("DELETE FROM workspace_credentials WHERE workspace_id=$1 AND provider=$2",[id,provider]);await c.query("INSERT INTO workspace_audit(workspace_id,actor_id,action,target) VALUES ($1,$2,'credential.delete',$3)",[id,user,provider]);return {status:"deleted"};});},
 runs(user,id){return tx(async c=>{await authorize(c,user,id,readers);return (await c.query("SELECT id,workflow_id,status,usage,created_at FROM workspace_runs WHERE workspace_id=$1 ORDER BY created_at DESC LIMIT 100",[id])).rows;});},
 async usage(user,id){return summarizeUsage(await this.runs(user,id));},
 async run(user,id,workflowId,input={},jobId=null,claimToken=null,resumeId=null){
 const runId=randomUUID();
 const prepared=await tx(async c=>{await authorize(c,user,id,writers);if(jobId){const j=await c.query("SELECT id FROM workspace_jobs WHERE workspace_id=$1 AND id=$2 AND actor_id=$3 AND workflow_id=$4 AND status='running' AND lease_until>now() AND claim_token=$5 AND resume_run_id IS NOT DISTINCT FROM $6::uuid FOR UPDATE",[id,jobId,user,workflowId,claimToken,resumeId]);if(!j.rowCount)deny();}
 const w=(await c.query("SELECT definition FROM workspace_workflows WHERE workspace_id=$1 AND id=$2",[id,workflowId])).rows[0];if(!w)deny();
 if(!Array.isArray(w.definition.nodes)||w.definition.nodes.some(n=>!["input","constant","collect","ai","approval","integration"].includes(n.type)))throw Error("Unsupported SaaS node");
 validateAutomation(w.definition);
 if(w.definition.nodes.filter(n=>n.type==="integration").length>5)throw Error("Integration limit");
 if(w.definition.nodes.some(n=>n.type==="approval")&&(!jobId||!key))throw Error("Approval requires encrypted queued execution");
 let checkpoint=null,priorUsage=[];
 if(resumeId){const old=(await c.query("SELECT checkpoint,usage FROM workspace_runs WHERE workspace_id=$1 AND id=$2 AND job_id=$3 AND status='paused'",[id,resumeId,jobId])).rows[0];if(!old)deny();checkpoint=seal(id,"checkpoint:"+resumeId).decode(old.checkpoint);checkpoint.approvedNode=checkpoint.approvalNode;priorUsage=old.usage;}
 const active=await c.query("SELECT count(*)::int AS n FROM workspace_runs WHERE workspace_id=$1 AND status=\'running\'",[id]);if(active.rows[0].n>=2)throw Error("Run limit");
 const env={OPENAGENT_MAX_AI_CALLS:"5"},q=await c.query("SELECT provider,ciphertext FROM workspace_credentials WHERE workspace_id=$1",[id]);for(const row of q.rows){let value=seal(id,row.provider).decode(row.ciphertext);if(row.provider==="google"&&typeof value==="object"){if(w.definition.nodes.some(n=>n.type==="integration"&&n.config?.provider==="google")){const next=await refreshGoogle(value,oauthConfig,fetcher);if(next!==value)await c.query("UPDATE workspace_credentials SET ciphertext=$2 WHERE workspace_id=$1 AND provider=\'google\'",[id,seal(id,"google").encode(next)]);value=next.accessToken;}else continue;}env[keys[row.provider]]=value;}
 if(!resumeId)await reserveRun(c,id);
 await c.query("INSERT INTO workspace_runs(workspace_id,id,workflow_id,actor_id,status,job_id,lease_until) VALUES ($1,$2,$3,$4,'running',$5,now()+interval '10 minutes')",[id,runId,workflowId,user,jobId]);return {workflow:w.definition,env,checkpoint,priorUsage};});
 const usage=[...prepared.priorUsage];let status="failed",saved=null,intent=null;
 try{const ai=createAI({env:{...prepared.env,OPENAGENT_MAX_AI_CALLS:String(Math.max(0,5-usage.length))},fetcher});const result=await runWorkflow(prepared.workflow,input,{...builtinHandlers,integration:async args=>{if((args.config.operation??"read")==="read")return createIntegrations({credentials:{github:prepared.env.GITHUB_TOKEN,google:prepared.env.GOOGLE_TOKEN,shopify:prepared.env.SHOPIFY_CREDENTIAL},fetcher})(args);if(simulateWrites!==true||!jobId||!resumeId)throw Error("Write execution unavailable");const approval=await loadWriteApproval(pool,{workspace:id,job:jobId,resumeId,nodeId:args.nodeId,claimToken});return executeApprovedWrite(pool,{workspace:id,job:jobId,workflow:prepared.workflow,nodeId:args.nodeId,approval,adapter:async payload=>({simulated:true,repository:payload.repository,title:payload.title})});},ai:async args=>{const out=await ai(args);usage.push({provider:out.provider,model:out.model,...out.usage});return out;}},prepared.checkpoint);status=result.status==="completed"?"completed":result.status==="paused"?"paused":"failed";if(status==="paused"){const target=prepared.workflow.nodes.find(n=>n.type==="integration"&&n.config?.operation==="github.issue.create"&&n.config.approvalId===result.approvalNode);if(target)intent=writeIntent(prepared.workflow,target.id);saved=seal(id,"checkpoint:"+runId).encode(result);if(Buffer.byteLength(saved)>1048576)throw Error("Checkpoint too large");}}catch{status="failed";saved=null;}
 await tx(async c=>{
 await c.query("SELECT id FROM workspaces WHERE id=$1 FOR UPDATE",[id]);
 if(jobId){const j=await c.query("UPDATE workspace_jobs SET status=$3 WHERE workspace_id=$1 AND id=$2 AND status='running' AND lease_until>now() AND claim_token=$4 RETURNING id",[id,jobId,status,claimToken]);if(!j.rowCount)throw Error("Job lease lost");}
 const q=await c.query("UPDATE workspace_runs SET status=$3,usage=$4::jsonb,checkpoint=$5,write_intent=$6::jsonb WHERE workspace_id=$1 AND id=$2 AND status='running' AND lease_until>now() RETURNING id",[id,runId,status,JSON.stringify(usage),saved,intent?JSON.stringify(intent):null]);if(!q.rowCount)throw Error("Run lease lost");
 if(resumeId)await c.query("UPDATE workspace_runs SET status=$3,checkpoint=NULL,usage='[]'::jsonb WHERE workspace_id=$1 AND id=$2 AND status='paused'",[id,resumeId,status==="paused"?"completed":status]);
 });
 return {id:runId,status,usage};
 }
 };
}
