import {rotateKey} from "../src/saas/rotate-key.mjs";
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
 const multi=await repo.create(u.userId,u.workspaceId,"Two gates",{nodes:[{id:"a",type:"approval"},{id:"b",type:"approval",dependsOn:["a"]}]});
 await queue.enqueue(u.userId,u.workspaceId,multi.id);assert.equal((await queue.work()).status,"paused");
 const [first]=await queue.approvals(u.userId,u.workspaceId);await queue.decide(u.userId,u.workspaceId,first.id,"approve");assert.equal((await queue.work()).status,"paused");
 const [second]=await queue.approvals(u.userId,u.workspaceId);assert.notEqual(first.id,second.id);await assert.rejects(queue.decide(u.userId,u.workspaceId,first.id,"approve"),/Forbidden/);await queue.decide(u.userId,u.workspaceId,second.id,"approve");assert.equal((await queue.work()).status,"completed");
 const rotated=await queue.webhookManage(u.userId,u.workspaceId,hook.id,"rotate");assert.notEqual(rotated.secret,hook.secret);await assert.rejects(queue.webhook(u.workspaceId,hook.id,ts,sig,raw,body),/Forbidden/);await queue.webhookManage(u.userId,u.workspaceId,hook.id,"revoke");
 }finally{await pool.end();}
});

test("simulated write requires persisted approval and concurrent decisions cannot duplicate it",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase(),key="ab".repeat(32);
 try{await migrate(pool);const u=await accounts(pool).register(randomUUID()+"@example.test","long-password-123"),repo=workspaceRepository(pool),queue=jobs(pool,{key,execution:execution(pool,{key,simulateWrites:true,fetcher:async()=>{throw Error("Network forbidden in simulation");}})});
 const w=await repo.create(u.userId,u.workspaceId,"Simulated write",{nodes:[{id:"gate",type:"approval"},{id:"write",type:"integration",dependsOn:["gate"],config:{provider:"github",operation:"github.issue.create",approvalId:"gate",repository:"owner/repo",title:"Fixture",body:"No live write"}}]});
 await queue.enqueue(u.userId,u.workspaceId,w.id);assert.equal((await queue.work()).status,"paused");
 const [p]=await queue.approvals(u.userId,u.workspaceId);assert.equal(p.write_intent.payload.title,"Fixture");
 const decisions=await Promise.allSettled([queue.decide(u.userId,u.workspaceId,p.id,"approve"),queue.decide(u.userId,u.workspaceId,p.id,"approve")]);assert.equal(decisions.filter(x=>x.status==="fulfilled").length,1);
 const results=await Promise.all([queue.work(),queue.work()]);assert.equal(results.filter(x=>x?.status==="completed").length,1);
 const ledger=await pool.query("SELECT status FROM workspace_write_operations WHERE workspace_id=$1 AND job_id=$2",[u.workspaceId,p.job_id]);assert.equal(ledger.rowCount,1);assert.equal(ledger.rows[0].status,"completed");
 }finally{await pool.end();}
});
