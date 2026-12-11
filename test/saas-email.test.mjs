import {test} from "node:test";
import assert from "node:assert/strict";
import {createEmailDelivery} from "../src/saas/email.mjs";
const config={apiKey:"re_mock_only",from:"studio@example.com"};
const challenge={email:"user@example.com",purpose:"verify",token:"ab".repeat(32)};
test("verification and recovery use fixed HTTPS endpoint and bounded requests",async()=>{
 const calls=[];
 const send=createEmailDelivery({...config,fetcher:async(url,options)=>{calls.push({url,options});return {ok:true};}});
 await send(challenge);await send({...challenge,purpose:"reset"});
 assert.equal(calls.length,2);
 for(const {url,options} of calls){
  assert.equal(url,"https://api.resend.com/emails");assert.equal(options.redirect,"error");
  assert.equal(options.method,"POST");assert.equal(options.headers.Authorization,"Bearer re_mock_only");
  assert.ok(options.signal instanceof AbortSignal);
  const body=JSON.parse(options.body);assert.deepEqual(body.to,[challenge.email]);assert.equal(body.from,config.from);assert.ok(body.text.includes(challenge.token));
 }
 assert.match(JSON.parse(calls[0].options.body).subject,/Verify/);
 assert.match(JSON.parse(calls[1].options.body).subject,/Reset/);
});
test("invalid configuration and challenges never reach network",async()=>{
 assert.throws(()=>createEmailDelivery({...config,apiKey:"invalid"}),/API key/);
 assert.throws(()=>createEmailDelivery({...config,from:"invalid"}),/sender/);
 const send=createEmailDelivery({...config,fetcher:async()=>assert.fail("unexpected network")});
 for(const invalid of [{token:"bad"},{purpose:"other"},{email:"bad"}])await assert.rejects(send({...challenge,...invalid}),/Invalid email challenge/);
});
test("provider errors do not expose secrets",async()=>{
 for(const fetcher of [async()=>({ok:false}),async()=>{throw Error("private secret");}]){
  const send=createEmailDelivery({...config,fetcher});
  await assert.rejects(send(challenge),{message:"Email delivery failed"});
 }
});
