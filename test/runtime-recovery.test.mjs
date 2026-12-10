import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHmac} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import {createStore} from "../src/store.mjs";
test("independent webhook worker preserves queued jobs across process crash", {timeout:30000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),"runtime-")),token="t".repeat(32),secret="s".repeat(32);let child,base;
 async function start(worker){child=spawn(process.execPath,["src/start.mjs"],{env:{...process.env,PORT:"0",OPENAGENT_HOST:"127.0.0.1",OPENAGENT_DATA_DIR:dir,OPENAGENT_STORAGE_KEY:"",OPENAGENT_TOKEN:token,OPENAGENT_WEBHOOK_SECRET:secret,OPENAGENT_SCHEDULER:"0",OPENAGENT_WEBHOOK_WORKER:worker?"1":"0"},stdio:["ignore","pipe","pipe"]});let log="";child.stdout.on("data",d=>log+=d);for(let i=0;i<100;i++){const m=log.match(/listening on port (\d+)/);if(m){base="http://127.0.0.1:"+m[1];return;}if(child.exitCode!==null)throw Error("Server exited");await delay(50);}throw Error("Startup timeout");}
 async function stop(){if(child&&child.exitCode===null&&child.signalCode===null){const exited=once(child,"exit");child.kill("SIGKILL");await exited;}}
 async function api(path,body,extra={}){const response=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json",...extra},body:body===undefined?undefined:JSON.stringify(body)});assert.ok(response.ok,await response.clone().text());return response.json();}
 try{await start(false);const w=await api("/v1/workflows",{name:"Recovery",workflow:{nodes:[{id:"input",type:"input"},{id:"gate",type:"approval",dependsOn:["input"]}]}});const event={workflowId:w.id,input:{marker:"preserved"}},timestamp=String(Date.now()),signature=createHmac("sha256",secret).update(timestamp+".").update(JSON.stringify(event)).digest("hex");await api("/v1/webhook",event,{"x-openagent-timestamp":timestamp,"x-openagent-signature":signature});assert.equal((await api("/v1/jobs"))[0].status,"queued");await stop();const store=createStore(dir,"");const uncertain=store.enqueueWebhook("b".repeat(64),w.id,{});const first=store.claimJob();const second=store.claimJob();assert.ok(first&&second);store.markUncertain(first.id);store.resolveJob(first.id,"retry");await start(true);let approvals=[];for(let i=0;i<100;i++){approvals=await api("/v1/approvals");if(approvals.length)break;await delay(100);}assert.equal(approvals[0]?.outputs.input.marker,"preserved");const jobs=await api("/v1/jobs");assert.equal(jobs.find(j=>j.id===uncertain)?.status,"uncertain");await api("/v1/approvals/decide",{id:approvals[0].id,decision:"approve"});assert.equal((await api("/v1/runs"))[0].status,"completed");}finally{await stop();rmSync(dir,{recursive:true,force:true});}
});
