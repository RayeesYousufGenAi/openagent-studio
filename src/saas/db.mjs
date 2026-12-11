export function databaseOptions(env=process.env){
 const connectionString=env.OPENAGENT_DATABASE_URL;
 if(!connectionString)throw Error("OPENAGENT_DATABASE_URL required");
 const options={connectionString,max:10,connectionTimeoutMillis:5000,statement_timeout:10000};
 if(env.OPENAGENT_DATABASE_TLS!==undefined&&!["verify-full","local-preview"].includes(env.OPENAGENT_DATABASE_TLS))throw Error("Invalid database TLS mode");
 if(env.OPENAGENT_DATABASE_TLS==="verify-full"){
  let url;try{url=new URL(connectionString);}catch{throw Error("Invalid database URL");}
  if(!["postgres:","postgresql:"].includes(url.protocol)||!url.hostname)throw Error("Invalid database URL");
  for(const key of url.searchParams.keys())if(/^(ssl|uselibpqcompat)/i.test(key))throw Error("Database URL must not override TLS configuration");
  options.ssl={rejectUnauthorized:true};
  if(env.OPENAGENT_DATABASE_CA_PEM)options.ssl.ca=env.OPENAGENT_DATABASE_CA_PEM;
 }
 return options;
}
export async function connectDatabase(env=process.env){
 const options=databaseOptions(env);
 const {Pool}=await import("pg");
 const pool=new Pool(options);
 try{await pool.query("SELECT 1");return pool;}catch(e){await pool.end();throw e;}
}
