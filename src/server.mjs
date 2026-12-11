import {branding,branded} from "./branding.mjs";
import {verifyWebhook} from "./webhook.mjs";
import {createIntegrations} from "./integrations.mjs";
import {summarizeUsage} from "./usage.mjs";
import {createAI} from "./ai.mjs";
import {readFileSync} from "node:fs";
import {createServer} from "node:http";
import {timingSafeEqual} from "node:crypto";
import {runWorkflow,builtinHandlers} from "./engine.mjs";
export function createApi(token,store){
 if(typeof token!=="string"||token.length<32)throw Error("API token must have at least 32 characters");
 const active=new Set();
 const expected=Buffer.from("Bearer "+token);
 return createServer({requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(data));};
 if(req.method==="GET"&&req.url==="/v1/branding")return send(200,branding);
 if(req.method==="GET"&&req.url==="/health")return send(200,{status:"ok"});
 if(req.method==="GET"&&["/","/dashboard.js"].includes(req.url)){const js=req.url!=="/";res.writeHead(200,{"Content-Type":js?"text/javascript":"text/html","Cache-Control":"no-store","Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'","X-Content-Type-Options":"nosniff"});return res.end(readFileSync(new URL(js?"../public/dashboard.js":"../public/dashboard.html",import.meta.url)));}
 const supplied=Buffer.from(req.headers.authorization??"");
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return send(401,{error:"Unauthorized"});
 if(req.method==="GET"&&store&&req.url==="/v1/jobs")return send(200,store.listJobs());
 if(req.method==="GET"&&store&&req.url==="/v1/schedules")return send(200,store.listSchedules());
 if(req.method==="GET"&&store&&req.url==="/v1/interrupted")return send(200,store.listInterrupted().map(({id,createdAt})=>({id,createdAt})));
 if(req.method==="GET"&&store&&req.url==="/v1/approvals")return send(200,store.listApprovals());
 if(req.method==="GET"&&store&&req.url==="/v1/workflows")return send(200,store.listWorkflows().map(branded));
 if(req.method==="GET"&&store&&req.url==="/v1/usage")return send(200,summarizeUsage(store.listRuns()));
 if(req.method==="GET"&&req.url==="/v1/templates")return send(200,JSON.parse(readFileSync(new URL("../templates/agents.json",import.meta.url),"utf8")).map(branded));
 if(req.method==="GET"&&store&&req.url==="/v1/runs")return send(200,store.listRuns());
 if(req.method!=="POST"||!(req.url==="/v1/run"||(store&&["/v1/workflows","/v1/approvals/decide","/v1/schedules","/v1/schedules/remove","/v1/webhook","/v1/jobs/resolve","/v1/interrupted/resolve"].includes(req.url))))return send(404,{error:"Not found"});
 if(req.headers["content-type"]?.split(";")[0]!=="application/json")return send(415,{error:"JSON required"});
 let activeId;
 try{
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>65536){send(413,{error:"Body too large"});return;}chunks.push(chunk);}
 const raw=Buffer.concat(chunks);
 if(req.url==="/v1/webhook"){const signature=req.headers["x-openagent-signature"];if(!verifyWebhook({secret:process.env.OPENAGENT_WEBHOOK_SECRET,raw,timestamp:req.headers["x-openagent-timestamp"],signature}))return send(401,{error:"Invalid signature"});const event=JSON.parse(raw.toString("utf8"));const id=store.enqueueWebhook(signature,event.workflowId,event.input??{});if(!id)return send(409,{error:"Replay rejected"});return send(202,{status:"accepted",jobId:id});}
 const body=JSON.parse(raw.toString("utf8"));
 if(["/v1/jobs/resolve","/v1/interrupted/resolve"].includes(req.url)){if(!["retry","discard"].includes(body.decision)||body.confirm!==true)return send(400,{error:"Explicit confirmation required"});if(active.has(body.id))return send(409,{error:"Execution active"});const ok=req.url.includes("/jobs/")?store.resolveJob(body.id,body.decision):store.resolveInterrupted(body.id,body.decision);return send(ok?200:404,{status:ok?"resolved":"not found"});}
 if(req.url==="/v1/schedules")return send(201,store.addSchedule(body.workflowId,body.intervalMs));
 if(req.url==="/v1/schedules/remove"){store.removeSchedule(body.id);return send(200,{status:"removed"});}
 if(req.url==="/v1/workflows")return send(201,store.addWorkflow(body.name,body.workflow));
 let workflow=body.workflow,input=body.input??{},checkpoint=null;
 if(req.url==="/v1/approvals/decide"){
 if(!["approve","reject"].includes(body.decision)||typeof body.id!=="string")return send(400,{error:"Invalid decision"});
 const item=store.takeApproval(body.id);if(!item)return send(404,{error:"Approval not found"});
 activeId=item.id;active.add(activeId);
 if(body.decision==="reject"){store.finalizeExecution(item.workflow,item.input,{...item.result,status:"rejected"},{approvalId:item.id});return send(200,{status:"rejected"});}
 workflow=item.workflow;input=item.input;checkpoint={...item.result,approvedNode:item.result.approvalNode};
 }
 if(!store&&workflow?.nodes?.some(n=>n.type==="approval"))return send(400,{error:"Approval requires persistent storage"});
 const result=await executeWorkflow(store,workflow,input,checkpoint,{approvalId:activeId});
 return send(200,result);
 }catch{return send(400,{error:"Invalid workflow or request"});}finally{if(activeId)active.delete(activeId);}
 });
}

export async function executeWorkflow(store,workflow,input,checkpoint=null,ids={}){
 const completedAI=checkpoint?.events?.filter(e=>e.status==="completed"&&workflow.nodes.some(n=>n.id===e.id&&n.type==="ai")).length??0;
 const remaining=Math.max(0,Number(process.env.OPENAGENT_MAX_AI_CALLS??5)-completedAI);
 const result=await runWorkflow(workflow,input,{...builtinHandlers,integration:createIntegrations(),ai:createAI({env:{...process.env,OPENAGENT_MAX_AI_CALLS:String(remaining)}})},checkpoint);
 if(store){const id=store.finalizeExecution(workflow,input,result,ids);if(id)result.approvalId=id;}
 return result;
}
