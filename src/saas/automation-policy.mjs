export function validateAutomation(workflow){
 const nodes=workflow.nodes;
 if(!Array.isArray(nodes)||nodes.length>100)throw Error("Invalid nodes");
 const byId=new Map(nodes.map(n=>[n.id,n])),used=new Set();
 if(byId.size!==nodes.length)throw Error("Duplicate node");
 for(const n of nodes){
 if(n.type!=="integration")continue;
 const c=n.config??{},op=c.operation??"read";
 if(!["github","google","shopify"].includes(c.provider))throw Error("Unsupported integration");
 if(op==="read")continue;
 if(op!=="github.issue.create"||c.provider!=="github")throw Error("Unsupported operation");
 const gate=byId.get(c.approvalId);
 if(!gate||gate.type!=="approval"||!(n.dependsOn??[]).includes(gate.id)||used.has(gate.id))throw Error("Dedicated approval required");
 used.add(gate.id);
 if(typeof c.repository!=="string"||! /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(c.repository)||c.repository.split("/").some(x=>x==="."||x==="..")||c.repository.length>200||typeof c.title!=="string"||!c.title.trim()||c.title.length>200||typeof c.body!=="string"||c.body.length>8192)throw Error("Invalid write configuration");
 }
}
