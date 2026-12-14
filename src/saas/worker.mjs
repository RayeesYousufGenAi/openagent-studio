import {cleanupRateLimits} from "./rate-limit.mjs";
import {connectDatabase} from "./db.mjs";
import {migrate} from "./migrate.mjs";
import {jobs,cleanupRetention} from "./jobs.mjs";
import {execution} from "./execution.mjs";
const key=process.env.OPENAGENT_SAAS_STORAGE_KEY;
if(!/^[a-f0-9]{64}$/i.test(key??""))throw Error("Worker encryption key required");
if(process.env.NODE_ENV==="production")throw Error("Production SaaS worker startup blocked pending release acceptance");
const pool=await connectDatabase();
let stop=false,lastCleanup=0;
process.once("SIGTERM",()=>{stop=true;});process.once("SIGINT",()=>{stop=true;});
try{await migrate(pool);const retentionDays=Number(process.env.OPENAGENT_RETENTION_DAYS??30);const queue=jobs(pool,{key,execution:execution(pool,{key,oauthConfig:{clientId:process.env.OPENAGENT_GOOGLE_CLIENT_ID,clientSecret:process.env.OPENAGENT_GOOGLE_CLIENT_SECRET}})});while(!stop){try{if(Date.now()-lastCleanup>=60000){await cleanupRateLimits(pool);await cleanupRetention(pool,retentionDays);lastCleanup=Date.now();}await queue.recover();await queue.tick();await queue.work();}catch{console.error("Queue operation failed");}if(!stop)await new Promise(r=>setTimeout(r,1000));}}finally{await pool.end();}
