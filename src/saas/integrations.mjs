const endpoints=Object.freeze({github:"https://api.github.com/user",google:"https://www.googleapis.com/oauth2/v2/userinfo"});
export function createIntegrations({credentials={},fetcher=fetch,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 return async ({config={}})=>{
 const provider=config.provider;
 if((config.operation??"read")!=="read")throw Error("Write execution unavailable");
 if(provider!=="shopify"&&!Object.hasOwn(endpoints,provider))throw Error("Unsupported integration");
 const secret=credentials[provider];
 if(typeof secret!=="string"||!secret||/[\r\n]/.test(secret))throw Error("Integration credential required");
 let url=endpoints[provider],headers={Authorization:"Bearer "+secret,Accept:"application/json","User-Agent":"OpenAgent-Studio"};
 if(provider==="shopify"){const credential=JSON.parse(secret);if(typeof credential.shop!=="string"||!/^[a-z0-9][a-z0-9-]{0,62}\.myshopify\.com$/.test(credential.shop)||typeof credential.token!=="string"||!credential.token||/[\r\n]/.test(credential.token))throw Error("Invalid Shopify credential");url="https://"+credential.shop+"/admin/api/2026-10/graphql.json";headers={"X-Shopify-Access-Token":credential.token,Accept:"application/json","Content-Type":"application/json"};}
 let response;
 for(let attempt=0;attempt<3;attempt++){
 response=await fetcher(url,{method:provider==="shopify"?"POST":"GET",body:provider==="shopify"?JSON.stringify({query:"query ShopProfile { shop { id name } }"}):undefined,headers,redirect:"error",signal:AbortSignal.timeout(15000)});
 if(![502,503,504].includes(response.status)||attempt===2)break;
 await response.body?.cancel();await sleep(250*2**attempt);
 }
 if(!response.ok||!response.body)throw Error("Integration request failed");
 const reader=response.body.getReader();let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error("Integration response too large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
 if(!data||typeof data!=="object"||Array.isArray(data))throw Error("Invalid integration response");
 if(provider==="shopify"){if(data.errors?.length||!data.data?.shop||typeof data.data.shop!=="object")throw Error("Invalid shop response");return {provider,id:data.data.shop.id,name:data.data.shop.name};}
 return provider==="github"?{provider,id:data.id,login:data.login}:{provider,id:data.id,name:data.name};
 };
}
