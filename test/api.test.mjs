import test from "node:test";
import assert from "node:assert/strict";
import {createApi} from "../src/server.mjs";
test("authenticated local workflow API",async()=>{
 const token="a".repeat(32),server=createApi(token);
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 try{
 const base="http://127.0.0.1:"+server.address().port;
 assert.equal((await fetch(base+"/health")).status,200);
 assert.equal((await fetch(base+"/v1/run",{method:"POST"})).status,401);
 const response=await fetch(base+"/v1/run",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({workflow:{nodes:[{id:"a",type:"input"}]},input:{ok:true}})});
 assert.equal(response.status,200);assert.deepEqual((await response.json()).outputs.a,{ok:true});
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
