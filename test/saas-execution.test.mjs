import {test} from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomUUID} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {createSaasApi} from "../src/saas/server.mjs";
test("tenant execution and credential isolation",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase();let server;const calls=[];
 const old=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY="global-secret";
 try{
 await migrate(pool);server=createSaasApi(pool,{key:"ab".repeat(32),fetcher:async(url,opts)=>{if(url==="https://api.github.com/user"){calls.push(opts.headers.Authorization);return new Response(JSON.stringify({id:1,login:"fixture"}));}calls.push(opts.headers.authorization);return {ok:true,json:async()=>({choices:[{message:{content:"ok"}}],usage:{prompt_tokens:3,completion_tokens:2}})};}});server.listen(0,"127.0.0.1");await once(server,"listening");
 const base="http://127.0.0.1:"+server.address().port;
 async function call(path,body,token){const r=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
 async function reg(){const r=await call("/v1/auth/register",{email:randomUUID()+"@example.test",password:"long-password-123"});assert.equal(r.status,201);return r.data;}
 const a=await reg(),b=await reg(),p="/v1/workspaces/"+a.workspaceId,q="/v1/workspaces/"+b.workspaceId;
 const definition={nodes:[{id:"ai",type:"ai",config:{provider:"openai",model:"test",prompt:"hello"}}]};
 const w=await call(p+"/workflows",{name:"AI",definition},a.token);assert.equal(w.status,201);
 const v=await call(q+"/workflows",{name:"AI",definition},b.token);assert.equal(v.status,201);
 assert.equal((await call(p+"/credentials",{provider:"openai",secret:"tenant-a-secret"},a.token)).status,200);
 const stored=(await pool.query("SELECT ciphertext FROM workspace_credentials WHERE workspace_id=$1",[a.workspaceId])).rows[0].ciphertext;assert.ok(!stored.includes("tenant-a-secret"));
 assert.deepEqual((await call(p+"/credentials",undefined,a.token)).data,[{provider:"openai"}]);
 assert.equal((await call(p+"/credentials",undefined,b.token)).status,403);
 assert.equal((await call(p+"/credentials",{provider:"openai",secret:"intruder"},b.token)).status,403);
 assert.equal((await call(p+"/run",{workflowId:w.data.id},b.token)).status,403);
 assert.equal((await call(q+"/run",{workflowId:w.data.id},b.token)).status,403);
 assert.equal((await call(q+"/run",{workflowId:v.data.id},b.token)).data.status,"failed");assert.deepEqual(calls,[]);
 assert.equal((await call(p+"/run",{workflowId:w.data.id},a.token)).data.status,"completed");assert.deepEqual(calls,["Bearer tenant-a-secret"]);
 assert.equal((await call(p+"/runs",undefined,b.token)).status,403);
 assert.equal((await call(p+"/usage",undefined,a.token)).data.providers.openai.inputTokens,3);
 assert.deepEqual((await call(q+"/usage",undefined,b.token)).data.providers,{});
 const integration={nodes:[{id:"profile",type:"integration",config:{provider:"github"}}]};
 const ia=await call(p+"/workflows",{name:"Profile",definition:integration},a.token),ib=await call(q+"/workflows",{name:"Profile",definition:integration},b.token);
 assert.equal((await call(p+"/credentials",{provider:"github",secret:"github-fixture"},a.token)).status,200);
 assert.equal((await call(q+"/run",{workflowId:ib.data.id},b.token)).data.status,"failed");
 assert.equal((await call(p+"/run",{workflowId:ia.data.id},a.token)).data.status,"completed");
 assert.deepEqual(calls,["Bearer tenant-a-secret","Bearer github-fixture"]);
 }finally{if(old===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=old;if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
