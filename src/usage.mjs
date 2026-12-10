export function summarizeUsage(runs){
 const providers=Object.create(null);
 for(const run of runs)for(const u of run.usage??[]){
 if(typeof u.provider!=="string")continue;
 const p=providers[u.provider]??={calls:0,inputTokens:0,outputTokens:0,unknown:0};
 p.calls++;for(const k of ["inputTokens","outputTokens"])if(Number.isSafeInteger(u[k])&&u[k]>=0)p[k]+=u[k];else p.unknown++;
 }
 return {window:"retained runs only",runs:runs.length,providers};
}
