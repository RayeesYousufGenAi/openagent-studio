import {test} from "node:test";
import assert from "node:assert/strict";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {accounts} from "../src/saas/accounts.mjs";
import {workspaceRepository} from "../src/saas/workspaces.mjs";
import {sessionHash} from "../src/saas/auth.mjs";
test("real PostgreSQL migrations, sessions and tenant isolation",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase();
 try{
 await migrate(pool);await migrate(pool);
 const a=accounts(pool),repo=workspaceRepository(pool);
 const alice=await a.register("alice@example.test","alice-password-123"),bob=await a.register("bob@example.test","bob-password-123");
 assert.equal(await a.validate(alice.token),alice.userId);
 await assert.rejects(a.login("alice@example.test","incorrect-password"),/Invalid credentials/);
 const login=await a.login("ALICE@example.test","alice-password-123");
 assert.equal(await a.validate(login.token),alice.userId);
 await repo.create(alice.userId,alice.workspaceId,"Private",{nodes:[]});
 assert.equal((await repo.list(alice.userId,alice.workspaceId)).length,1);
 assert.deepEqual(await repo.list(bob.userId,alice.workspaceId),[]);
 await assert.rejects(repo.create(bob.userId,alice.workspaceId,"Intrusion",{nodes:[]}),/Forbidden/);
 await pool.query("INSERT INTO memberships(workspace_id,user_id,role) VALUES ($1,$2,'viewer')",[alice.workspaceId,bob.userId]);
 assert.equal((await repo.list(bob.userId,alice.workspaceId)).length,1);
 await assert.rejects(repo.create(bob.userId,alice.workspaceId,"Viewer write",{nodes:[]}),/Forbidden/);
 await a.logout(login.token);assert.equal(await a.validate(login.token),null);
 await pool.query("UPDATE sessions SET expires_at=now()-interval '1 second' WHERE token_hash=$1",[sessionHash(alice.token)]);
 assert.equal(await a.validate(alice.token),null);
 }finally{await pool.end();}
});
