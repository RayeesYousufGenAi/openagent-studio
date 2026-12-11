import {test} from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomUUID} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {createSaasApi} from "../src/saas/server.mjs";
test("team HTTP authorization and invitation lifecycle",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase();let server;
 try{
 await migrate(pool);server=createSaasApi(pool);server.listen(0,"127.0.0.1");await once(server,"listening");
 const base="http://127.0.0.1:"+server.address().port;
 async function call(path,body,token){const r=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
 async function register(){const email=randomUUID()+"@example.test";const r=await call("/v1/auth/register",{email,password:"long-password-123"});assert.equal(r.status,201);return {...r.data,email};}
 const a=await register(),b=await register(),c=await register();
 const w=await call("/v1/workspaces",{name:"Team"},a.token);assert.equal(w.status,201);
 const p="/v1/workspaces/"+w.data.id;
 assert.equal((await call(p+"/members",undefined,b.token)).status,403);
 const i=await call(p+"/invite",{email:b.email,role:"admin"},a.token);assert.equal(i.status,201);
 assert.equal((await call("/v1/invitations/accept",{token:i.data.token},c.token)).status,403);
 assert.equal((await call("/v1/invitations/accept",{token:i.data.token},b.token)).status,200);
 assert.equal((await call("/v1/invitations/accept",{token:i.data.token},b.token)).status,403);
 assert.equal((await call(p+"/membership",{userId:a.userId,role:null},b.token)).status,403);
 assert.equal((await call(p+"/invite",{email:c.email,role:"admin"},b.token)).status,403);
 assert.equal((await call(p+"/rename",{name:"Renamed"},b.token)).status,200);
 assert.equal((await call(p+"/audit",undefined,c.token)).status,403);
 const audit=await call(p+"/audit",undefined,a.token);assert.equal(audit.status,200);assert.equal(audit.data.length,4);
 assert.equal((await call(p+"/membership",{userId:b.userId,role:"viewer"},a.token)).status,200);
 assert.equal((await call(p+"/rename",{name:"Denied"},b.token)).status,403);
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
