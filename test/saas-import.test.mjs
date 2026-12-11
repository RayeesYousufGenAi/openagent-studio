import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {createSeal} from "../src/seal.mjs";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {accounts} from "../src/saas/accounts.mjs";
import {workspaceRepository} from "../src/saas/workspaces.mjs";
import {importLegacy} from "../src/saas/import-legacy.mjs";
test("legacy import is explicit, atomic and source preserving",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase(),dir=await mkdtemp(join(tmpdir(),"legacy-")),path=join(dir,"state.json"),key="ab".repeat(32);
 try{await migrate(pool);const a=accounts(pool),u=await a.register(randomUUID()+"@example.test","long-password-123"),v=await a.register(randomUUID()+"@example.test","long-password-123"),repo=workspaceRepository(pool);
 const raw=createSeal(key).encode({workflows:[{name:"Legacy",workflow:{nodes:[{id:"x",type:"input"}]}}],runs:[],jobs:[{status:"queued"}]});await writeFile(path,raw);
 const opts={path,key,userId:u.userId,workspaceId:u.workspaceId};await assert.rejects(importLegacy(pool,{...opts,userId:v.userId,apply:true}),/Forbidden/);
 assert.equal((await importLegacy(pool,opts)).mode,"dry-run");assert.equal((await repo.list(u.userId,u.workspaceId)).length,0);
 assert.equal((await importLegacy(pool,{...opts,apply:true})).workflows,1);assert.equal((await repo.list(u.userId,u.workspaceId)).length,1);
 await assert.rejects(importLegacy(pool,{...opts,apply:true}),/Already imported/);assert.equal(await readFile(path,"utf8"),raw);
 await writeFile(path,JSON.stringify({workflows:[{name:"Invalid",workflow:{nodes:[{id:"x",type:"input",dependsOn:["x"]}]}}]}));await assert.rejects(importLegacy(pool,{...opts,apply:true}),/Invalid graph/);
 assert.equal((await repo.list(u.userId,u.workspaceId)).length,1);
 }finally{await pool.end();await rm(dir,{recursive:true,force:true});}
});
