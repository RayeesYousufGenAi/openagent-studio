export function saasConfig(env=process.env){
 const port=Number(env.PORT??3001),host=env.OPENAGENT_SAAS_HOST??"127.0.0.1";
 if(!Number.isInteger(port)||port<1||port>65535)throw Error("Invalid SaaS port");
 if(!["127.0.0.1","0.0.0.0","::1"].includes(host))throw Error("Invalid SaaS bind address");
 const key=env.OPENAGENT_SAAS_STORAGE_KEY;
 if(!/^[a-f0-9]{64}$/i.test(key??""))throw Error("SaaS storage key required");
 if(env.NODE_ENV==="production")throw Error("Production SaaS startup blocked pending verified email delivery and release acceptance");
 return {port,host,key};
}
