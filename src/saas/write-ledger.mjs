import {createHash} from "node:crypto";
export async function reserveWrite(client,{workspace,job,node,payload}){
 const hash=createHash("sha256").update(JSON.stringify(payload)).digest("hex");
 const q=await client.query("INSERT INTO workspace_write_operations(workspace_id,job_id,node_id,payload_hash,status) VALUES ($1,$2,$3,$4,'reserved') ON CONFLICT DO NOTHING RETURNING node_id",[workspace,job,node,hash]);
 if(q.rowCount!==1)throw Error("Write already attempted; reconcile externally");
 return hash;
}
export async function finishWrite(client,{workspace,job,node,hash,status}){
 if(!["completed","uncertain"].includes(status))throw Error("Invalid write status");
 const q=await client.query("UPDATE workspace_write_operations SET status=$5 WHERE workspace_id=$1 AND job_id=$2 AND node_id=$3 AND payload_hash=$4 AND status='reserved' RETURNING node_id",[workspace,job,node,hash,status]);
 if(q.rowCount!==1)throw Error("Write reservation lost");
}
