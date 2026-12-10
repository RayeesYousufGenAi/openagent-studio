import test from "node:test";
import assert from "node:assert/strict";
import {runWorkflow,builtinHandlers} from "../src/engine.mjs";
test("dependency order",async()=>{const r=await runWorkflow({nodes:[{id:"b",type:"collect",dependsOn:["a"]},{id:"a",type:"input"}]},{hello:"world"},builtinHandlers);assert.deepEqual(r.outputs.b,{a:{hello:"world"}});});
test("cycle rejection",async()=>{await assert.rejects(runWorkflow({nodes:[{id:"a",type:"collect",dependsOn:["a"]}]},{},builtinHandlers),/cycle/);});
test("missing dependency",async()=>{await assert.rejects(runWorkflow({nodes:[{id:"a",type:"collect",dependsOn:["b"]}]},{},builtinHandlers),/Missing/);});
test("handler failure stops execution",async()=>{const r=await runWorkflow({nodes:[{id:"a",type:"fail"},{id:"b",type:"input",dependsOn:["a"]}]},{},{...builtinHandlers,fail:()=>{throw Error("failure")}});assert.equal(r.status,"failed");assert.equal(r.events.length,1);});
