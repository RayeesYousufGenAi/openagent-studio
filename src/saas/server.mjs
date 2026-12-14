import {sandboxBilling} from "./sandbox-billing.mjs";
import {parseBetaLimits,verifyInviteCode,publicBetaSummary} from "./beta-limits.mjs";
import {accountChallenges} from "./account-challenges.mjs";
import {allowed as sharedAllowed} from "./rate-limit.mjs";
import {billingSummary} from "./entitlements.mjs";
import {branding,branded} from "../branding.mjs";
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {oauthFlow} from "./oauth-flow.mjs";
import {jobs} from "./jobs.mjs";
import {execution} from "./execution.mjs";
import {teams} from "./teams.mjs";
import {accounts} from "./accounts.mjs";
import {workspaceRepository} from "./workspaces.mjs";
export function clientAddress(req,trustProxy=false){
 if(trustProxy){
  const forwarded=req.headers["x-forwarded-for"];
  if(typeof forwarded==="string"){
   const parts=forwarded.split(",");
   const last=parts[parts.length-1]?.trim();
   if(last&&last.length<=64&&!/[\s\r\n]/.test(last))return last;
  }
 }
 return req.socket?.remoteAddress??"unknown";
}
export function createSaasApi(pool,{limit=10,windowMs=60000,key,fetcher,oauthConfig,deliverEmail,sandboxBillingSecret,requireVerifiedEmail=false,trustProxy=false,betaLimits=null,logger=()=>{}}={}){
 const exec=execution(pool,{key,fetcher,oauthConfig}),queue=jobs(pool,{key,execution:exec}),team=teams(pool),auth=accounts(pool),repo=workspaceRepository(pool);
 if(requireVerifiedEmail&&typeof deliverEmail!=="function")throw Error("Verified email enforcement requires delivery configuration");
 const challenges=accountChallenges(pool,{deliver:deliverEmail});
 const oauth=oauthFlow(pool,{key,execution:exec,auth,config:oauthConfig,fetcher});

 return createServer({requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Permissions-Policy":"camera=(), microphone=(), geolocation=()","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'"});res.end(JSON.stringify(data));};
 const path=req.url,pathname=path.split("?")[0],method=req.method,start=Date.now();
 res.once('finish',()=>{try{logger({event:'http_request',method:['GET','POST'].includes(method)?method:'OTHER',status:res.statusCode,durationMs:Date.now()-start});}catch{}});
 if(method==="GET"&&pathname==="/oauth/google/callback"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Permissions-Policy":"camera=(), microphone=(), geolocation=()","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'"});return res.end('<!doctype html><html><head><title>OAuth callback</title></head><body>Returning authorization…<script src="/oauth-callback.js"></script></body></html>');}
 if(method==="GET"&&pathname==="/v1/branding")return send(200,branding);
 if(method==="GET"&&pathname==="/v1/beta-limits")return send(200,publicBetaSummary(betaLimits));
 if(method==="GET"&&pathname==="/health")return send(200,{status:"ok"});
 if(method==="GET"&&pathname==="/ready"){try{await pool.query("SELECT 1");return send(200,{status:"ready"});}catch{return send(503,{status:"unavailable"});}}
 if(method==="GET"&&["/","/saas.js","/saas.css","/oauth-callback.js","/beta","/beta.css","/privacy","/terms","/guide","/guide.js","/favicon.svg","/robots.txt","/sitemap.xml"].includes(pathname)){try{const file=pathname==="/"?"saas.html":["/beta","/privacy","/terms","/guide"].includes(pathname)?pathname.slice(1)+".html":pathname.slice(1);const data=await readFile(new URL("../../public/"+file,import.meta.url));const contentType=file.endsWith(".html")?"text/html; charset=utf-8":file.endsWith(".css")?"text/css":file.endsWith(".js")?"text/javascript":file.endsWith(".svg")?"image/svg+xml":file.endsWith(".xml")?"application/xml; charset=utf-8":"text/plain; charset=utf-8";res.writeHead(200,{"Content-Type":contentType,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Permissions-Policy":"camera=(), microphone=(), geolocation=()","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});return res.end(data);}catch{return send(500,{error:"Console unavailable"});}}
 const hook=method==="POST"&&/^\/v1\/webhooks\/([a-f0-9-]{36})\/([a-f0-9-]{36})$/.exec(path);
 const billing=method==="POST"&&path==="/v1/billing/sandbox/webhook";
 if(billing&&!sandboxBillingSecret)return send(404,{error:"Not found"});
 const entry=method==="POST"&&["/v1/auth/register","/v1/auth/login","/v1/auth/verify/request","/v1/auth/verify/consume","/v1/auth/reset/request","/v1/auth/reset/consume"].includes(path);
 if(method==="GET"&&!pathname.startsWith("/v1/")&&(req.headers.accept??"").includes("text/html")){try{const data=await readFile(new URL("../../public/404.html",import.meta.url));res.writeHead(404,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","Permissions-Policy":"camera=(), microphone=(), geolocation=()","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});return res.end(data);}catch{}}
 try{
 if((entry||hook||billing)&&!await sharedAllowed(pool,clientAddress(req,trustProxy),limit,windowMs))return send(429,{error:"Too many attempts"});
 const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization??"")?.[1];
 const userId=(entry||hook||billing)?null:await auth.validate(token);
 if(!entry&&!hook&&!billing&&!userId)return send(401,{error:"Unauthorized"});
 if(requireVerifiedEmail&&userId&&!["/v1/auth/session","/v1/auth/logout"].includes(path)){const verified=await pool.query("SELECT email_verified_at FROM users WHERE id=$1",[userId]);if(!verified.rows[0]?.email_verified_at)return send(403,{error:"Email verification required"});}
 let body={},raw;
 if(method==="POST"){
 if(req.headers["content-type"]?.split(";")[0]!=="application/json")return send(415,{error:"JSON required"});
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>65536){send(413,{error:"Body too large"});return;}chunks.push(chunk);}
 raw=Buffer.concat(chunks);try{body=JSON.parse(raw.toString("utf8"));if(!body||typeof body!=="object"||Array.isArray(body))throw Error();}catch{return send(400,{error:"Invalid JSON"});}
 }
 if(billing){try{return send(200,await sandboxBilling(pool,{secret:sandboxBillingSecret,timestamp:req.headers["x-openagent-timestamp"],signature:req.headers["x-openagent-signature"],raw}));}catch{return send(403,{error:"Billing event denied"});}}
 if(hook){try{return send(202,await queue.webhook(hook[1],hook[2],req.headers["x-openagent-timestamp"],req.headers["x-openagent-signature"],raw,body));}catch(e){return send(e.message==="Replay"?409:403,{error:"Webhook denied"});}}
 if(entry&&/\/auth\/(verify|reset)\/(request|consume)$/.test(path)){const [,purpose,action]=/\/auth\/(verify|reset)\/(request|consume)$/.exec(path);if(action==="request"){if(!deliverEmail)return send(503,{error:"Email delivery unavailable"});try{await challenges.request(body.email,purpose);}catch{}return send(202,{status:"accepted"});}try{return send(200,await challenges.consume(body.token,purpose,body.password));}catch{return send(400,{error:"Invalid challenge"});}}
 if(entry){try{if(path.endsWith("/register")&&betaLimits?.inviteCode&&!verifyInviteCode(betaLimits.inviteCode,body.inviteCode))return send(403,{error:"Valid beta invite code required"});const result=path.endsWith("/register")?await auth.register(body.email,body.password,{maxUsers:betaLimits?.maxUsers}):await auth.login(body.email,body.password);return send(path.endsWith("/register")?201:200,result);}catch(e){return send(e.message==="Beta user capacity reached"?403:400,{error:e.message==="Beta user capacity reached"?e.message:"Account request failed"});}}
 if(method==="POST"&&path==="/v1/auth/logout"){await auth.logout(token);return send(200,{status:"revoked"});}
 if(method==="GET"&&path==="/v1/auth/session")return send(200,{userId});
 if(method==="GET"&&path==="/v1/workspaces"){const q=await pool.query("SELECT w.id,w.name,m.role FROM workspaces w JOIN memberships m ON m.workspace_id=w.id WHERE m.user_id=$1",[userId]);return send(200,q.rows);}
 try{
 if(method==="POST"&&path==="/v1/workspaces")return send(201,await team.create(userId,body.name,{maxWorkspacesPerUser:betaLimits?.maxWorkspacesPerUser}));
 if(method==="POST"&&path==="/v1/invitations/accept")return send(200,await team.accept(userId,body.token));
 const t=/^\/v1\/workspaces\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/(rename|members|invite|membership|audit)$/.exec(path);
 if(t){const [,id,op]=t;
 if(method==="GET"&&op==="members")return send(200,await team.members(userId,id));
 if(method==="GET"&&op==="audit")return send(200,await team.audit(userId,id));
 if(method==="POST"&&op==="rename")return send(200,await team.rename(userId,id,body.name));
 if(method==="POST"&&op==="invite")return send(201,await team.invite(userId,id,body.email,body.role));
 if(method==="POST"&&op==="membership")return send(200,await team.change(userId,id,body.userId,body.role));
 }
 }catch(e){return send(["Forbidden","Workspace limit reached"].includes(e.message)?403:400,{error:e.message==="Workspace limit reached"?e.message:"Workspace request denied"});}
 try{
 const o=/^\/v1\/workspaces\/([a-f0-9-]{36})\/oauth\/(begin|finish)$/.exec(path);
 if(o&&method==="POST"){const context={user:userId,session:token,workspace:o[1],provider:body.provider,state:body.state};return send(200,o[2]==="begin"?await oauth.begin(context):await oauth.finish(context,body.code));}
 const e=/^\/v1\/workspaces\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/(credentials|credentials\/delete|runs|usage|billing|run)$/.exec(path);
 if(e){const [,id,op]=e;
 if(method==="POST"&&op==="credentials/delete")return send(200,await exec.deleteCredential(userId,id,body.provider));
 if(method==="GET"&&op==="credentials")return send(200,await exec.credentials(userId,id));
 if(method==="POST"&&op==="credentials")return send(200,await exec.setCredential(userId,id,body.provider,body.secret));
 if(method==="GET"&&op==="runs")return send(200,await exec.runs(userId,id));
 if(method==="GET"&&op==="billing")return send(200,await billingSummary(pool,userId,id));
 if(method==="GET"&&op==="usage")return send(200,await exec.usage(userId,id));
 if(method==="POST"&&op==="run")return send(200,await exec.run(userId,id,body.workflowId,body.input));
 }
 }catch(e){return send(e.message==="Forbidden"?403:400,{error:"Execution request denied"});}
 try{
 const j=/^\/v1\/workspaces\/([a-f0-9-]{36})\/(jobs|approvals|webhooks|webhooks\/manage|jobs\/resolve|schedules|schedules\/remove)$/.exec(path);
 if(j){const [,id,op]=j;
 if(method==="GET"&&op==="approvals")return send(200,await queue.approvals(userId,id));
 if(method==="POST"&&op==="approvals")return send(200,await queue.decide(userId,id,body.id,body.decision));
 if(method==="POST"&&op==="webhooks/manage")return send(200,await queue.webhookManage(userId,id,body.id,body.decision));
 if(method==="POST"&&op==="webhooks")return send(201,await queue.webhookCreate(userId,id,body.workflowId));
 if(method==="POST"&&op==="jobs/resolve")return send(200,await queue.resolve(userId,id,body.id,body.decision,body.confirm));
 if(method==="GET"&&op==="jobs")return send(200,await queue.list(userId,id));
 if(method==="POST"&&op==="jobs")return send(202,await queue.enqueue(userId,id,body.workflowId,body.input,{maxConcurrentJobsPerWorkspace:betaLimits?.maxConcurrentJobsPerWorkspace}));
 if(method==="GET"&&op==="schedules")return send(200,await queue.schedules(userId,id));
 if(method==="POST"&&op==="schedules")return send(201,await queue.schedule(userId,id,body.workflowId,body.intervalMs));
 if(method==="POST"&&op==="schedules/remove")return send(200,await queue.removeSchedule(userId,id,body.id));
 }
 }catch(e){return send(e.message==="Concurrent execution limit reached"?429:e.message==="Forbidden"?403:400,{error:e.message==="Concurrent execution limit reached"?e.message:"Queue request denied"});}
 const match=/^\/v1\/workspaces\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})\/workflows$/.exec(path);
 if(match){const id=match[1];if(method==="GET")return send(200,(await repo.list(userId,id)).map(branded));if(method==="POST"){try{return send(201,await repo.create(userId,id,body.name,body.definition,{maxWorkflowsPerWorkspace:betaLimits?.maxWorkflowsPerWorkspace,maxNodesPerWorkflow:betaLimits?.maxNodesPerWorkflow}));}catch(e){return send(["Forbidden","Workflow limit reached"].includes(e.message)?403:400,{error:e.message==="Workflow limit reached"?e.message:"Workflow request denied"});}}}
 return send(404,{error:"Not found"});
 }catch{return send(500,{error:"Request failed"});}
 });
}
