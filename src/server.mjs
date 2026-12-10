import {createServer} from "node:http";
import {timingSafeEqual} from "node:crypto";
import {runWorkflow,builtinHandlers} from "./engine.mjs";
export function createApi(token){
 if(typeof token!=="string"||token.length<32)throw Error("API token must have at least 32 characters");
 const expected=Buffer.from("Bearer "+token);
 return createServer({requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(data));};
 if(req.method==="GET"&&req.url==="/health")return send(200,{status:"ok"});
 if(req.method!=="POST"||req.url!=="/v1/run")return send(404,{error:"Not found"});
 const supplied=Buffer.from(req.headers.authorization??"");
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return send(401,{error:"Unauthorized"});
 if(req.headers["content-type"]?.split(";")[0]!=="application/json")return send(415,{error:"JSON required"});
 try{
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>65536){send(413,{error:"Body too large"});return;}chunks.push(chunk);}
 const body=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 const result=await runWorkflow(body.workflow,body.input??{},builtinHandlers);
 return send(200,result);
 }catch{return send(400,{error:"Invalid workflow or request"});}
 });
}
