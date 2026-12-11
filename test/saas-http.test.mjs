import {test} from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomUUID} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {createSaasApi} from "../src/saas/server.mjs";
test("SaaS HTTP authentication, tenant isolation and rate limits",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase();let server;
 try{
 await migrate(pool);server=createSaasApi(pool,{limit:5});server.listen(0,"127.0.0.1");await once(server,"listening");
 const base="http://127.0.0.1:"+server.address().port;
 async function call(path,body,token){const res=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:res.status,data:await res.json(),cache:res.headers.get("cache-control")};}
 const email=randomUUID()+"@example.test",password="long-password-123";
 assert.equal((await call("/v1/workspaces")).status,401);
 const a=await call("/v1/auth/register",{email,password}),b=await call("/v1/auth/register",{email:randomUUID()+"@example.test",password});
 assert.equal(a.status,201);assert.equal(b.status,201);assert.equal(a.cache,"no-store");
 const token=a.data.token,other=b.data.token,path="/v1/workspaces/"+a.data.workspaceId+"/workflows";
 assert.equal((await call("/v1/auth/session",undefined,token)).data.userId,a.data.userId);
 assert.equal((await call("/v1/workspaces",undefined,other)).data.length,1);
 assert.equal((await call(path,{name:"Private",definition:{nodes:[]}},token)).status,201);
 assert.deepEqual((await call(path,undefined,other)).data,[]);
 assert.equal((await call(path,{name:"Denied",definition:{nodes:[]}},other)).status,403);
 assert.equal((await call("/v1/auth/login",{email,password:"wrong-password-123"})).status,400);
 const login=await call("/v1/auth/login",{email,password});assert.equal(login.status,200);
 assert.equal((await call("/v1/auth/logout",{},login.data.token)).status,200);
 assert.equal((await call("/v1/auth/session",undefined,login.data.token)).status,401);
 await call("/v1/auth/login",{email,password:"wrong-password-123"});
 assert.equal((await call("/v1/auth/login",{email,password})).status,429);
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
