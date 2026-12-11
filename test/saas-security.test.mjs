import {test} from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomUUID,createHmac} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {createSaasApi} from "../src/saas/server.mjs";
import {rotateKey} from "../src/saas/rotate-key.mjs";
import {execution} from "../src/saas/execution.mjs";
test("HTTP lifecycle and transactional key rotation",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase(),key="ab".repeat(32);let server;
 try{await migrate(pool);server=createSaasApi(pool,{key,limit:30});server.listen(0,"127.0.0.1");await once(server,"listening");const base="http://127.0.0.1:"+server.address().port;
 async function call(path,body,token,headers={}){const r=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
 async function reg(){const r=await call("/v1/auth/register",{email:randomUUID()+"@example.test",password:"long-password-123"});assert.equal(r.status,201);return r.data;}
 const a=await reg(),b=await reg(),p="/v1/workspaces/"+a.workspaceId;
 assert.equal((await call(p+"/credentials",{provider:"openai",secret:"private-key"},a.token)).status,200);
 assert.equal((await call(p+"/credentials/delete",{provider:"openai"},b.token)).status,403);
 assert.equal((await call(p+"/credentials/delete",{provider:"openai"},a.token)).status,200);
 assert.deepEqual((await call(p+"/credentials",undefined,a.token)).data,[]);
 const w=await call(p+"/workflows",{name:"Hook",definition:{nodes:[{id:"x",type:"input"}]}},a.token);
 const h=await call(p+"/webhooks",{workflowId:w.data.id},a.token);assert.equal(h.status,201);
 const body={eventId:"one"},ts=String(Date.now()),headers={"x-openagent-timestamp":ts,"x-openagent-signature":createHmac("sha256",h.data.secret).update(ts+"."+JSON.stringify(body)).digest("hex")},url="/v1/webhooks/"+a.workspaceId+"/"+h.data.id;
 assert.equal((await call(url,body,null,headers)).status,202);assert.equal((await call(url,body,null,headers)).status,409);
 assert.equal((await call(p+"/webhooks/manage",{id:h.data.id,decision:"revoke"},b.token)).status,403);
 assert.equal((await call(p+"/webhooks/manage",{id:h.data.id,decision:"revoke"},a.token)).status,200);
 assert.equal((await call(url,body,null,headers)).status,403);
 await new Promise(resolve=>server.close(resolve));server=null;
 await execution(pool,{key}).setCredential(a.userId,a.workspaceId,"openai","rotate-me");
 const before=(await pool.query("SELECT ciphertext FROM workspace_credentials WHERE workspace_id=$1",[a.workspaceId])).rows[0].ciphertext;
 await assert.rejects(rotateKey(pool,"ff".repeat(32),"cd".repeat(32)));
 assert.equal((await pool.query("SELECT ciphertext FROM workspace_credentials WHERE workspace_id=$1",[a.workspaceId])).rows[0].ciphertext,before);
 // Other suites may use distinct fixture keys; rotate in an isolated database in a separate test run.
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
