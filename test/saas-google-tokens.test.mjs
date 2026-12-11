import test from "node:test";
import assert from "node:assert/strict";
import {tokenEnvelope,refreshGoogle} from "../src/saas/google-tokens.mjs";
test("Google refresh preserves or rotates refresh token without redirect",async()=>{
 const old=tokenEnvelope({access_token:"old",refresh_token:"refresh",token_type:"Bearer",expires_in:3600},null,0);
 const config={clientId:"fixture",clientSecret:"fixture"};let calls=0;
 const fetcher=async(url,opts)=>{calls++;assert.equal(url,"https://oauth2.googleapis.com/token");assert.equal(opts.redirect,"error");assert.equal(opts.body.get("refresh_token"),"refresh");return new Response(JSON.stringify({access_token:"new",token_type:"Bearer",expires_in:3600}));};
 assert.equal(await refreshGoogle(old,config,fetcher,1000),old);assert.equal(calls,0);
 const next=await refreshGoogle(old,config,fetcher,3600000);assert.equal(next.accessToken,"new");assert.equal(next.refreshToken,"refresh");assert.equal(calls,1);
 assert.equal(tokenEnvelope({access_token:"new",refresh_token:"rotated",token_type:"Bearer",expires_in:3600},old,0).refreshToken,"rotated");
 await assert.rejects(refreshGoogle(old,config,async()=>new Response("",{status:401}),3600000),/Refresh failed/);
 assert.throws(()=>tokenEnvelope({access_token:"bad\n",token_type:"Bearer",expires_in:3600},old,0));
});
