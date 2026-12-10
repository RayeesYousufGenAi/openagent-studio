import {runWorkflow,builtinHandlers} from "../src/engine.mjs";
console.log(JSON.stringify(await runWorkflow({nodes:[{id:"request",type:"input"},{id:"policy",type:"constant",config:{value:"Human approval required before outreach"}},{id:"review",type:"collect",dependsOn:["request","policy"]}]},{company:"Example business"},builtinHandlers),null,2));
