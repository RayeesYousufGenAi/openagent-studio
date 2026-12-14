import {randomUUID} from "node:crypto";
const permissions={owner:["read","write","manage"],admin:["read","write","manage"],editor:["read","write"],viewer:["read"]};
export function permits(role,action){return Object.hasOwn(permissions,role)&&permissions[role].includes(action);}
export function workspaceRepository(pool){
 return {
 async list(userId,workspaceId){
 const result=await pool.query("SELECT w.id,w.name,w.definition,w.created_at FROM workspace_workflows w JOIN memberships m ON m.workspace_id=w.workspace_id WHERE w.workspace_id=$1 AND m.user_id=$2 ORDER BY w.created_at DESC",[workspaceId,userId]);
 return result.rows;
 },
 async create(userId,workspaceId,name,definition,{maxWorkflowsPerWorkspace,maxNodesPerWorkflow}={}){
 const nodeLimit=maxNodesPerWorkflow??100;
 if(typeof name!=="string"||!name.trim()||name.length>120||!Array.isArray(definition?.nodes)||definition.nodes.length>nodeLimit)throw Error("Invalid workflow");
 const sql="INSERT INTO workspace_workflows(workspace_id,id,name,definition) SELECT m.workspace_id,$3,$4,$5::jsonb FROM memberships m WHERE m.workspace_id=$1 AND m.user_id=$2 AND m.role IN ('owner','admin','editor') RETURNING id,name,definition,created_at";
 const params=[workspaceId,userId,randomUUID(),name,JSON.stringify(definition)];
 if(!maxWorkflowsPerWorkspace){
  const result=await pool.query(sql,params);
  if(!result.rowCount)throw Error("Forbidden");return result.rows[0];
 }
 const c=await pool.connect();
 try{
  await c.query("BEGIN");
  await c.query("SELECT id FROM workspaces WHERE id=$1 FOR UPDATE",[workspaceId]);
  const cnt=await c.query("SELECT count(*)::int AS count FROM workspace_workflows WHERE workspace_id=$1",[workspaceId]);
  if((cnt.rows[0]?.count??0)>=maxWorkflowsPerWorkspace)throw Error("Workflow limit reached");
  const result=await c.query(sql,params);
  if(!result.rowCount)throw Error("Forbidden");
  await c.query("COMMIT");
  return result.rows[0];
 }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
 }
 };
}
