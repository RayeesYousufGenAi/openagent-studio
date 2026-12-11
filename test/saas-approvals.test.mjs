import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHmac} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {accounts} from "../src/saas/accounts.mjs";
import {workspaceRepository} from "../src/saas/workspaces.mjs";
import {jobs} from "../src/saas/jobs.mjs";
import {execution} from "../src/saas/execution.mjs";
test("approval checkpoints and transactional webhook replay",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase(),key="ab".repeat(32);
 try{await migrate(pool);const a=accounts(pool),repo=workspaceRepository(pool),queue=jobs(pool,{key,execution:execution(pool,{key})});
 const u=await a.register(randomUUID()+"@example.test","long-password-123"),v=await a.register(randomUUID()+"@example.test","long-password-123");
 const w=await repo.create(u.userId,u.workspaceId,"Approval",{nodes:[{id:"input",type:"input"},{id:"gate",type:"approval",dependsOn:["input"]},{id:"end",type:"collect",dependsOn:["gate"]}]});
 await queue.enqueue(u.userId,u.workspaceId,w.id,{private:"secret-checkpoint"});
 assert.equal((await queue.work()).status,"paused");
 const [p]=await queue.approvals(u.userId,u.workspaceId);
 const rawCheckpoint=(await pool.query("SELECT checkpoint FROM workspace_runs WHERE id=$1",[p.id])).rows[0].checkpoint;assert.ok(!rawCheckpoint.includes("secret-checkpoint"));
 await assert.rejects(queue.decide(v.userId,u.workspaceId,p.id,"approve"),/Forbidden/);
 await queue.decide(u.userId,u.workspaceId,p.id,"approve");
 await assert.rejects(queue.decide(u.userId,u.workspaceId,p.id,"approve"),/Forbidden/);
 assert.equal((await queue.work()).status,"completed");
 const hook=await queue.webhookCreate(u.userId,u.workspaceId,w.id),body={eventId:"event-1",input:{}},raw=Buffer.from(JSON.stringify(body)),ts=String(Date.now()),sig=createHmac("sha256",hook.secret).update(ts+".").update(raw).digest("hex");
 await assert.rejects(queue.webhook(u.workspaceId,hook.id,ts,"0".repeat(64),raw,body),/Forbidden/);
 const results=await Promise.allSettled([queue.webhook(u.workspaceId,hook.id,ts,sig,raw,body),queue.webhook(u.workspaceId,hook.id,ts,sig,raw,body)]);assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
 assert.equal((await queue.work()).status,"paused");
 const [p2]=await queue.approvals(u.userId,u.workspaceId);await queue.decide(u.userId,u.workspaceId,p2.id,"reject");assert.equal(await queue.work(),null);
 }finally{await pool.end();}
});
