import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {oauthState} from "../src/saas/oauth-state.mjs";
test("PKCE state is session and tenant bound, expires and is single use",()=>{
 let now=0;const store=oauthState({clock:()=>now,ttl:100,max:2});
 const context={session:"session-a",workspace:"a",provider:"google"};
 const a=store.begin(context),b=store.begin(context);
 assert.notEqual(a.state,b.state);assert.throws(()=>store.begin(context));
 for(const change of [{session:"b"},{workspace:"b"},{provider:"github"}])assert.throws(()=>store.consume({...context,...change,state:a.state}));
 const verifier=store.consume({...context,state:a.state});
 assert.equal(createHash("sha256").update(verifier).digest("base64url"),a.challenge);
 assert.throws(()=>store.consume({...context,state:a.state}));
 now=100;assert.throws(()=>store.consume({...context,state:b.state}));assert.ok(store.begin(context).state);
});
