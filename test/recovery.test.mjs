import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createStore} from "../src/store.mjs";
test("migration, interrupted approval and replay survive restart",()=>{const dir=mkdtempSync(join(tmpdir(),"recovery-"));try{const plain=createStore(dir,"");plain.addWorkflow("private-name",{nodes:[]});const key="ab".repeat(32),s=createStore(dir,key);assert.ok(!readFileSync(join(dir,"state.json"),"utf8").includes("private-name"));const id=s.addApproval({nodes:[]},{},{approvalNode:"gate",outputs:{},events:[]});assert.ok(s.takeApproval(id));assert.equal(s.claimWebhook("a".repeat(64),1000),true);const reopened=createStore(dir,key);assert.equal(reopened.listInterrupted()[0].id,id);assert.equal(reopened.takeApproval(id),null);assert.equal(reopened.claimWebhook("a".repeat(64),2000),false);reopened.finishInterrupted(id);assert.equal(createStore(dir,key).listInterrupted().length,0);assert.throws(()=>createStore(dir,"cd".repeat(32)));}finally{rmSync(dir,{recursive:true,force:true});}});
