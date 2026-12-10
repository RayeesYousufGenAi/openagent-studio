export function createIntegrations({env=process.env,fetcher=fetch}={}){
 const segment=v=>{if(typeof v!=="string"||! /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,119}$/.test(v))throw Error("Invalid identifier");return encodeURIComponent(v);};
 return async ({config})=>{
 let url,key,headers={Accept:"application/json"};
 switch(config.operation){
 case "gmail.profile":url="https://gmail.googleapis.com/gmail/v1/users/me/profile";key=env.GMAIL_ACCESS_TOKEN;break;
 case "sheets.metadata":url="https://sheets.googleapis.com/v4/spreadsheets/"+segment(config.id)+"?fields=spreadsheetId,properties(title)";key=env.SHEETS_ACCESS_TOKEN;break;
 case "github.repository":url="https://api.github.com/repos/"+segment(config.owner)+"/"+segment(config.repo);key=env.GITHUB_ACCESS_TOKEN;break;
 case "shopify.shop":{const shop=env.SHOPIFY_SHOP;if(!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop??""))throw Error("Invalid shop");url="https://"+shop+"/admin/api/2026-10/shop.json";if(!env.SHOPIFY_ACCESS_TOKEN)throw Error("Missing credential");headers["X-Shopify-Access-Token"]=env.SHOPIFY_ACCESS_TOKEN;break;}
 default:throw Error("Unsupported integration");
 }
 if(config.operation!=="shopify.shop"){if(!key)throw Error("Missing credential");headers.Authorization="Bearer "+key;}
 const response=await fetcher(url,{headers,redirect:"error",signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error("Integration request failed");return response.json();
 };
}
