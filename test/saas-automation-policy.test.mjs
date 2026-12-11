import test from "node:test";
import assert from "node:assert/strict";
import {validateAutomation} from "../src/saas/automation-policy.mjs";
test("write policy requires unique direct approval and static target",()=>{
 const gate={id:"gate",type:"approval"},write={id:"write",type:"integration",dependsOn:["gate"],config:{provider:"github",operation:"github.issue.create",approvalId:"gate",repository:"fixture/repo",title:"Fixture",body:"Test"}};
 assert.doesNotThrow(()=>validateAutomation({nodes:[gate,write]}));
 assert.throws(()=>validateAutomation({nodes:[write]}),/approval/);
 assert.throws(()=>validateAutomation({nodes:[gate,write,{...write,id:"second"}]}),/approval/);
 assert.throws(()=>validateAutomation({nodes:[gate,{...write,config:{...write.config,repository:"../repo"}}]}),/configuration/);
 assert.throws(()=>validateAutomation({nodes:[{id:"x",type:"integration",config:{provider:"google",operation:"write"}}]}),/Unsupported/);
});
