import test from "node:test";
import assert from "node:assert/strict";
import {createIntegrations} from "../src/integrations.mjs";
test("integration uses fixed endpoint and rejects unknown operation",async()=>{const run=createIntegrations({env:{GITHUB_ACCESS_TOKEN:"mock"},fetcher:async(url,opts)=>{assert.equal(url,"https://api.github.com/repos/example/demo");assert.equal(opts.headers.Authorization,"Bearer mock");assert.equal(opts.redirect,"error");return {ok:true,json:async()=>({id:1})};}});assert.deepEqual(await run({config:{operation:"github.repository",owner:"example",repo:"demo"}}),{id:1});await assert.rejects(run({config:{operation:"custom",url:"http://localhost"}}));});
