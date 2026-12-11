import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID,createHmac} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {sandboxBilling} from "../src/saas/sandbox-billing.mjs";
test("signed sandbox billing is atomic and ordered",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase(),workspace=randomUUID(),secret="test-only-secret".repeat(3),now=Date.now();
 try{await migrate(pool);await pool.query("INSERT INTO workspaces(id,name) VALUES ($1,'Sandbox')",[workspace]);
 function event(overrides={},time=now){const raw=Buffer.from(JSON.stringify({mode:"sandbox",id:randomUUID(),workspace,sequence:2,plan:"pro",status:"active",...overrides})),timestamp=String(time);return {raw,timestamp,secret,now,signature:createHmac("sha256",secret).update(timestamp+".").update(raw).digest("hex")};}
 const e=event();await assert.rejects(sandboxBilling(pool,{...e,signature:"0".repeat(64)}));await assert.rejects(sandboxBilling(pool,event({},now-300001)));
 const results=await Promise.all([sandboxBilling(pool,e),sandboxBilling(pool,e)]);assert.deepEqual(results.map(x=>x.status).sort(),["applied","duplicate"]);
 assert.equal((await sandboxBilling(pool,event({sequence:1,plan:"free"}))).status,"stale");
 assert.equal((await pool.query("SELECT plan FROM sandbox_subscriptions WHERE workspace_id=$1",[workspace])).rows[0].plan,"pro");
 assert.equal((await pool.query("SELECT plan FROM workspace_subscriptions WHERE workspace_id=$1",[workspace])).rowCount,0);
 const failed=event({sequence:3});const failId=JSON.parse(failed.raw).id;
 const faultPool={connect:async()=>{const c=await pool.connect();return {query:(sql,args)=>{if(sql.startsWith("INSERT INTO sandbox_subscriptions"))throw Error("Injected write failure");return c.query(sql,args);},release:()=>c.release()};}};
 await assert.rejects(sandboxBilling(faultPool,failed),/Injected write failure/);
 assert.equal((await pool.query("SELECT event_id FROM billing_events WHERE event_id=$1",[failId])).rowCount,0);
 assert.equal((await pool.query("SELECT sequence FROM sandbox_subscription_sequences WHERE workspace_id=$1",[workspace])).rows[0].sequence,"2");
 assert.equal((await sandboxBilling(pool,failed)).status,"applied");
 const badId=randomUUID();await assert.rejects(sandboxBilling(pool,event({id:badId,workspace:randomUUID()})));assert.equal((await pool.query("SELECT event_id FROM billing_events WHERE event_id=$1",[badId])).rowCount,0);
 }finally{await pool.end();}
});
