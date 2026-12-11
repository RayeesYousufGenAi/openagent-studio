import {test} from "node:test";
import assert from "node:assert/strict";
import {writeIntent,executeApprovedWrite} from "../src/saas/approved-write.mjs";
test("approved payload cannot change and uncertain write cannot repeat",async()=>{
 const workflow={nodes:[{id:"gate",type:"approval"},{id:"write",type:"integration",dependsOn:["gate"],config:{provider:"github",operation:"github.issue.create",approvalId:"gate",repository:"owner/repo",title:"Test",body:"Fixture"}}]};
 const intent=writeIntent(workflow,"write"),approval={workspace:"w",job:"j",nodeId:"write",approvalId:"gate",hash:intent.hash};
 let reserved=false,calls=0,status;
 const pool={query:async(sql,args)=>{if(sql.startsWith("INSERT")){if(reserved)return {rowCount:0};reserved=true;return {rowCount:1};}status=args[4];return {rowCount:1};}};
 const options={workspace:"w",job:"j",workflow,nodeId:"write",approval,adapter:async()=>{calls++;throw Error("network");}};
 const changed=structuredClone(workflow);changed.nodes[1].config.title="Changed";
 await assert.rejects(executeApprovedWrite(pool,{...options,workflow:changed}),/Approval does not match/);
 assert.equal(calls,0);assert.equal(reserved,false);
 await assert.rejects(executeApprovedWrite(pool,options),/uncertain/);assert.equal(status,"uncertain");
 await assert.rejects(executeApprovedWrite(pool,options),/already attempted/);assert.equal(calls,1);
});
