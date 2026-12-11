import {createHmac,createHash,timingSafeEqual} from "node:crypto";
export async function sandboxBilling(pool,{secret,timestamp,signature,raw,now=Date.now()}){
 if(typeof secret!=="string"||secret.length<32||!Buffer.isBuffer(raw)||raw.length>65536||typeof timestamp!=="string"||!/^\d{13}$/.test(timestamp)||Math.abs(now-Number(timestamp))>300000||typeof signature!=="string"||! /^[a-f0-9]{64}$/.test(signature))throw Error("Invalid event");
 const expected=createHmac("sha256",secret).update(timestamp+".").update(raw).digest();
 if(!timingSafeEqual(expected,Buffer.from(signature,"hex")))throw Error("Invalid event");
 const e=JSON.parse(raw.toString("utf8"));
 if(!Number.isSafeInteger(e?.sequence)||e.sequence<1||e?.mode!=="sandbox"||typeof e.id!=="string"||! /^[A-Za-z0-9_-]{1,128}$/.test(e.id)||typeof e.workspace!=="string"||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(e.workspace)||!["free","pro","enterprise"].includes(e.plan)||!["active","inactive","past_due","cancelled"].includes(e.status))throw Error("Invalid event");
 const hash=createHash("sha256").update(raw).digest("hex"),c=await pool.connect();
 try{await c.query("BEGIN");
 const w=await c.query("SELECT id FROM workspaces WHERE id=$1 FOR UPDATE",[e.workspace]);if(!w.rowCount)throw Error("Invalid event");
 const q=await c.query("INSERT INTO billing_events(provider,event_id,workspace_id,payload_hash) VALUES ('sandbox',$1,$2,$3) ON CONFLICT DO NOTHING RETURNING event_id",[e.id,e.workspace,hash]);
 if(!q.rowCount){const prior=(await c.query("SELECT workspace_id,payload_hash FROM billing_events WHERE provider='sandbox' AND event_id=$1",[e.id])).rows[0];if(prior?.workspace_id!==e.workspace||prior.payload_hash!==hash)throw Error("Event conflict");await c.query("COMMIT");return {status:"duplicate"};}
 const order=await c.query("INSERT INTO sandbox_subscription_sequences(workspace_id,sequence) VALUES ($1,$2) ON CONFLICT(workspace_id) DO UPDATE SET sequence=excluded.sequence WHERE sandbox_subscription_sequences.sequence<excluded.sequence RETURNING sequence",[e.workspace,e.sequence]);
 if(!order.rowCount){await c.query("COMMIT");return {status:"stale"};}
 await c.query("INSERT INTO workspace_subscriptions(workspace_id,plan,status) VALUES ($1,$2,$3) ON CONFLICT(workspace_id) DO UPDATE SET plan=excluded.plan,status=excluded.status,updated_at=now()",[e.workspace,e.plan,e.status]);
 await c.query("COMMIT");return {status:"applied"};
 }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
}
