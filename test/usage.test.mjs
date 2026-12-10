import test from "node:test";
import assert from "node:assert/strict";
import {summarizeUsage} from "../src/usage.mjs";
test("usage aggregation preserves unknown counts",()=>{const r=summarizeUsage([{usage:[{provider:"openai",inputTokens:4,outputTokens:null},{provider:"openai",inputTokens:2,outputTokens:3}]}]);assert.deepEqual(r.providers.openai,{calls:2,inputTokens:6,outputTokens:3,unknown:1});});
