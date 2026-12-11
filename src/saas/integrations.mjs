const endpoints=Object.freeze({github:"https://api.github.com/user",google:"https://www.googleapis.com/oauth2/v2/userinfo"});
export function createIntegrations({credentials={},fetcher=fetch}={}){
 return async ({config={}})=>{
 const provider=config.provider;
 if(!Object.hasOwn(endpoints,provider))throw Error("Unsupported integration");
 const secret=credentials[provider];
 if(typeof secret!=="string"||!secret||/[\r\n]/.test(secret))throw Error("Integration credential required");
 const response=await fetcher(endpoints[provider],{method:"GET",headers:{Authorization:"Bearer "+secret,Accept:"application/json","User-Agent":"OpenAgent-Studio"},redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!response.ok||!response.body)throw Error("Integration request failed");
 const reader=response.body.getReader();let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error("Integration response too large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(!data||typeof data!=="object"||Array.isArray(data))throw Error("Invalid integration response");
 return provider==="github"?{provider,id:data.id,login:data.login}:{provider,id:data.id,name:data.name};
 };
}
