import {createHash} from "node:crypto";
export async function allowed(pool,ip,limit,windowMs){
 if(!Number.isSafeInteger(limit)||limit<1||limit>100000||!Number.isSafeInteger(windowMs)||windowMs<1000||windowMs>86400000)throw Error("Invalid rate policy");
 const bucket=createHash("sha256").update(ip).digest("hex");
 const q=await pool.query("INSERT INTO shared_rate_limits(bucket,hits,expires_at) VALUES ($1,1,now()+$2*interval '1 millisecond') ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN shared_rate_limits.expires_at<=now() THEN 1 ELSE LEAST(shared_rate_limits.hits+1,100001) END,expires_at=CASE WHEN shared_rate_limits.expires_at<=now() THEN excluded.expires_at ELSE shared_rate_limits.expires_at END RETURNING hits",[bucket,windowMs]);
 return q.rows[0].hits<=limit;
}

export async function cleanupRateLimits(pool){return (await pool.query("DELETE FROM shared_rate_limits WHERE expires_at<=now()")).rowCount;}
