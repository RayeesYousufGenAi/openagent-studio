export function startScheduler({store,execute,interval=1000,onError=()=>{}}){
 let busy=false;
 async function tick(){if(busy)return;busy=true;try{for(const job of store.claimDueSchedules(Date.now())){try{await execute(job);}catch(e){onError(e);}}}catch(e){onError(e);}finally{busy=false;}}
 const timer=setInterval(tick,interval);timer.unref();return {tick,stop:()=>clearInterval(timer)};
}
