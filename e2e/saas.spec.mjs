import {test,expect} from "@playwright/test";
import {randomUUID} from "node:crypto";
import {connectDatabase} from "../src/saas/db.mjs";
import {migrate} from "../src/saas/migrate.mjs";
import {createSaasApi} from "../src/saas/server.mjs";
import {once} from "node:events";
let pool,server,base;const mockMail=[];
test.beforeAll(async()=>{pool=await connectDatabase();await migrate(pool);await pool.query("DELETE FROM shared_rate_limits");server=createSaasApi(pool,{key:"ab".repeat(32),limit:1000,deliverEmail:async message=>mockMail.push(message)});server.listen(0,"127.0.0.1");await once(server,"listening");base="http://127.0.0.1:"+server.address().port;});
test.afterAll(async()=>{if(server)await new Promise(r=>server.close(r));if(pool)await pool.end();});
for(const viewport of [{width:1440,height:900},{width:768,height:1024},{width:390,height:844}])test("workspace console "+viewport.width,async({page})=>{
 await page.setViewportSize(viewport);await page.goto(base);const email=randomUUID()+"@example.test";await page.locator("#login").getByLabel("Email",{exact:true}).fill(email);await page.locator("#login").getByLabel("Password",{exact:true}).fill("long-password-123");await page.getByRole("button",{name:"Register",exact:true}).click();await expect(page.getByRole("heading",{name:"Workflows",exact:true})).toBeVisible();
 await page.getByLabel("New workspace").fill("Second workspace");await page.getByRole("button",{name:"Create workspace",exact:true}).click();await expect(page.locator("#workspace option")).toHaveCount(2);await page.locator("#workspace").selectOption({label:"Second workspace (owner)"});
 const form=page.locator("form").filter({has:page.getByRole("button",{name:"Create workflow",exact:true})});await form.getByLabel("name",{exact:true}).fill("Browser workflow");await form.getByRole("button").click();await expect(page.locator("article").filter({has:page.getByRole("heading",{name:"Workflows",exact:true})}).locator(".records")).toContainText("Browser workflow");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:"test-results/saas-"+viewport.width+".png",fullPage:true});await page.getByRole("button",{name:"Sign out"}).click();await expect(page.getByRole("button",{name:"Sign in"})).toBeVisible();await page.locator("#login").getByLabel("Email",{exact:true}).fill(email);await page.locator("#login").getByLabel("Password",{exact:true}).fill("long-password-123");await page.getByRole("button",{name:"Sign in"}).click();await expect(page.locator("#workspace option")).toHaveCount(2);
});

test("viewer controls and server authorization",async({page,request})=>{
 const register=async()=>{const email=randomUUID()+"@example.test",password="long-password-123";const res=await request.post(base+"/v1/auth/register",{data:{email,password}});expect(res.status()).toBe(201);return {...await res.json(),email,password};};
 const owner=await register(),viewer=await register();
 const invite=await request.post(base+"/v1/workspaces/"+owner.workspaceId+"/invite",{headers:{Authorization:"Bearer "+owner.token},data:{email:viewer.email,role:"viewer"}});expect(invite.status()).toBe(201);
 const accepted=await request.post(base+"/v1/invitations/accept",{headers:{Authorization:"Bearer "+viewer.token},data:{token:(await invite.json()).token}});expect(accepted.status()).toBe(200);
 await page.goto(base);await page.locator("#login").getByLabel("Email",{exact:true}).fill(viewer.email);await page.locator("#login").getByLabel("Password",{exact:true}).fill(viewer.password);await page.getByRole("button",{name:"Sign in"}).click();await expect(page.locator("#workspace option")).toHaveCount(2);await page.locator("#workspace").selectOption(owner.workspaceId);
 await expect(page.getByRole("heading",{name:"Workflows",exact:true})).toBeVisible();await expect(page.getByRole("button",{name:"Create workflow",exact:true})).toHaveCount(0);await expect(page.getByRole("heading",{name:"Credentials",exact:true})).toHaveCount(0);
 const denied=await request.post(base+"/v1/workspaces/"+owner.workspaceId+"/workflows",{headers:{Authorization:"Bearer "+viewer.token},data:{name:"Denied",definition:{nodes:[]}}});expect(denied.status()).toBe(403);
});

