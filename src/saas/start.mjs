import {saasConfig} from "./config.mjs";
import {connectDatabase} from "./db.mjs";
import {migrate} from "./migrate.mjs";
import {createSaasApi} from "./server.mjs";
import {createEmailDelivery} from "./email.mjs";
import {parseBetaLimits} from "./beta-limits.mjs";
const config=saasConfig();
const apiKey=process.env.OPENAGENT_RESEND_API_KEY,from=process.env.OPENAGENT_EMAIL_FROM;
const deliverEmail=apiKey!==undefined||from!==undefined?createEmailDelivery({apiKey,from}):undefined;
const pool=await connectDatabase();
try{await migrate(pool);const server=createSaasApi(pool,{key:config.key,deliverEmail,requireVerifiedEmail:!!deliverEmail,trustProxy:process.env.OPENAGENT_TRUST_PROXY==="1",betaLimits:parseBetaLimits(),oauthConfig:{clientId:process.env.OPENAGENT_GOOGLE_CLIENT_ID,clientSecret:process.env.OPENAGENT_GOOGLE_CLIENT_SECRET,redirectUri:process.env.OPENAGENT_GOOGLE_REDIRECT_URI}});server.once("close",()=>pool.end());server.listen(config.port,config.host,()=>console.log("SaaS preview listening on port "+server.address().port));}catch(e){await pool.end();throw e;}
