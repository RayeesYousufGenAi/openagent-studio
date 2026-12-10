import {randomBytes,createCipheriv,createDecipheriv} from "node:crypto";
export function createSeal(hex){
 if(!/^[a-fA-F0-9]{64}$/.test(hex??""))throw Error("Storage key must be 32 bytes in hex");
 const key=Buffer.from(hex,"hex");
 return {encode(value){const iv=randomBytes(12),c=createCipheriv("aes-256-gcm",key,iv);const data=Buffer.concat([c.update(JSON.stringify(value),"utf8"),c.final()]);return JSON.stringify({version:1,iv:iv.toString("hex"),tag:c.getAuthTag().toString("hex"),data:data.toString("base64")});},decode(raw){const v=JSON.parse(raw);if(v.version!==1)throw Error("Unsupported encrypted state");const d=createDecipheriv("aes-256-gcm",key,Buffer.from(v.iv,"hex"),{authTagLength:16});d.setAuthTag(Buffer.from(v.tag,"hex"));return JSON.parse(Buffer.concat([d.update(Buffer.from(v.data,"base64")),d.final()]).toString("utf8"));}};
}
