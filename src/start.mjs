import {createApi} from "./server.mjs";
import {createStore} from "./store.mjs";
import {startScheduler} from "./scheduler.mjs";
const port=Number(process.env.PORT??3000),token=process.env.OPENAGENT_TOKEN,store=createStore(process.env.OPENAGENT_DATA_DIR??".openagent-data");
const server=createApi(token,store);
server.listen(port,process.env.OPENAGENT_HOST??"127.0.0.1",()=>{
 console.log("OpenAgent API listening on port "+server.address().port);
 if(process.env.OPENAGENT_SCHEDULER==="1"){
 const scheduler=startScheduler({store,execute:async job=>{const workflow=store.listWorkflows().find(w=>w.id===job.workflowId)?.workflow;if(!workflow)return;const response=await fetch("http://127.0.0.1:"+server.address().port+"/v1/run",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({workflow}),signal:AbortSignal.timeout(180000)});if(!response.ok)throw Error("Scheduled run failed");await response.json();},onError:()=>console.error("Scheduled execution failed")});
 server.once("close",()=>scheduler.stop());
 }
});
