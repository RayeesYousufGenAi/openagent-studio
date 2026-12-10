import {summarizeUsage} from "./usage.mjs";
import {createAI} from "./ai.mjs";
import {readFileSync} from "node:fs";
import {createServer} from "node:http";
import {timingSafeEqual} from "node:crypto";
import {runWorkflow,builtinHandlers} from "./engine.mjs";
export function createApi(token,store){
 if(typeof token!=="string"||token.length<32)throw Error("API token must have at least 32 characters");
 const expected=Buffer.from("Bearer "+token);
 return createServer({requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(data));};
 if(req.method==="GET"&&req.url==="/health")return send(200,{status:"ok"});
 if(req.method==="GET"&&["/","/dashboard.js"].includes(req.url)){const js=req.url!=="/";res.writeHead(200,{"Content-Type":js?"text/javascript":"text/html","Cache-Control":"no-store","Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'","X-Content-Type-Options":"nosniff"});return res.end(readFileSync(new URL(js?"../public/dashboard.js":"../public/dashboard.html",import.meta.url)));}
 const supplied=Buffer.from(req.headers.authorization??"");
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return send(401,{error:"Unauthorized"});
 if(req.method==="GET"&&store&&req.url==="/v1/workflows")return send(200,store.listWorkflows());
 if(req.method==="GET"&&store&&req.url==="/v1/usage")return send(200,summarizeUsage(store.listRuns()));
 if(req.method==="GET"&&req.url==="/v1/templates")return send(200,JSON.parse(readFileSync(new URL("../templates/agents.json",import.meta.url),"utf8")));
 if(req.method==="GET"&&store&&req.url==="/v1/runs")return send(200,store.listRuns());
 if(req.method!=="POST"||!(req.url==="/v1/run"||(store&&req.url==="/v1/workflows")))return send(404,{error:"Not found"});
 if(req.headers["content-type"]?.split(";")[0]!=="application/json")return send(415,{error:"JSON required"});
 try{
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>65536){send(413,{error:"Body too large"});return;}chunks.push(chunk);}
 const body=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(req.url==="/v1/workflows")return send(201,store.addWorkflow(body.name,body.workflow));
 const result=await runWorkflow(body.workflow,body.input??{},{...builtinHandlers,ai:createAI(),approval:()=>{throw Error("Manual approval required; resume not implemented");}});
 if(store)store.addRun(result);
 return send(200,result);
 }catch{return send(400,{error:"Invalid workflow or request"});}
 });
}
