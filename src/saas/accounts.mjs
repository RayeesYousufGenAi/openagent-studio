import {randomUUID} from "node:crypto";
import {hashPassword,verifyPassword,newSession,sessionHash} from "./auth.mjs";
function emailOf(email){if(typeof email!=="string")throw Error("Invalid email");email=email.trim().toLowerCase();if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error("Invalid email");return email;}
export function accounts(pool){
 const dummy=hashPassword(randomUUID());
 async function issue(client,userId){const {token,hash}=newSession();await client.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '24 hours')",[hash,userId]);return token;}
 return {
 async register(email,password,{maxUsers}={}){email=emailOf(email);const hash=await hashPassword(password),userId=randomUUID(),workspaceId=randomUUID(),c=await pool.connect();
 try{await c.query("BEGIN");if(maxUsers){await c.query("SELECT pg_advisory_xact_lock(71001)");const uq=await c.query("SELECT count(*)::int AS count FROM users");if((uq.rows[0]?.count??0)>=maxUsers)throw Error("Beta user capacity reached");}await c.query("INSERT INTO users(id,email,password_hash) VALUES ($1,$2,$3)",[userId,email,hash]);await c.query("INSERT INTO workspaces(id,name) VALUES ($1,$2)",[workspaceId,"Personal"]);await c.query("INSERT INTO memberships(workspace_id,user_id,role) VALUES ($1,$2,'owner')",[workspaceId,userId]);const token=await issue(c,userId);await c.query("COMMIT");return {userId,workspaceId,token};}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}},
 async login(email,password){email=emailOf(email);const q=await pool.query("SELECT id,password_hash FROM users WHERE email=$1",[email]);const u=q.rows[0];const ok=await verifyPassword(password,u?.password_hash??await dummy);if(!u||!ok)throw Error("Invalid credentials");const c=await pool.connect();try{await c.query("BEGIN");const current=(await c.query("SELECT password_hash FROM users WHERE id=$1 FOR UPDATE",[u.id])).rows[0];if(current?.password_hash!==u.password_hash)throw Error("Invalid credentials");const token=await issue(c,u.id);await c.query("COMMIT");return {userId:u.id,token};}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}},
 async validate(token){let hash;try{hash=sessionHash(token);}catch{return null;}const q=await pool.query("SELECT user_id FROM sessions WHERE token_hash=$1 AND expires_at>now()",[hash]);return q.rows[0]?.user_id??null;},
 async logout(token){let hash;try{hash=sessionHash(token);}catch{return;}await pool.query("DELETE FROM sessions WHERE token_hash=$1",[hash]);}
 };
}
