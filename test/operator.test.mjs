import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createStore} from "../src/store.mjs";
test("operator retries only uncertain jobs and reopens interrupted approvals",()=>{const dir=mkdtempSync(join(tmpdir(),"operator-"));try{const s=createStore(dir),w=s.addWorkflow("demo",{nodes:[]});const id=s.enqueueWebhook("a".repeat(64),w.id,{sample:1});assert.equal(s.claimJob(["schedule"]),null);assert.equal(s.claimJob(["webhook"]).input.sample,1);assert.equal(s.resolveJob(id,"retry"),false);s.markUncertain(id);assert.equal(s.resolveJob(id,"retry"),true);assert.equal(s.claimJob().id,id);s.markUncertain(id);assert.equal(s.resolveJob(id,"discard"),true);const a=s.addApproval(w.workflow,{},{approvalNode:"gate",outputs:{},events:[]});s.takeApproval(a);assert.equal(s.resolveInterrupted(a,"retry"),true);assert.equal(s.listInterrupted().length,0);assert.notEqual(s.listApprovals()[0].id,a);}finally{rmSync(dir,{recursive:true,force:true});}});
