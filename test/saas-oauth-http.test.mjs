import {test} from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomUUID,createHash} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {createSaasApi} from "../src/saas/server.mjs";
test("OAuth state is tenant bound, encrypted and consumed once",{skip:!process.env.OPENAGENT_DATABASE_URL},async()=>{
 const pool=await connectDatabase();let server,calls=0,challenge;
 try{await migrate(pool);server=createSaasApi(pool,{limit:100,key:"ab".repeat(32),oauthConfig:{clientId:"fixture",clientSecret:"fixture-secret",redirectUri:"https://example.test/oauth/google/callback"},fetcher:async(url,opts)=>{calls++;assert.equal(url,"https://oauth2.googleapis.com/token");assert.equal(opts.redirect,"error");assert.equal(createHash("sha256").update(opts.body.get("code_verifier")).digest("base64url"),challenge);return new Response(JSON.stringify({access_token:"fixture-access",refresh_token:"fixture-refresh",expires_in:3600,token_type:"Bearer"}));}});server.listen(0,"127.0.0.1");await once(server,"listening");const base="http://127.0.0.1:"+server.address().port;
 async function call(path,body,token){const r=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{"content-type":"application/json",authorization:"Bearer "+(token||"")},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
 async function reg(){const r=await call("/v1/auth/register",{email:randomUUID()+"@example.test",password:"long-password-123"});assert.equal(r.status,201);return r.data;}
 const a=await reg(),b=await reg(),p="/v1/workspaces/"+a.workspaceId;
 const begin=await call(p+"/oauth/begin",{provider:"google"},a.token);assert.equal(begin.status,200);const u=new URL(begin.data.authorizationUrl),state=u.searchParams.get("state");challenge=u.searchParams.get("code_challenge");
 const row=(await pool.query("SELECT * FROM oauth_transactions WHERE workspace_id=$1",[a.workspaceId])).rows[0];assert.notEqual(row.state_hash,state);assert.ok(!row.verifier_ciphertext.includes(state));
 const body={provider:"google",state,code:"fixture-code"};assert.equal((await call(p+"/oauth/finish",body,b.token)).status,403);
 const results=await Promise.all([call(p+"/oauth/finish",body,a.token),call(p+"/oauth/finish",body,a.token)]);assert.deepEqual(results.map(x=>x.status).sort(),[200,400]);assert.equal(calls,1);
 const credential=(await pool.query("SELECT ciphertext FROM workspace_credentials WHERE workspace_id=$1 AND provider='google'",[a.workspaceId])).rows[0];assert.ok(!credential.ciphertext.includes("fixture-access"));assert.ok(!credential.ciphertext.includes("fixture-refresh"));assert.deepEqual((await call(p+"/credentials",undefined,a.token)).data,[{provider:"google"}]);
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});
