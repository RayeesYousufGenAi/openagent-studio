import {setTimeout as sleep} from "node:timers/promises";
const base=new URL(process.env.OPENAGENT_MONITOR_URL||"http://127.0.0.1:3000");
if(!["http:","https:"].includes(base.protocol)||base.username||base.password||base.search||base.hash)throw Error("Invalid monitor URL");
let failures=0,stopping=false;
process.on("SIGTERM",()=>{stopping=true;});process.on("SIGINT",()=>{stopping=true;});
async function probe(path){try{const r=await fetch(new URL(path,base),{redirect:"error",signal:AbortSignal.timeout(5000)});await r.body?.cancel();return r.status===200;}catch{return false;}}
do{
 const [live,ready]=await Promise.all([probe("/health"),probe("/ready")]);
 failures=ready?0:failures+1;
 console.log(JSON.stringify({event:"health_probe",live,ready,consecutiveFailures:failures,alert:!live||failures>=3}));
 if(process.argv.includes("--once")){process.exitCode=live&&ready?0:1;break;}
 if(!stopping)await sleep(30000);
}while(!stopping);
