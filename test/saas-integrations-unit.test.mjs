import test from "node:test";
import assert from "node:assert/strict";
import {createIntegrations} from "../src/saas/integrations.mjs";
test("integration uses fixed destination and returns only selected fields",async()=>{
 const run=createIntegrations({credentials:{github:"fixture"},fetcher:async(url,options)=>{assert.equal(url,"https://api.github.com/user");assert.equal(options.redirect,"error");assert.equal(options.headers.Authorization,"Bearer fixture");return new Response(JSON.stringify({id:1,login:"demo",private:"hidden"}));}});
 assert.deepEqual(await run({config:{provider:"github",url:"http://localhost"}}),{provider:"github",id:1,login:"demo"});
 await assert.rejects(run({config:{provider:"constructor"}}));
 await assert.rejects(run({config:{provider:"google"}}));
});
test("integration rejects oversized and failed responses",async()=>{
 for(const response of [new Response("x".repeat(65537)),new Response("denied",{status:403})]){
 const run=createIntegrations({credentials:{github:"fixture"},fetcher:async()=>response});
 await assert.rejects(run({config:{provider:"github"}}));
 }
});
