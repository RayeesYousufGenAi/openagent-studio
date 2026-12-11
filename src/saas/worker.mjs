import {cleanupRateLimits} from "./rate-limit.mjs";
import {connectDatabase} from "./db.mjs";
import {migrate} from "./migrate.mjs";
import {jobs} from "./jobs.mjs";
import {execution} from "./execution.mjs";
const key=process.env.OPENAGENT_SAAS_STORAGE_KEY;
if(!key)throw Error("Worker encryption key required");
const pool=await connectDatabase();
let stop=false,lastCleanup=0;
process.once("SIGTERM",()=>{stop=true;});process.once("SIGINT",()=>{stop=true;});
try{await migrate(pool);const queue=jobs(pool,{key,execution:execution(pool,{key,oauthConfig:{clientId:process.env.OPENAGENT_GOOGLE_CLIENT_ID,clientSecret:process.env.OPENAGENT_GOOGLE_CLIENT_SECRET}})});while(!stop){try{if(Date.now()-lastCleanup>=60000){await cleanupRateLimits(pool);lastCleanup=Date.now();}await queue.recover();await queue.tick();await queue.work();}catch{console.error("Queue operation failed");}if(!stop)await new Promise(r=>setTimeout(r,1000));}}finally{await pool.end();}
