import {randomBytes,scrypt as derive,timingSafeEqual,createHash} from "node:crypto";
import {promisify} from "node:util";
const scrypt=promisify(derive);
const options={N:32768,r:8,p:1,maxmem:64*1024*1024};
function valid(password){return typeof password==="string"&&password.length>=12&&Buffer.byteLength(password)<=256;}
export async function hashPassword(password){
 if(!valid(password))throw Error("Password must be at least 12 characters and at most 256 bytes");
 const salt=randomBytes(16),key=await scrypt(password,salt,64,options);
 return "scrypt-v1:"+salt.toString("hex")+":"+key.toString("hex");
}
export async function verifyPassword(password,encoded){
 if(!valid(password)||typeof encoded!=="string"||!/^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{128}$/.test(encoded))return false;
 const [,salt,hash]=encoded.split(":");
 const key=await scrypt(password,Buffer.from(salt,"hex"),64,options);
 return timingSafeEqual(key,Buffer.from(hash,"hex"));
}
export function sessionHash(token){if(typeof token!=="string"||! /^[a-f0-9]{64}$/.test(token))throw Error("Invalid session token");return createHash("sha256").update(token).digest("hex");}
export function newSession(){const token=randomBytes(32).toString("hex");return {token,hash:sessionHash(token)};}
