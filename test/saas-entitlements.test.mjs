import test from "node:test";
import assert from "node:assert/strict";
import {reserveRun} from "../src/saas/entitlements.mjs";
test("inactive paid subscription uses free limit",async()=>{let args;const c={query:async(sql,p)=>{if(sql.startsWith("SELECT plan"))return {rows:[{plan:"pro",status:"past_due"}]};if(sql.startsWith("INSERT")){args=p;return {rowCount:1,rows:[{quantity:"1"}]};}return {rows:[]};}};assert.deepEqual(await reserveRun(c,"w"),{plan:"free",limit:100,used:1});assert.deepEqual(args,["w",100]);});
test("exhausted quota denies admission",async()=>{const c={query:async(sql)=>sql.startsWith("INSERT")?{rowCount:0}:{rows:[]}};await assert.rejects(reserveRun(c,"w"),/Monthly run limit/);});
