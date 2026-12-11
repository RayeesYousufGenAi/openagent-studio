import {randomBytes,createHash} from "node:crypto";
const digest=s=>createHash("sha256").update(s).digest("base64url");
export function oauthState({clock=Date.now,ttl=300000,max=1000}={}){
 const pending=new Map();
 return {
 begin({session,workspace,provider}){
 if(!session||!workspace||!["google","github"].includes(provider))throw Error("Invalid OAuth context");
 const now=clock();for(const [k,v] of pending)if(v.expires<=now)pending.delete(k);
 if(pending.size>=max)throw Error("OAuth capacity");
 const state=randomBytes(32).toString("base64url"),verifier=randomBytes(32).toString("base64url");
 pending.set(digest(state),{session:digest(session),workspace,provider,verifier,expires:now+ttl});
 return {state,challenge:digest(verifier),method:"S256"};
 },
 consume({state,session,workspace,provider}){
 if(typeof state!=="string"||state.length!==43||typeof session!=="string")throw Error("Invalid OAuth state");
 const k=digest(state),v=pending.get(k);
 if(!v||v.expires<=clock()||v.session!==digest(session)||v.workspace!==workspace||v.provider!==provider)throw Error("Invalid OAuth state");
 pending.delete(k);return v.verifier;
 }
 };
}
