import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import {createStore} from "../src/store.mjs";
test("active provider execution is quarantined after SIGKILL",{timeout:20000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),"active-"));let child;
 try{
 let store=createStore(dir,"");
 const w=store.addWorkflow("Active",{nodes:[{id:"ai",type:"ai",config:{provider:"openai",model:"test",prompt:"test"}}]});
 const id=store.enqueueWebhook("a".repeat(64),w.id,{});
 const script='globalThis.fetch=async()=>{console.log("PROVIDER_ACTIVE");return new Promise(()=>{});};await import("./src/start.mjs");';
 child=spawn(process.execPath,["--input-type=module","-e",script],{env:{...process.env,PORT:"0",OPENAGENT_HOST:"127.0.0.1",OPENAGENT_TOKEN:"t".repeat(32),OPENAGENT_DATA_DIR:dir,OPENAGENT_STORAGE_KEY:"",OPENAGENT_WEBHOOK_WORKER:"1",OPENAGENT_SCHEDULER:"0",OPENAI_API_KEY:"test-only",OPENAGENT_MAX_AI_CALLS:"5"},stdio:["ignore","pipe","pipe"]});
 let log="";child.stdout.on("data",d=>log+=d);
 for(let i=0;i<150&&!log.includes("PROVIDER_ACTIVE");i++)await delay(50);
 assert.match(log,/PROVIDER_ACTIVE/);
 assert.equal(createStore(dir,"").listJobs()[0].status,"running");
 const exited=once(child,"exit");child.kill("SIGKILL");assert.equal((await exited)[1],"SIGKILL");
 store=createStore(dir,"");store.recoverJobs();
 assert.equal(store.listJobs()[0].id,id);assert.equal(store.listJobs()[0].status,"uncertain");
 assert.equal(store.claimJob(),null);assert.equal(store.listRuns().length,0);
 assert.equal(store.resolveJob(id,"discard"),true);
 assert.equal(createStore(dir,"").listJobs().length,0);
 }finally{if(child&&child.exitCode===null&&child.signalCode===null){const done=once(child,"exit");child.kill("SIGKILL");await done;}rmSync(dir,{recursive:true,force:true});}
});
