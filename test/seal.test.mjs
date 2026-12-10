import test from "node:test";
import assert from "node:assert/strict";
import {createSeal} from "../src/seal.mjs";
test("encrypted state roundtrip and wrong key rejection",()=>{const s=createSeal("ab".repeat(32)),raw=s.encode({secret:"private"});assert.ok(!raw.includes("private"));assert.deepEqual(s.decode(raw),{secret:"private"});assert.throws(()=>createSeal("cd".repeat(32)).decode(raw));});
