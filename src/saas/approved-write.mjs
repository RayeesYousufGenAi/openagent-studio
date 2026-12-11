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