test("logout revokes actual bearer session",async({page,request})=>{
 await page.goto(base);await page.locator("#login").getByLabel("Email",{exact:true}).fill(randomUUID()+"@example.test");await page.locator("#login").getByLabel("Password",{exact:true}).fill("long-password-123");
 const response=page.waitForResponse(r=>r.url().endsWith("/v1/auth/register")&&r.status()===201);await page.getByRole("button",{name:"Register",exact:true}).click();const {token}=await (await response).json();
 await expect(page.getByRole("heading",{name:"Workflows",exact:true})).toBeVisible();
 const headers={Authorization:"Bearer "+token};expect((await request.get(base+"/v1/auth/session",{headers})).status()).toBe(200);
 const logout=page.waitForResponse(r=>r.url().endsWith("/v1/auth/logout"));await page.getByRole("button",{name:"Sign out"}).click();expect((await logout).status()).toBe(200);
 expect((await request.get(base+"/v1/auth/session",{headers})).status()).toBe(401);
});

test("owner workflow selector, execution and schedule lifecycle",async({page})=>{
 await page.goto(base);await page.locator("#login").getByLabel("Email",{exact:true}).fill(randomUUID()+"@example.test");await page.locator("#login").getByLabel("Password",{exact:true}).fill("long-password-123");await page.getByRole("button",{name:"Register",exact:true}).click();
 const form=name=>page.locator("form").filter({has:page.getByRole("button",{name,exact:true})});
 await form("Create workflow").getByLabel("name",{exact:true}).fill("Selector workflow");await form("Create workflow").getByRole("button").click();
 await expect(form("Run now").getByLabel("workflowId").locator("option")).toHaveCount(2);await form("Run now").getByLabel("workflowId").selectOption({label:"Selector workflow"});await form("Run now").getByRole("button").click();
 await expect(page.locator("#panel-run-history .records")).toContainText("completed");
 await page.getByRole("navigation",{name:"Workspace sections"}).getByRole("link",{name:"Schedules",exact:true}).click();
 await form("Create schedule").getByLabel("workflowId").selectOption({label:"Selector workflow"});await form("Create schedule").getByLabel("intervalMs").fill("60000");await form("Create schedule").getByRole("button").click();await expect(page.locator("#panel-schedules .records")).toContainText("60000");
 await form("Queue execution").getByLabel("workflowId").selectOption({label:"Selector workflow"});await form("Queue execution").getByRole("button").click();await expect(page.locator("#panel-jobs .records")).toContainText("queued");
});

test("credential and webhook lifecycle through owner console",async({page})=>{
 await page.goto(base);await page.locator("#login").getByLabel("Email",{exact:true}).fill(randomUUID()+"@example.test");await page.locator("#login").getByLabel("Password",{exact:true}).fill("long-password-123");await page.getByRole("button",{name:"Register",exact:true}).click();
 const form=name=>page.locator("form").filter({has:page.getByRole("button",{name,exact:true})});
 await form("Save credential").getByLabel("provider").fill("openai");await form("Save credential").getByLabel("secret").fill("test-only-secret");await form("Save credential").getByRole("button").click();await expect(page.locator("#panel-credentials .records")).toContainText("openai");await expect(page.locator("#panel-credentials .records")).not.toContainText("test-only-secret");
 await form("Delete credential").getByLabel("provider").fill("openai");await form("Delete credential").getByRole("button").click();await expect(page.locator("#panel-credentials .records")).toContainText("No records yet");
 await form("Create workflow").getByLabel("name",{exact:true}).fill("Webhook workflow");await form("Create workflow").getByRole("button").click();await form("Create webhook").getByLabel("workflowId").selectOption({label:"Webhook workflow"});await form("Create webhook").getByRole("button").click();await expect(page.locator("#status")).toContainText("secret");
 const hook=JSON.parse(await page.locator("#status").textContent());await form("Rotate or revoke webhook").getByLabel("id",{exact:true}).fill(hook.id);await form("Rotate or revoke webhook").getByLabel("decision").fill("revoke");await form("Rotate or revoke webhook").getByRole("button").click();await expect(page.locator("#status")).toContainText("revoked");
});

