import {createEmailDelivery} from "../src/saas/email.mjs";
export function preflight(env=process.env){
 const failures=[];
 if(!/^[a-f0-9]{64}$/i.test(env.OPENAGENT_SAAS_STORAGE_KEY??""))failures.push("Storage key missing or invalid");
 try{const url=new URL(env.OPENAGENT_DATABASE_URL);if(!["postgres:","postgresql:"].includes(url.protocol)||!url.hostname||!url.username||!url.password||url.pathname.length<2||url.searchParams.get("sslmode")!=="verify-full")throw Error();}catch{failures.push("Database URL requires credentials, database and sslmode=verify-full");}
 try{createEmailDelivery({apiKey:env.OPENAGENT_RESEND_API_KEY,from:env.OPENAGENT_EMAIL_FROM});}catch{failures.push("Email credentials or sender missing or invalid");}
 return {configurationValid:failures.length===0,failures,releaseApproved:false,liveConnectivityVerified:false};
}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href){
 const result=preflight();console.log(JSON.stringify(result));process.exitCode=result.configurationValid?0:1;
}
