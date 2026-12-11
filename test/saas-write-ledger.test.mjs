import test from "node:test";
import assert from "node:assert/strict";
import {reserveWrite,finishWrite} from "../src/saas/write-ledger.mjs";
test("duplicate reservation fails closed",async()=>{let calls=0;const client={query:async()=>({rowCount:++calls===1?1:0})};const args={workspace:"w",job:"j",node:"n",payload:{title:"fixture"}};const hash=await reserveWrite(client,args);assert.match(hash,/^[a-f0-9]{64}$/);await assert.rejects(reserveWrite(client,args),/already attempted/);});
test("completion requires matching reservation",async()=>{const client={query:async()=>({rowCount:0})};await assert.rejects(finishWrite(client,{workspace:"w",job:"j",node:"n",hash:"a".repeat(64),status:"completed"}),/reservation lost/);});