test("owner approval and team invitation controls",async({page,request})=>{
 const email=randomUUID()+"@example.test",password="long-password-123";
 await page.goto(base);await page.locator("#login").getByLabel("Email",{exact:true}).fill(email);await page.locator("#login").getByLabel("Password",{exact:true}).fill(password);
 const response=page.waitForResponse(r=>r.url().endsWith("/v1/auth/register")&&r.status()===201);
 await page.getByRole("button",{name:"Register",exact:true}).click();const owner=await (await response).json();
 const form=name=>page.locator("form").filter({has:page.getByRole("button",{name,exact:true})});
 await form("Create workflow").getByLabel("name",{exact:true}).fill("Approval workflow");await form("Create workflow").getByLabel("definition").fill(JSON.stringify({nodes:[{id:"gate",type:"approval"}]}));await form("Create workflow").getByRole("button").click();
 await form("Queue execution").getByLabel("workflowId").selectOption({label:"Approval workflow"});await form("Queue execution").getByRole("button").click();await expect(page.locator("#panel-jobs .records")).toContainText("queued");
 const {jobs}=await import("../src/saas/jobs.mjs"),{execution}=await import("../src/saas/execution.mjs");const key="ab".repeat(32),queue=jobs(pool,{key,execution:execution(pool,{key})});
 // Drain earlier fixture jobs before this approval.
 for(let i=0;i<20;i++){if((await queue.approvals(owner.userId,owner.workspaceId)).length)break;if(!await queue.work())break;}
 const [approval]=await queue.approvals(owner.userId,owner.workspaceId);expect(approval).toBeTruthy();
 await form("Decide approval").getByLabel("id",{exact:true}).fill(approval.id);await form("Decide approval").getByLabel("decision").fill("approve");await form("Decide approval").getByRole("button").click();await expect(page.locator("#status")).toContainText("approve");
 await form("Invite member").getByLabel("email").fill(randomUUID()+"@example.test");await form("Invite member").getByLabel("role").fill("viewer");await form("Invite member").getByRole("button").click();await expect(page.locator("#status")).toContainText("token");
});

test("OAuth callback strips authorization query and relays to opener",async({page})=>{
 await page.goto(base);await page.evaluate(()=>{window.addEventListener("message",e=>{if(e.origin===location.origin)window.callbackResult=e.data;});});
 const opened=page.waitForEvent("popup");await page.evaluate(()=>window.open("/oauth/google/callback?state=fixture-state&code=fixture-code","_blank"));const popup=await opened;
 await expect(popup).toHaveURL(base+"/oauth/google/callback");await expect.poll(()=>page.evaluate(()=>window.callbackResult)).toEqual({type:"openagent-google-oauth",state:"fixture-state",code:"fixture-code",error:false});await popup.close();
});

test("account recovery forms are accessible and submit safely",async({page})=>{await page.goto(base);await page.getByText("Verify email or recover password",{exact:true}).click();const form=page.locator('[data-challenge="reset/request"]');await form.getByLabel("Email",{exact:true}).fill("unknown@example.test");await page.route("**/v1/auth/reset/request",route=>route.fulfill({status:202,contentType:"application/json",body:'{"status":"accepted"}'}));await form.getByRole("button",{name:"Request password reset"}).click();await expect(page.locator("#status")).toContainText("If eligible");await expect(form.getByLabel("Email",{exact:true})).toHaveValue("");});

