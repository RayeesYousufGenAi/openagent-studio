import test from "node:test";
import assert from "node:assert/strict";
import {createIntegrations} from "../src/integrations.mjs";
test("integration transport confines credentials to fixed HTTPS endpoints",async()=>{
 const calls=[],env={GMAIL_ACCESS_TOKEN:"gmail",SHEETS_ACCESS_TOKEN:"sheets",GITHUB_ACCESS_TOKEN:"github",SHOPIFY_ACCESS_TOKEN:"shopify",SHOPIFY_SHOP:"demo.myshopify.com"};
 const run=createIntegrations({env,fetcher:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({ok:true})};}});
 for(const config of [{operation:"gmail.profile"},{operation:"sheets.metadata",id:"abc"},{operation:"github.repository",owner:"owner",repo:"repo"},{operation:"shopify.shop"}])assert.deepEqual(await run({config}),{ok:true});
 assert.deepEqual(calls.map(c=>new URL(c.url).hostname),["gmail.googleapis.com","sheets.googleapis.com","api.github.com","demo.myshopify.com"]);
 assert.deepEqual(calls.map(c=>c.options.headers.Authorization??c.options.headers["X-Shopify-Access-Token"]),["Bearer gmail","Bearer sheets","Bearer github","shopify"]);
 assert.ok(calls.every(c=>c.options.redirect==="error"&&c.options.signal instanceof AbortSignal));
 await assert.rejects(run({config:{operation:"github.repository",owner:"../evil",repo:"repo"}}));
 await assert.rejects(run({config:{operation:"unknown"}}));
 await assert.rejects(createIntegrations({env:{},fetcher:()=>assert.fail("unexpected request")})({config:{operation:"gmail.profile"}}));
 assert.equal(calls.length,4);
});
