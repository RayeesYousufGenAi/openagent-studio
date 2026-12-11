import {test} from "node:test";
import assert from "node:assert/strict";
import {saasConfig} from "../src/saas/config.mjs";
test("SaaS startup validates configuration and blocks premature production",()=>{
 const env={OPENAGENT_SAAS_STORAGE_KEY:"ab".repeat(32)};
 assert.deepEqual(saasConfig(env),{port:3001,host:"127.0.0.1",key:env.OPENAGENT_SAAS_STORAGE_KEY});
 assert.throws(()=>saasConfig({}),/storage key/);
 assert.throws(()=>saasConfig({...env,PORT:"65536"}),/port/);
 assert.throws(()=>saasConfig({...env,OPENAGENT_SAAS_HOST:"example.com"}),/address/);
 assert.throws(()=>saasConfig({...env,NODE_ENV:"production"}),/Production SaaS startup blocked/);
});
