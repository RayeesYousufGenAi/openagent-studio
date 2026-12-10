import {createHmac,timingSafeEqual} from "node:crypto";
export function verifyWebhook({secret,raw,timestamp,signature,now=Date.now()}){
 if(typeof secret!=="string"||secret.length<32||!/^\d{13}$/.test(timestamp??"")||Math.abs(now-Number(timestamp))>300000||! /^[a-f0-9]{64}$/.test(signature??""))return false;
 const expected=createHmac("sha256",secret).update(timestamp+".").update(raw).digest();
 return timingSafeEqual(expected,Buffer.from(signature,"hex"));
}
