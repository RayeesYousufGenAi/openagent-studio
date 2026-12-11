import {test} from "node:test";
import assert from "node:assert/strict";
import {hashPassword,verifyPassword,newSession,sessionHash} from "../src/saas/auth.mjs";
import {permits,workspaceRepository} from "../src/saas/workspaces.mjs";
test("salted password hashes verify and reject invalid credentials",async()=>{
 const password="long-test-password";
 const a=await hashPassword(password),b=await hashPassword(password);
 assert.notEqual(a,b);assert.equal(await verifyPassword(password,a),true);
 assert.equal(await verifyPassword("wrong-password",a),false);
 assert.equal(await verifyPassword(password,"invalid"),false);
 await assert.rejects(hashPassword("short"));
});
test("opaque session tokens are distinct from stored hashes",()=>{
 const a=newSession(),b=newSession();assert.notEqual(a.token,b.token);assert.notEqual(a.token,a.hash);assert.equal(sessionHash(a.token),a.hash);assert.throws(()=>sessionHash("bad"));
});
test("RBAC denies unknown roles and viewer mutations",()=>{
 assert.equal(permits("viewer","read"),true);assert.equal(permits("viewer","write"),false);assert.equal(permits("editor","manage"),false);assert.equal(permits("owner","manage"),true);assert.equal(permits("constructor","read"),false);
});
test("workflow repository binds tenant and actor parameters and denies empty mutation",async()=>{
 const calls=[];const repo=workspaceRepository({query:async(sql,args)=>{calls.push({sql,args});return {rows:[],rowCount:0};}});
 assert.deepEqual(await repo.list("actor","tenant"),[]);
 await assert.rejects(repo.create("actor","tenant","Test",{nodes:[]}),/Forbidden/);
 assert.deepEqual(calls[0].args,["tenant","actor"]);assert.deepEqual(calls[1].args.slice(0,2),["tenant","actor"]);
});
