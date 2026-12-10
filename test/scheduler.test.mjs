import test from "node:test";
import assert from "node:assert/strict";
import {startScheduler} from "../src/scheduler.mjs";
test("scheduler does not overlap ticks",async()=>{let claims=0,release;const s=startScheduler({store:{claimDueSchedules(){claims++;return [{}];}},execute:()=>new Promise(r=>{release=r;}),interval:60000});try{const first=s.tick();await s.tick();assert.equal(claims,1);release();await first;}finally{s.stop();}});
