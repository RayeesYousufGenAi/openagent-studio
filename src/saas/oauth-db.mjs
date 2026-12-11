import {randomBytes,createHash,createHmac} from "node:crypto";
import {createSeal} from "../seal.mjs";
const hash=s=>createHash("sha256").update(s).digest("base64url");
export function databaseOAuth(pool,{key}={}){
 const seal=state=>{if(!key)throw Error("OAuth disabled");return createSeal(createHmac("sha256",Buffer.from(key,"hex")).update("oauth:"+state).digest("hex"));};
 async function tx(fn){const c=await pool.connect();try{await c.query("BEGIN");const v=await fn(c);await c.query("COMMIT");return v;}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}}
 async function authorize(c,user,workspace){await c.query("SELECT id FROM workspaces WHERE id=$1 FOR UPDATE",[workspace]);const q=await c.query("SELECT role FROM memberships WHERE workspace_id=$1 AND user_id=$2",[workspace,user]);if(!["owner","admin"].includes(q.rows[0]?.role))throw Error("Forbidden");}
 return {
 begin({user,session,workspace,provider}){return tx(async c=>{
 if(!session||!["github","google"].includes(provider))throw Error("Invalid OAuth context");
 await authorize(c,user,workspace);
 await c.query("DELETE FROM oauth_transactions WHERE workspace_id=$1 AND expires_at<=now()",[workspace]);
 const q=await c.query("SELECT count(*)::int AS n FROM oauth_transactions WHERE workspace_id=$1",[workspace]);if(q.rows[0].n>=20)throw Error("OAuth capacity");
 const state=randomBytes(32).toString("base64url"),verifier=randomBytes(32).toString("base64url"),h=hash(state);
 await c.query("INSERT INTO oauth_transactions(state_hash,session_hash,workspace_id,provider,verifier_ciphertext,expires_at) VALUES ($1,$2,$3,$4,$5,now()+interval '5 minutes')",[h,hash(session),workspace,provider,seal(h).encode(verifier)]);
 return {state,challenge:hash(verifier),method:"S256"};
 });},
 consume({user,session,workspace,provider,state}){return tx(async c=>{
 if(typeof state!=="string"||state.length!==43||!session)throw Error("Invalid OAuth state");
 await authorize(c,user,workspace);const h=hash(state);
 const q=await c.query("DELETE FROM oauth_transactions WHERE state_hash=$1 AND session_hash=$2 AND workspace_id=$3 AND provider=$4 AND expires_at>now() RETURNING verifier_ciphertext",[h,hash(session),workspace,provider]);
 if(!q.rowCount)throw Error("Invalid OAuth state");return seal(h).decode(q.rows[0].verifier_ciphertext);
 });}
 };
}