test("real browser verification and recovery with mocked email",async({page,request})=>{
 const email=randomUUID()+"@example.test",password="original-password-123",next="replacement-password-456";
 const a=await request.post(base+"/v1/auth/register",{data:{email,password}});expect(a.status()).toBe(201);const {token}=await a.json();
 await page.goto(base);await page.getByText("Verify email or recover password",{exact:true}).click();
 const form=action=>page.locator('[data-challenge="'+action+'"]');
 async function send(action,button){await form(action).getByRole("button",{name:button,exact:true}).click();}
 await form("verify/request").getByLabel("Email",{exact:true}).fill(email);await send("verify/request","Request verification");await expect(page.locator("#status")).toContainText("If eligible");
 const v=mockMail.find(m=>m.email===email&&m.purpose==="verify");expect(v).toBeTruthy();
 await form("verify/consume").getByLabel("Verification token").fill(v.token);await send("verify/consume","Verify email");await expect(page.locator("#status")).toContainText("completed");
 await form("reset/request").getByLabel("Email",{exact:true}).fill(email);await send("reset/request","Request password reset");await expect(page.locator("#status")).toContainText("If eligible");
 const reset=mockMail.find(m=>m.email===email&&m.purpose==="reset");expect(reset).toBeTruthy();
 await form("reset/consume").getByLabel("Reset token").fill(reset.token);await form("reset/consume").getByLabel("New password").fill(next);await send("reset/consume","Reset password");await expect(page.locator("#status")).toContainText("completed");
 expect((await request.get(base+"/v1/auth/session",{headers:{authorization:"Bearer "+token}})).status()).toBe(401);
 await page.locator("#login").getByLabel("Email",{exact:true}).fill(email);await page.locator("#login").getByLabel("Password",{exact:true}).fill(next);await page.getByRole("button",{name:"Sign in",exact:true}).click();await expect(page.getByRole("heading",{name:"Workflows",exact:true})).toBeVisible();
});

test("restricted account can verify and enter workspace",async({page})=>{
 const mail=[],restricted=createSaasApi(pool,{key:"ab".repeat(32),limit:1000,requireVerifiedEmail:true,deliverEmail:async m=>mail.push(m)});
 restricted.listen(0,"127.0.0.1");await once(restricted,"listening");
 try{
 const email=randomUUID()+"@example.test";await page.goto("http://127.0.0.1:"+restricted.address().port);
 await page.locator("#login").getByLabel("Email",{exact:true}).fill(email);
 await page.locator("#login").getByLabel("Password",{exact:true}).fill("long-password-123");
 await page.getByRole("button",{name:"Register",exact:true}).click();
 await expect(page.locator("#status")).toContainText("Email verification required");
 await expect(page.locator("#studio")).toBeHidden();await expect(page.locator("#login")).toBeHidden();
 const request=page.locator('[data-challenge="verify/request"]');
 await request.getByLabel("Email",{exact:true}).fill(email);await request.getByRole("button").click();
 await expect(page.locator("#status")).toContainText("If eligible");
 expect(mail).toHaveLength(1);
 const consume=page.locator('[data-challenge="verify/consume"]');await consume.getByLabel("Verification token").fill(mail[0].token);await consume.getByRole("button").click();
 await expect(page.getByRole("heading",{name:"Workflows",exact:true})).toBeVisible();
 }finally{await new Promise(resolve=>restricted.close(resolve));}
});

for(const width of [390,1440])test("beta website and legal navigation "+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.goto(base+"/beta");
 await expect(page.getByRole("heading",{level:1})).toContainText("Build AI workflows");
 await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content","noindex,nofollow");
 for(const [label,path] of [["Privacy draft","/privacy"],["Terms draft","/terms"],["Guide","/guide"]]){
 await page.goto(base+"/beta");await page.getByRole("link",{name:label,exact:true}).click();await expect(page).toHaveURL(base+path);await expect(page.getByRole("heading",{level:1})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.goto(base+"/beta");expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:"artifacts/beta-"+width+".png",fullPage:true});
});

test("beta onboarding checklist updates progress",async({page})=>{
 await page.goto(base+"/guide");
 await expect(page.locator("#setup-count")).toHaveText("0 of 4 complete");
 for(const box of await page.locator("#setup-checklist input").all())await box.check();
 await expect(page.locator("#setup-count")).toHaveText("4 of 4 complete");
 await expect(page.locator("#setup-progress")).toHaveAttribute("value","4");
 await page.locator("#setup-checklist input").first().uncheck();
 await expect(page.locator("#setup-count")).toHaveText("3 of 4 complete");
});
