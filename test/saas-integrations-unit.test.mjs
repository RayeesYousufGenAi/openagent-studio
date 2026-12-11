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

test("Shopify credential binds token to canonical shop host",async()=>{let calls=0;const run=createIntegrations({credentials:{shopify:JSON.stringify({shop:"fixture.myshopify.com",token:"fixture-token"})},fetcher:async(url,opts)=>{calls++;assert.equal(url,"https://fixture.myshopify.com/admin/api/2026-10/graphql.json");assert.equal(opts.headers["X-Shopify-Access-Token"],"fixture-token");assert.equal(opts.method,"POST");assert.deepEqual(JSON.parse(opts.body),{query:"query ShopProfile { shop { id name } }"});assert.equal(opts.redirect,"error");return new Response(JSON.stringify({data:{shop:{id:1,name:"Fixture",email:"hidden"}}}));}});assert.deepEqual(await run({config:{provider:"shopify",shop:"other.myshopify.com"}}),{provider:"shopify",id:1,name:"Fixture"});assert.equal(calls,1);const bad=createIntegrations({credentials:{shopify:JSON.stringify({shop:"evil.example",token:"secret"})},fetcher:async()=>{throw Error("Unexpected request");}});await assert.rejects(bad({config:{provider:"shopify"}}),/Invalid Shopify credential/);});

test("read retries are bounded and writes fail closed",async()=>{let calls=0;const delays=[];const run=createIntegrations({credentials:{github:"fixture"},sleep:async ms=>delays.push(ms),fetcher:async()=>{calls++;return new Response("",{status:503});}});await assert.rejects(run({config:{provider:"github"}}),/Integration request failed/);assert.equal(calls,3);assert.deepEqual(delays,[250,500]);await assert.rejects(run({config:{provider:"github",operation:"github.issue.create"}}),/Write execution unavailable/);assert.equal(calls,3);});
