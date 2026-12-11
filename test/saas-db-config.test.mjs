import {test} from "node:test";
import assert from "node:assert/strict";
import {databaseOptions} from "../src/saas/db.mjs";
const env={OPENAGENT_DATABASE_URL:"postgres://studio:mock@db.example.com/studio",OPENAGENT_DATABASE_TLS:"verify-full"};
test("verified TLS requires trusted certificates and supports custom CA",()=>{
 assert.deepEqual(databaseOptions(env).ssl,{rejectUnauthorized:true});
 assert.deepEqual(databaseOptions({...env,OPENAGENT_DATABASE_CA_PEM:"mock-ca"}).ssl,{rejectUnauthorized:true,ca:"mock-ca"});
});
test("TLS override parameters are rejected",()=>{
 for(const query of ["sslmode=disable","ssl=false","sslrootcert=x","sslcert=x","sslkey=x","uselibpqcompat=true","%73slmode=no-verify"]){
  assert.throws(()=>databaseOptions({...env,OPENAGENT_DATABASE_URL:env.OPENAGENT_DATABASE_URL+"?"+query}),/override TLS/);
 }
});
test("invalid configuration fails without a connection",()=>{
 assert.throws(()=>databaseOptions({}),/required/);
 assert.throws(()=>databaseOptions({...env,OPENAGENT_DATABASE_TLS:"disable"}),/TLS mode/);
 assert.throws(()=>databaseOptions({...env,OPENAGENT_DATABASE_URL:"https://example.com"}),/Invalid database URL/);
 assert.equal(databaseOptions({...env,OPENAGENT_DATABASE_TLS:"local-preview"}).ssl,undefined);
});
