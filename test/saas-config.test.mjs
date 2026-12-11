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

import {spawnSync} from "node:child_process";
test("startup rejects partial or malformed email credentials before database access",()=>{
 const base={...process.env,OPENAGENT_SAAS_STORAGE_KEY:"ab".repeat(32),OPENAGENT_DATABASE_URL:"invalid",NODE_ENV:"test"};
 delete base.OPENAGENT_RESEND_API_KEY;delete base.OPENAGENT_EMAIL_FROM;
 for(const [extra,expected] of [
  [{OPENAGENT_RESEND_API_KEY:"re_mock_only"},/Invalid sender/],
  [{OPENAGENT_EMAIL_FROM:"studio@example.com"},/Invalid email API key/],
  [{OPENAGENT_RESEND_API_KEY:"invalid",OPENAGENT_EMAIL_FROM:"studio@example.com"},/Invalid email API key/],
  [{NODE_ENV:"production",OPENAGENT_RESEND_API_KEY:"re_mock_only",OPENAGENT_EMAIL_FROM:"studio@example.com"},/Production SaaS startup blocked/]
 ]){
  const result=spawnSync(process.execPath,["src/saas/start.mjs"],{env:{...base,...extra},encoding:"utf8",timeout:5000});
  assert.equal(result.status,1);assert.match(result.stderr,expected);assert.doesNotMatch(result.stderr,/re_mock_only/);
 }
});
