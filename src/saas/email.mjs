export function createEmailDelivery({apiKey,from,fetcher=globalThis.fetch}={}){
 if(typeof apiKey!=="string"||!/^re_[A-Za-z0-9_-]+$/.test(apiKey))throw Error("Invalid email API key");
 if(typeof from!=="string"||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(from)||from.length>254)throw Error("Invalid sender");
 return async ({email,purpose,token})=>{
  if(!["verify","reset"].includes(purpose)||! /^[a-f0-9]{64}$/i.test(token??"")||typeof email!=="string"||email.length>254||! /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))throw Error("Invalid email challenge");
  const subject=purpose==="verify"?"Verify your OpenAgent Studio account":"Reset your OpenAgent Studio password";
  try{
   const response=await fetcher("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[email],subject,text:subject+"\n\nEnter this code in OpenAgent Studio: "+token+"\n\nExpires in 20 minutes. If you did not request this, ignore this email."})});
   if(!response.ok)throw Error("Delivery failed");
  }catch{throw Error("Email delivery failed");}
 };
}
