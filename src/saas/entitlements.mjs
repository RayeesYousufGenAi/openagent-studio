export const limits=Object.freeze({free:100,pro:5000,enterprise:50000});
export async function reserveRun(client,workspace){
 await client.query("SELECT id FROM workspaces WHERE id=$1 FOR UPDATE",[workspace]);
 const subscription=(await client.query("SELECT plan,status FROM workspace_subscriptions WHERE workspace_id=$1",[workspace])).rows[0];
 const plan=subscription?.status==="active"&&Object.hasOwn(limits,subscription.plan)?subscription.plan:"free";
 const q=await client.query("INSERT INTO workspace_usage_reservations(workspace_id,period_start,metric,quantity) VALUES ($1,date_trunc('month',now() AT TIME ZONE 'UTC')::date,'runs',1) ON CONFLICT(workspace_id,period_start,metric) DO UPDATE SET quantity=workspace_usage_reservations.quantity+1 WHERE workspace_usage_reservations.quantity < $2 RETURNING quantity",[workspace,limits[plan]]);
 if(!q.rowCount)throw Error("Monthly run limit reached");
 return {plan,limit:limits[plan],used:Number(q.rows[0].quantity)};
}
