const valid=s=>typeof s==="string"&&s.length>0&&s.length<=4096&&!/[\r\n]/.test(s);
export function tokenEnvelope(data,previous,now=Date.now()){
 if(!valid(data.access_token)||String(data.token_type).toLowerCase()!=="bearer"||!Number.isInteger(data.expires_in)||data.expires_in<1||data.expires_in>86400)throw Error("Invalid token response");
 const refresh=data.refresh_token??previous?.refreshToken;
 if(!valid(refresh))throw Error("Refresh token required");
 return {version:1,accessToken:data.access_token,refreshToken:refresh,expiresAt:now+data.expires_in*1000};
}
export async function refreshGoogle(previous,config,fetcher=fetch,now=Date.now()){
 if(previous?.version!==1||!valid(previous.refreshToken)||!config?.clientId||!config?.clientSecret)throw Error("Refresh unavailable");
 if(previous.expiresAt>now+60000&&valid(previous.accessToken))return previous;
 const response=await fetcher("https://oauth2.googleapis.com/token",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),body:new URLSearchParams({grant_type:"refresh_token",refresh_token:previous.refreshToken,client_id:config.clientId,client_secret:config.clientSecret})});
 if(!response.ok||!response.body)throw Error("Refresh failed");
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error("Refresh response too large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 return tokenEnvelope(JSON.parse(Buffer.concat(chunks).toString("utf8")),previous,now);
}
