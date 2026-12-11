import {test,expect} from "@playwright/test";
test("save workflow and create/remove schedule",async({page})=>{await page.goto("http://127.0.0.1:3000");await page.locator("#token").fill("test-token-123456789012345678901234567890");await page.locator("#save").click();await expect(page.locator("#status")).toHaveText("Done");await page.locator("#scheduleAdd").click();await expect(page.locator("#schedules")).toContainText("Demo");await page.locator("#schedules button").click();await expect(page.locator("#schedules")).toBeEmpty();});

test("approve and reject workflows through dashboard",async({page})=>{
 await page.goto("http://127.0.0.1:3000");
 await page.locator("#token").fill("test-token-123456789012345678901234567890");
 await page.locator("#kind").selectOption("approval");
 await page.locator("#add").click();
 await page.locator("#run").click();
 await expect(page.locator("#approvals button").filter({hasText:"approve"})).toHaveCount(1);
 page.on("dialog",d=>d.accept());
 await page.locator("#approvals button").filter({hasText:"approve"}).click();
 await expect(page.locator("#approvals")).toBeEmpty();
 await expect(page.locator("#runs")).toContainText("completed");
 await page.locator("#run").click();
 await expect(page.locator("#approvals button").filter({hasText:"reject"})).toHaveCount(1);
 await page.locator("#approvals button").filter({hasText:"reject"}).click();
 await expect(page.locator("#approvals")).toBeEmpty();
 await expect(page.locator("#runs")).toContainText("rejected");
});

import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createStore} from "../src/store.mjs";
test("operator recovery requires confirmation and persists retry and discard",async({page})=>{
 const dir=mkdtempSync(join(tmpdir(),"browser-recovery-")),token="t".repeat(32);let child;
 try{
 const s=createStore(dir,""),w=s.addWorkflow("Recovery",{nodes:[{id:"input",type:"input"}]});
 const a=s.enqueueWebhook("a".repeat(64),w.id,{}),b=s.enqueueWebhook("b".repeat(64),w.id,{});
 s.claimJob();s.claimJob();
 child=spawn(process.execPath,["src/start.mjs"],{env:{...process.env,PORT:"0",OPENAGENT_HOST:"127.0.0.1",OPENAGENT_TOKEN:token,OPENAGENT_DATA_DIR:dir,OPENAGENT_STORAGE_KEY:"",OPENAGENT_SCHEDULER:"0",OPENAGENT_WEBHOOK_WORKER:"0"},stdio:["ignore","pipe","pipe"]});
 let log="";child.stdout.on("data",d=>log+=d);
 await expect.poll(()=>log,{timeout:10000}).toMatch(/listening on port (\d+)/);
 await page.goto("http://127.0.0.1:"+log.match(/listening on port (\d+)/)[1]);
 await page.locator("#token").fill(token);await page.locator("#refresh").click();
 const row=page.locator("#jobs p").filter({hasText:a}),other=page.locator("#jobs p").filter({hasText:b});
 await expect(row).toContainText("uncertain");
 page.once("dialog",d=>d.dismiss());await row.getByRole("button",{name:"retry"}).click();
 await expect(row).toContainText("uncertain");
 page.once("dialog",d=>d.accept());await row.getByRole("button",{name:"retry"}).click();
 await expect(row).toContainText("queued");
 page.once("dialog",d=>d.accept());await other.getByRole("button",{name:"discard"}).click();
 await expect(other).toHaveCount(0);
 const jobs=createStore(dir,"").listJobs();expect(jobs.map(j=>[j.id,j.status])).toEqual([[a,"queued"]]);
 }finally{if(child&&child.exitCode===null&&child.signalCode===null){const done=once(child,"exit");child.kill("SIGKILL");await done;}rmSync(dir,{recursive:true,force:true});}
});

test("responsive workspace and theme preference",async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto("http://127.0.0.1:3000");
 await page.locator("#token").fill("test-token-123456789012345678901234567890");
 await page.locator("#refresh").click();
 await expect(page.locator("#metricWorkflows")).toHaveText(/^\d+$/);
 const initial=await page.locator("html").getAttribute("data-theme");
 const next=initial==="dark"?"light":"dark";
 await page.locator("#theme").click();
 await expect(page.locator("html")).toHaveAttribute("data-theme",next);
 await page.reload();
 await expect(page.locator("html")).toHaveAttribute("data-theme",next);
 await page.screenshot({path:"test-results/workspace-desktop.png",fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await expect(page.locator("#canvas")).toBeVisible();
 await page.screenshot({path:"test-results/workspace-mobile.png",fullPage:true});
});

test("canvas controls and search",async({page})=>{
 await page.goto("http://127.0.0.1:3000");
 await page.locator("#add").click();await expect(page.locator(".node")).toHaveCount(2);
 await page.getByRole("button",{name:"Undo",exact:true}).click();await expect(page.locator(".node")).toHaveCount(1);
 await page.getByRole("button",{name:"Redo",exact:true}).click();await expect(page.locator(".node")).toHaveCount(2);
 await page.getByRole("button",{name:"+",exact:true}).click();await expect(page.locator("#graph")).toHaveCSS("zoom","1.1");
 await page.getByRole("button",{name:"Reset view",exact:true}).click();
 await page.getByRole("button",{name:"Auto layout",exact:true}).click();
 await page.locator("#token").fill("test-token-123456789012345678901234567890");
 await page.locator("#refresh").click();await expect(page.locator("#status")).toHaveText("Done");
 await page.locator("#workflowSearch").fill("no-match-unique-123");await expect(page.locator("#saved option")).toHaveCount(0);await expect(page.locator("#load")).toBeDisabled();
 await page.locator("#workflowSearch").fill("Demo");await expect(page.locator("#saved option").first()).toHaveText("Demo");
 await expect(page.locator("#usageSummary")).toContainText("Retained runs:");
});
test("touch drag moves a node",async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{const page=await context.newPage();await page.goto("http://127.0.0.1:3000");const node=page.locator(".node").first();await node.scrollIntoViewIfNeeded();const box=await node.boundingBox();const client=await context.newCDPSession(page);const x=box.x+30,y=box.y+20;
 await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
 await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+45,y:y+30}]});
 await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 await expect.poll(async()=>JSON.parse(await page.locator("#definition").inputValue()).nodes[0].x).toBeGreaterThan(30);
 }finally{await context.close();}
});
