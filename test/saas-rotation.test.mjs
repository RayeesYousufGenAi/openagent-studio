import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHmac} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {accounts} from "../src/saas/accounts.mjs";
import {workspaceRepository} from "../src/saas/workspaces.mjs";
import {jobs} from "../src/saas/jobs.mjs";
import {execution} from "../src/saas/execution.mjs";
import {rotateKey} from "../src/saas/rotate-key.mjs";
test("rotate all encrypted record types and recover approved checkpoint",{skip:!process.env.OPENAGENT_ROTATION_TEST_URL},async()=>{
 const pool=await connectDatabase({OPENAGENT_DATABASE_URL:process.env.OPENAGENT_ROTATION_TEST_URL}),key="ab".repeat(32),next="cd".repeat(32);
 try{await migrate(pool);const u=await accounts(pool).register(randomUUID()+"@example.test","long-password-123"),w=u.workspaceId;
 const workflow=await workspaceRepository(pool).create(u.userId,w,"Gate",{nodes:[{id:"a",type:"input"},{id:"b",type:"approval",dependsOn:["a"]}]});
 const e=execution(pool,{key}),q=jobs(pool,{key,execution:e});await e.setCredential(u.userId,w,"openai","fixture");const hook=await q.webhookCreate(u.userId,w,workflow.id);
 const j=await q.enqueue(u.userId,w,workflow.id,{value:"secret"});assert.equal((await q.work()).status,"paused");const [p]=await q.approvals(u.userId,w);await q.decide(u.userId,w,p.id,"approve");const stale=await q.claim();await pool.query("UPDATE workspace_jobs SET lease_until=now()-interval '1 second' WHERE id=$1",[j.id]);await q.recover();await q.resolve(u.userId,w,j.id,"retry",true);
 assert.equal(await rotateKey(pool,key,next),4);
 const fresh=jobs(pool,{key:next,execution:execution(pool,{key:next})});assert.equal((await fresh.work()).status,"completed");assert.equal((await fresh.list(u.userId,w))[0].status,"completed");
 const body={eventId:"after-rotation"},raw=Buffer.from(JSON.stringify(body)),ts=String(Date.now()),sig=createHmac("sha256",hook.secret).update(ts+".").update(raw).digest("hex");assert.ok(await fresh.webhook(w,hook.id,ts,sig,raw,body));
 }finally{await pool.end();}
});
