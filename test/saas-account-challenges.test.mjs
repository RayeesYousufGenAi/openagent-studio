import {test} from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomUUID} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {createSaasApi} from "../src/saas/server.mjs";
test("account challenges consume once and revoke sessions",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase();let server;const mail=[];
 try{
 await migrate(pool);server=createSaasApi(pool,{limit:100000,requireVerifiedEmail:true,deliverEmail:async m=>mail.push(m)});server.listen(0,"127.0.0.1");await once(server,"listening");
 const base="http://127.0.0.1:"+server.address().port;
 async function call(path,body,token){const res=await fetch(base+"/v1/auth/"+path,{method:body===undefined?"GET":"POST",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:res.status,data:await res.json()};}
 const email=randomUUID()+"@example.test",password="original-password-123",next="replacement-password-456";
 const a=await call("register",{email,password});assert.equal(a.status,201);
 const workspace=()=>fetch(base+"/v1/workspaces",{headers:{authorization:"Bearer "+a.data.token}});assert.equal((await workspace()).status,403);assert.equal((await call("session",undefined,a.data.token)).status,200);
 assert.equal((await call("verify/request",{email})).status,202);assert.equal(mail.length,1);
 const v=mail[0].token;assert.equal((await call("verify/consume",{token:v})).status,200);assert.equal((await workspace()).status,200);assert.equal((await call("verify/consume",{token:v})).status,400);
 const unknown=await call("reset/request",{email:randomUUID()+"@example.test"}),known=await call("reset/request",{email});assert.deepEqual(unknown,known);assert.equal(mail.length,2);
 const token=mail[1].token;const results=await Promise.all([call("reset/consume",{token,password:next}),call("reset/consume",{token,password:next})]);assert.deepEqual(results.map(x=>x.status).sort(),[200,400]);
 assert.equal((await call("session",undefined,a.data.token)).status,401);
 assert.equal((await call("login",{email,password})).status,400);assert.equal((await call("login",{email,password:next})).status,200);
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
