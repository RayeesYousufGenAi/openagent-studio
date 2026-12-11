import {createHash} from "node:crypto";
import {validateAutomation} from "./automation-policy.mjs";
import {reserveWrite,finishWrite} from "./write-ledger.mjs";
export function writeIntent(workflow,nodeId){
 validateAutomation(workflow);
 const n=workflow.nodes.find(n=>n.id===nodeId),c=n?.config;
 if(n?.type!=="integration"||c?.operation!=="github.issue.create")throw Error("Invalid write intent");
 const payload={provider:"github",operation:c.operation,repository:c.repository,title:c.title,body:c.body};
 return {nodeId,approvalId:c.approvalId,payload,hash:createHash("sha256").update(JSON.stringify(payload)).digest("hex")};
}
export async function executeApprovedWrite(pool,{workspace,job,workflow,nodeId,approval,adapter}){
 const intent=writeIntent(workflow,nodeId);
 if(!approval||approval.workspace!==workspace||approval.job!==job||approval.nodeId!==nodeId||approval.approvalId!==intent.approvalId||approval.hash!==intent.hash)throw Error("Approval does not match write intent");
 if(typeof adapter!=="function")throw Error("Write adapter unavailable");
 const identity={workspace,job,node:nodeId};
 // Pool query autocommits reservation before external side effect.
 const hash=await reserveWrite(pool,{...identity,payload:intent.payload});
 try{
 const result=await adapter(Object.freeze({...intent.payload}));
 await finishWrite(pool,{...identity,hash,status:"completed"});
 return result;
 }catch{
 try{await finishWrite(pool,{...identity,hash,status:"uncertain"});}catch{}
 throw Error("Write outcome uncertain; reconcile externally");
 }
}

export async function loadWriteApproval(pool,{workspace,job,resumeId,nodeId,claimToken}){
 const q=await pool.query("SELECT r.write_intent FROM workspace_runs r JOIN workspace_jobs j ON j.workspace_id=r.workspace_id AND j.id=r.job_id WHERE r.workspace_id=$1 AND r.job_id=$2 AND r.id=$3 AND r.status='paused' AND r.write_approved_by IS NOT NULL AND r.write_approved_at IS NOT NULL AND j.resume_run_id=r.id AND j.status='running' AND j.claim_token=$4 AND j.lease_until>now()",[workspace,job,resumeId,claimToken]);
 const intent=q.rows[0]?.write_intent;
 if(!intent||intent.nodeId!==nodeId)throw Error("Trusted approval required");
 return {workspace,job,nodeId,approvalId:intent.approvalId,hash:intent.hash};
}
