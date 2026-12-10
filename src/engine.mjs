export async function runWorkflow(workflow,input={},handlers={}){
 if(!Array.isArray(workflow.nodes)||workflow.nodes.length>100)throw Error("Invalid nodes");
 const nodes=new Map(),order=[],visiting=new Set(),visited=new Set();
 for(const n of workflow.nodes){
 if(typeof n.id!=="string"||!n.id||nodes.has(n.id))throw Error("Invalid or duplicate ID");
 if(!Array.isArray(n.dependsOn??[]))throw Error("Invalid dependencies");
 if(!Object.hasOwn(handlers,n.type)||typeof handlers[n.type]!=="function")throw Error("Unknown node type");
 nodes.set(n.id,n);}
 function visit(id){if(visiting.has(id))throw Error("Workflow cycle");if(visited.has(id))return;if(!nodes.has(id))throw Error("Missing dependency");visiting.add(id);for(const d of nodes.get(id).dependsOn??[])visit(d);visiting.delete(id);visited.add(id);order.push(id);}
 for(const id of nodes.keys())visit(id);
 const outputs=Object.create(null),events=[];
 for(const id of order){const n=nodes.get(id);try{outputs[id]=await handlers[n.type]({input,dependencies:Object.fromEntries((n.dependsOn??[]).map(d=>[d,outputs[d]])),config:n.config??{}});events.push({id,status:"completed"});}catch{events.push({id,status:"failed"});return {status:"failed",outputs,events,failedNode:id};}}
 return {status:"completed",outputs,events};
}
export const builtinHandlers=Object.freeze({input:({input})=>input,constant:({config})=>config.value,collect:({dependencies})=>dependencies});
