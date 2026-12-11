import {newSession,sessionHash,hashPassword} from "./auth.mjs";
export function accountChallenges(pool,{deliver}={}){
 async function tx(fn){const c=await pool.connect();try{await c.query("BEGIN");const result=await fn(c);await c.query("COMMIT");return result;}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}}
 return {
 async request(email,purpose){
 if(!["verify","reset"].includes(purpose)||typeof deliver!=="function")throw Error("Challenge unavailable");
 if(typeof email!=="string"||email.length>254)return;
 const {token,hash}=newSession();
 const target=await tx(async c=>{
 const u=(await c.query("SELECT id,email,email_verified_at FROM users WHERE email=$1 FOR UPDATE",[email.trim().toLowerCase()])).rows[0];
 if(!u||(purpose==="verify"&&u.email_verified_at)||(purpose==="reset"&&!u.email_verified_at))return null;
 await c.query("INSERT INTO account_challenges(token_hash,user_id,purpose,expires_at) VALUES ($1,$2,$3,now()+interval '20 minutes') ON CONFLICT(user_id,purpose) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at",[hash,u.id,purpose]);return u.email;});
 if(target)await deliver({email:target,purpose,token});
 },
 async consume(token,purpose,password){
 if(!["verify","reset"].includes(purpose))throw Error("Invalid challenge");
 const hash=sessionHash(token),passwordHash=purpose==="reset"?await hashPassword(password):null;
 return tx(async c=>{
 const found=(await c.query("SELECT user_id FROM account_challenges WHERE token_hash=$1 AND purpose=$2 AND expires_at>now()",[hash,purpose])).rows[0];
 if(!found)throw Error("Invalid challenge");
 await c.query("SELECT id FROM users WHERE id=$1 FOR UPDATE",[found.user_id]);
 const q=await c.query("DELETE FROM account_challenges WHERE token_hash=$1 AND purpose=$2 AND expires_at>now() RETURNING user_id",[hash,purpose]);
 if(!q.rowCount)throw Error("Invalid challenge");
 if(purpose==="verify")await c.query("UPDATE users SET email_verified_at=now() WHERE id=$1",[found.user_id]);
 else{await c.query("UPDATE users SET password_hash=$2 WHERE id=$1",[found.user_id,passwordHash]);await c.query("DELETE FROM sessions WHERE user_id=$1",[found.user_id]);await c.query("DELETE FROM account_challenges WHERE user_id=$1",[found.user_id]);}
 return {status:"completed"};});
 }
 };
}
