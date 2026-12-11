import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
export async function migrate(pool){
 const client=await pool.connect();
 try{
 await client.query("BEGIN");
 await client.query("SELECT pg_advisory_xact_lock(82401931)");
 await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
 for(const [version,file] of [[1,"001_foundation.sql"],[2,"002_teams.sql"],[3,"003_execution.sql"],[4,"004_jobs.sql"],[5,"005_recovery.sql"],[6,"006_fencing.sql"],[7,"007_approvals_webhooks.sql"],[8,"008_integrations.sql"],[9,"009_write_ledger.sql"],[10,"010_billing.sql"],[11,"011_security.sql"],[12,"012_sandbox_order.sql"],[13,"013_sandbox_isolation.sql"],[14,"014_write_approval.sql"]]){
 const sql=await readFile(new URL("../../db/migrations/"+file,import.meta.url),"utf8");
 const checksum=createHash("sha256").update(sql).digest("hex");
 const existing=await client.query("SELECT checksum FROM schema_migrations WHERE version=$1",[version]);
 if(existing.rowCount){if(existing.rows[0].checksum!==checksum)throw Error("Migration checksum mismatch");}
 else{await client.query(sql);await client.query("INSERT INTO schema_migrations(version,checksum) VALUES ($1,$2)",[version,checksum]);}
 }
 await client.query("COMMIT");
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
}
