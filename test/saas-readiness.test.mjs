import {test} from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {createSaasApi} from "../src/saas/server.mjs";
test("readiness reports database failure without leaking secrets",async()=>{
 let healthy=true;const logs=[];
 const pool={query:async()=>{if(!healthy)throw Error("private-db-secret");return {rows:[{}]};}};
 const server=createSaasApi(pool,{key:"ab".repeat(32),logger:m=>logs.push(m)});
 server.listen(0,"127.0.0.1");await once(server,"listening");
 try{
 const base="http://127.0.0.1:"+server.address().port;
 assert.equal((await fetch(base+"/ready")).status,200);
 healthy=false;const response=await fetch(base+"/ready",{headers:{authorization:"Bearer private-token"}});
 assert.equal(response.status,503);assert.deepEqual(await response.json(),{status:"unavailable"});
 assert.equal((await fetch(base+"/health")).status,200);
 assert.equal(logs.length,3);
 for(const m of logs)assert.deepEqual(Object.keys(m).sort(),["durationMs","event","method","status"]);
 assert.ok(!JSON.stringify(logs).includes("private"));
 }finally{await new Promise(resolve=>server.close(resolve));}
});
