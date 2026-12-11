import {connectDatabase} from "./db.mjs";
import {migrate} from "./migrate.mjs";
import {createSaasApi} from "./server.mjs";
const pool=await connectDatabase();
try{await migrate(pool);const server=createSaasApi(pool,{key:process.env.OPENAGENT_SAAS_STORAGE_KEY,oauthConfig:{clientId:process.env.OPENAGENT_GOOGLE_CLIENT_ID,clientSecret:process.env.OPENAGENT_GOOGLE_CLIENT_SECRET,redirectUri:process.env.OPENAGENT_GOOGLE_REDIRECT_URI}});server.once("close",()=>pool.end());server.listen(Number(process.env.PORT??3001),"127.0.0.1",()=>console.log("SaaS preview listening on port "+server.address().port));}catch(e){await pool.end();throw e;}
