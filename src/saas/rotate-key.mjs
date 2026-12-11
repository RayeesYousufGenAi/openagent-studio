import {createHmac} from "node:crypto";
import {createSeal} from "../seal.mjs";
import {connectDatabase} from "./db.mjs";
import {pathToFileURL} from "node:url";
export async function rotateKey(pool,oldKey,newKey){
 createSeal(oldKey);createSeal(newKey);if(oldKey.toLowerCase()===newKey.toLowerCase())throw Error("Keys must differ");
 const derive=(key,label)=>createSeal(createHmac("sha256",Buffer.from(key,"hex")).update(label).digest("hex"));
 const c=await pool.connect();let count=0;
 try{await c.query("BEGIN");await c.query("LOCK TABLE workspaces, workspace_credentials, workspace_jobs, workspace_runs, workspace_webhooks, oauth_transactions IN ACCESS EXCLUSIVE MODE");
 if((await c.query("SELECT 1 FROM workspace_runs WHERE status='running' UNION ALL SELECT 1 FROM workspace_jobs WHERE status='running' LIMIT 1")).rowCount)throw Error("Active execution");
 for(const [table,column,id,label] of [
 ["workspace_credentials","ciphertext","provider",r=>r.workspace_id+":"+r.provider],
 ["workspace_jobs","payload","id",r=>"job:"+r.workspace_id+":"+r.id],
 ["workspace_runs","checkpoint","id",r=>r.workspace_id+":checkpoint:"+r.id],
 ["workspace_webhooks","secret","id",r=>"job:"+r.workspace_id+":webhook:"+r.id]
 ]){const rows=(await c.query("SELECT workspace_id,"+id+","+column+" FROM "+table+" WHERE "+column+" IS NOT NULL")).rows;
 for(const row of rows){const context=label(row),value=derive(oldKey,context).decode(row[column]);await c.query("UPDATE "+table+" SET "+column+"=$3 WHERE workspace_id=$1 AND "+id+"=$2",[row.workspace_id,row[id],derive(newKey,context).encode(value)]);count++;}}
 await c.query("DELETE FROM oauth_transactions");
 await c.query("COMMIT");return count;
 }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.env.OPENAGENT_CONFIRM_OFFLINE_ROTATION!=="yes")throw Error("Stop all SaaS servers and workers before rotation");
 const pool=await connectDatabase();try{console.log("Rotated records:",await rotateKey(pool,process.env.OPENAGENT_SAAS_STORAGE_KEY,process.env.OPENAGENT_SAAS_NEW_STORAGE_KEY));}finally{await pool.end();}
}
