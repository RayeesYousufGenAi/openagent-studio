import {tokenEnvelope} from "./google-tokens.mjs";
import {databaseOAuth} from "./oauth-db.mjs";
export function oauthFlow(pool,{key,execution,auth,config,fetcher=fetch}={}){
 const store=databaseOAuth(pool,{key});
 function settings(provider){
 if(provider!=="google"||!config?.clientId||!config?.clientSecret||!config?.redirectUri)throw Error("OAuth unavailable");
 const u=new URL(config.redirectUri);if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.pathname!=="/oauth/google/callback")throw Error("Invalid redirect");
 return config;
 }
 return {
 async begin(context){const c=settings(context.provider),s=await store.begin(context);
 const u=new URL("https://accounts.google.com/o/oauth2/v2/auth");u.search=new URLSearchParams({client_id:c.clientId,redirect_uri:c.redirectUri,response_type:"code",access_type:"offline",prompt:"consent",scope:"https://www.googleapis.com/auth/userinfo.profile",state:s.state,code_challenge:s.challenge,code_challenge_method:"S256"}).toString();return {authorizationUrl:u.href};},
 async finish(context,code){const c=settings(context.provider);if(typeof code!=="string"||!code||code.length>4096)throw Error("Invalid code");
 const verifier=await store.consume(context);
 const response=await fetcher("https://oauth2.googleapis.com/token",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),body:new URLSearchParams({client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:c.redirectUri,grant_type:"authorization_code",code,code_verifier:verifier})});
 if(!response.ok||!response.body)throw Error("Exchange failed");
 const reader=response.body.getReader();let size=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error("Exchange too large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(typeof data.access_token!=="string"||String(data.token_type).toLowerCase()!=="bearer")throw Error("Invalid token");
 if(await auth.validate(context.session)!==context.user)throw Error("Forbidden");
 return execution.setGoogleOAuth(context.user,context.workspace,tokenEnvelope(data));
 }
 };
}
