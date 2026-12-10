import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createStore} from "../src/store.mjs";
test("persists workflows and run metadata across restart",()=>{const dir=mkdtempSync(join(tmpdir(),"openagent-"));try{const s=createStore(dir);const w=s.addWorkflow("Demo",{nodes:[]});s.addRun({status:"completed",events:[],outputs:{secret:"not persisted"}});const reopened=createStore(dir);assert.equal(reopened.listWorkflows()[0].id,w.id);assert.equal(reopened.listRuns()[0].status,"completed");assert.equal(reopened.listRuns()[0].outputs,undefined);}finally{rmSync(dir,{recursive:true,force:true});}});
