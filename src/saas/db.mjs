export async function connectDatabase(env=process.env){
 if(!env.OPENAGENT_DATABASE_URL)throw Error("OPENAGENT_DATABASE_URL required");
 const {Pool}=await import("pg");
 const pool=new Pool({connectionString:env.OPENAGENT_DATABASE_URL,max:10,connectionTimeoutMillis:5000,statement_timeout:10000});
 try{await pool.query("SELECT 1");return pool;}catch(e){await pool.end();throw e;}
}
