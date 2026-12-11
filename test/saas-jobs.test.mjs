import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {accounts} from "../src/saas/accounts.mjs";
import {workspaceRepository} from "../src/saas/workspaces.mjs";
import {jobs} from "../src/saas/jobs.mjs";
import {execution} from "../src/saas/execution.mjs";
test("durable encrypted queue and recovery",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase(),key="ab".repeat(32);
 try{await migrate(pool);const a=accounts(pool),repo=workspaceRepository(pool),queue=jobs(pool,{key,execution:execution(pool,{key})});
 const u=await a.register(randomUUID()+"@example.test","long-password-123"),v=await a.register(randomUUID()+"@example.test","long-password-123");
 const w=await repo.create(u.userId,u.workspaceId,"Test",{nodes:[{id:"a",type:"input"}]});
 const j=await queue.enqueue(u.userId,u.workspaceId,w.id,{private:"secret-input"});
 await assert.rejects(queue.list(v.userId,u.workspaceId),/Forbidden/);
 const stored=(await pool.query("SELECT payload FROM workspace_jobs WHERE id=$1",[j.id])).rows[0];assert.ok(!stored.payload.includes("secret-input"));
 const claims=await Promise.all([queue.claim(),queue.claim()]);assert.equal(claims.filter(Boolean).length,1);
 await pool.query("UPDATE workspace_jobs SET lease_until=now()-interval '1 second' WHERE id=$1",[j.id]);
 assert.equal(await queue.recover(),1);assert.equal(await queue.claim(),null);
 const s=await queue.schedule(u.userId,u.workspaceId,w.id,60000);
 await pool.query("UPDATE workspace_schedules SET next_at=now()-interval '1 second' WHERE id=$1",[s.id]);
 assert.ok(await queue.tick());assert.equal((await queue.work()).status,"completed");
 assert.equal((await queue.list(u.userId,u.workspaceId)).length,2);
 }finally{await pool.end();}
});
