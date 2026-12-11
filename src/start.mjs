import {createApi,executeWorkflow} from "./server.mjs";
import {createStore} from "./store.mjs";
import {startScheduler} from "./scheduler.mjs";
const port=Number(process.env.PORT??3000),token=process.env.OPENAGENT_TOKEN,store=createStore(process.env.OPENAGENT_DATA_DIR??".openagent-data");
store.recoverJobs();
const server=createApi(token,store);
server.listen(port,process.env.OPENAGENT_HOST??"127.0.0.1",()=>{
 console.log("OpenAgent API listening on port "+server.address().port);
 if(process.env.OPENAGENT_SCHEDULER==="1"||process.env.OPENAGENT_WEBHOOK_WORKER==="1"){
 const scheduler=startScheduler({store:{claimDueSchedules(now){if(process.env.OPENAGENT_SCHEDULER==="1")store.claimDueSchedules(now);const job=store.claimJob([...(process.env.OPENAGENT_SCHEDULER==="1"?["schedule"]:[]),...(process.env.OPENAGENT_WEBHOOK_WORKER==="1"?["webhook"]:[])]);return job?[job]:[];}},execute:async job=>{const workflow=store.listWorkflows().find(w=>w.id===job.workflowId)?.workflow;try{if(!workflow)throw Error("Missing workflow");await executeWorkflow(store,workflow,job.input,null,{jobId:job.id});}catch(e){store.markUncertain(job.id);throw e;}},onError:()=>console.error("Scheduled execution failed")});
 server.once("close",()=>scheduler.stop());
 }
});
