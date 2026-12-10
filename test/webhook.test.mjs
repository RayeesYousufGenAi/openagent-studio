import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {verifyWebhook} from "../src/webhook.mjs";
test("signed webhook rejects tampering and stale timestamps",()=>{const secret="x".repeat(32),timestamp="1700000000000",raw=Buffer.from("{}"),now=Number(timestamp),signature=createHmac("sha256",secret).update(timestamp+".").update(raw).digest("hex");const args={secret,timestamp,raw,now,signature};assert.equal(verifyWebhook(args),true);assert.equal(verifyWebhook({...args,raw:Buffer.from("[]")}),false);assert.equal(verifyWebhook({...args,now:now+300001}),false);});
