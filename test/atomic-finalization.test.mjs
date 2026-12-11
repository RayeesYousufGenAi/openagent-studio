import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createStore} from "../src/store.mjs";
test("job and approval outcomes persist without stale recovery records",()=>{
 const dir=mkdtempSync(join(tmpdir(),"atomic-"));
 try{
 let s=createStore(dir,"");
 const workflow={nodes:[{id:"gate",type:"approval"}]};
 const w=s.addWorkflow("Atomic",workflow);
 const job=s.enqueueWebhook("a".repeat(64),w.id,{});
 s.claimJob();
 const paused={status:"paused",approvalNode:"gate",outputs:{},events:[]};
 const id=s.finalizeExecution(workflow,{},paused,{jobId:job});
 s=createStore(dir,"");s.recoverJobs();
 assert.equal(s.listJobs().length,0);
 assert.equal(s.listApprovals()[0].id,id);
 s.takeApproval(id);
 s.finalizeExecution(workflow,{}, {status:"completed",outputs:{},events:[]},{approvalId:id});
 s=createStore(dir,"");
 assert.equal(s.listInterrupted().length,0);
 assert.equal(s.listApprovals().length,0);
 assert.equal(s.listRuns().length,1);
 assert.throws(()=>s.finalizeExecution(workflow,{},paused,{jobId:job}));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
