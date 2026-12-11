import {randomUUID} from "node:crypto";
import {newSession,sessionHash} from "./auth.mjs";
const deny=()=>{throw Error("Forbidden");};
const roles=["admin","editor","viewer"];
function nameOf(name){if(typeof name!=="string"||!name.trim()||name.length>120)throw Error("Invalid name");return name.trim();}
export function teams(pool){
 async function tx(fn){const c=await pool.connect();try{await c.query("BEGIN");const result=await fn(c);await c.query("COMMIT");return result;}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}}
 async function lock(c,id){const q=await c.query("SELECT id FROM workspaces WHERE id=$1 FOR UPDATE",[id]);if(!q.rowCount)deny();}
 async function role(c,id,user){return (await c.query("SELECT role FROM memberships WHERE workspace_id=$1 AND user_id=$2",[id,user])).rows[0]?.role;}
 async function manager(c,id,user){const r=await role(c,id,user);if(!["owner","admin"].includes(r))deny();return r;}
 async function audit(c,id,user,action,target){await c.query("INSERT INTO workspace_audit(workspace_id,actor_id,action,target) VALUES ($1,$2,$3,$4)",[id,user,action,target]);}
 return {
 create(user,name){return tx(async c=>{const id=randomUUID();name=nameOf(name);await c.query("INSERT INTO workspaces(id,name) VALUES ($1,$2)",[id,name]);await c.query("INSERT INTO memberships(workspace_id,user_id,role) VALUES ($1,$2,'owner')",[id,user]);await audit(c,id,user,"workspace.create",id);return {id,name};});},
 rename(user,id,name){return tx(async c=>{await lock(c,id);await manager(c,id,user);name=nameOf(name);await c.query("UPDATE workspaces SET name=$2 WHERE id=$1",[id,name]);await audit(c,id,user,"workspace.rename",id);return {id,name};});},
 members(user,id){return tx(async c=>{await lock(c,id);if(!await role(c,id,user))deny();return (await c.query("SELECT user_id,role FROM memberships WHERE workspace_id=$1",[id])).rows;});},
 invite(user,id,email,r){return tx(async c=>{await lock(c,id);const actor=await manager(c,id,user);if(!roles.includes(r)||(actor==="admin"&&r==="admin"))deny();if(typeof email!=="string"||email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error("Invalid email");email=email.toLowerCase();const {token,hash}=newSession();await c.query("INSERT INTO workspace_invitations(token_hash,workspace_id,email,role,expires_at,created_by) VALUES ($1,$2,$3,$4,now()+interval '24 hours',$5)",[hash,id,email,r,user]);await audit(c,id,user,"member.invite",email);return {token,expiresIn:86400};});},
 accept(user,token){return tx(async c=>{const hash=sessionHash(token);const q=await c.query("SELECT workspace_id FROM workspace_invitations WHERE token_hash=$1",[hash]);if(!q.rowCount)deny();const id=q.rows[0].workspace_id;await lock(c,id);const inv=(await c.query("SELECT i.* FROM workspace_invitations i JOIN users u ON u.email=i.email WHERE i.token_hash=$1 AND u.id=$2 AND i.expires_at>now() FOR UPDATE OF i",[hash,user])).rows[0];if(!inv)deny();const issuer=await role(c,id,inv.created_by);if(!["owner","admin"].includes(issuer)||(issuer==="admin"&&inv.role==="admin"))deny();if(await role(c,id,user))deny();await c.query("INSERT INTO memberships(workspace_id,user_id,role) VALUES ($1,$2,$3)",[id,user,inv.role]);await c.query("DELETE FROM workspace_invitations WHERE token_hash=$1",[hash]);await audit(c,id,user,"member.accept",user);return {workspaceId:id};});},
 change(user,id,target,r){return tx(async c=>{await lock(c,id);const actor=await manager(c,id,user),old=await role(c,id,target);if(!old||old==="owner"||target===user||(actor==="admin"&&(old==="admin"||r==="admin"))||(r!==null&&!roles.includes(r)))deny();if(r===null)await c.query("DELETE FROM memberships WHERE workspace_id=$1 AND user_id=$2",[id,target]);else await c.query("UPDATE memberships SET role=$3 WHERE workspace_id=$1 AND user_id=$2",[id,target,r]);await audit(c,id,user,r===null?"member.remove":"member.role",target);return {status:"updated"};});},
 audit(user,id){return tx(async c=>{await lock(c,id);await manager(c,id,user);return (await c.query("SELECT id,actor_id,action,target,created_at FROM workspace_audit WHERE workspace_id=$1 ORDER BY id DESC LIMIT 100",[id])).rows;});}
 };
}
