import test from "node:test";
import assert from "node:assert/strict";
import {branding,branded} from "../src/branding.mjs";
test("platform attribution is canonical and preserves user workflow",()=>{const record={name:"User agent",definition:{nodes:[]},branding:{platformCreator:"spoof"}};const result=branded(record);assert.equal(result.branding.platformCreator,"Rayees Yousuf");assert.equal(result.branding.creatorUrl,"https://github.com/RayeesYousufGenAi");assert.equal(result.definition,record.definition);assert.equal(record.branding.platformCreator,"spoof");assert.ok(Object.isFrozen(branding));});

import {readFileSync} from "node:fs";
test("every built-in template carries canonical platform credit",()=>{const templates=JSON.parse(readFileSync(new URL("../templates/agents.json",import.meta.url),"utf8"));assert.ok(templates.length>0);for(const template of templates)assert.deepEqual(template.branding,branding);});
