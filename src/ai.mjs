const providers={openai:["https://api.openai.com/v1/chat/completions","OPENAI_API_KEY"],deepseek:["https://api.deepseek.com/chat/completions","DEEPSEEK_API_KEY"],anthropic:["https://api.anthropic.com/v1/messages","ANTHROPIC_API_KEY"],gemini:["https://generativelanguage.googleapis.com/v1beta/models/","GEMINI_API_KEY"],ollama:["http://127.0.0.1:11434/api/chat",null]};
export function createAI({env=process.env,fetcher=fetch}={}){
 let calls=0;
 const limit=Number(env.OPENAGENT_MAX_AI_CALLS??5);
 if(!Number.isInteger(limit)||limit<0||limit>5)throw Error("Invalid AI call budget");
 return async ({config,dependencies})=>{
 const {provider,model,prompt}=config;
 if(!Object.hasOwn(providers,provider)||typeof model!=="string"||!/^[a-zA-Z0-9._:-]{1,100}$/.test(model)||typeof prompt!=="string")throw Error("Invalid AI configuration");
 const [base,keyName]=providers[provider],key=keyName?env[keyName]:null;
 if(keyName&&!key)throw Error("Provider not configured");
 if(!keyName&&env.OPENAGENT_OLLAMA!=="1")throw Error("Ollama disabled");
 const content=prompt+"\n"+JSON.stringify(dependencies);
 if(content.length>16000||++calls>limit)throw Error("AI run limit exceeded");
 let url=base,headers={"Content-Type":"application/json"},body={model,messages:[{role:"user",content}],max_tokens:512};
 if(provider==="openai"){delete body.max_tokens;body.max_completion_tokens=512;}
 if(provider==="anthropic"){headers["x-api-key"]=key;headers["anthropic-version"]="2023-06-01";}
 else if(provider==="gemini"){url+=encodeURIComponent(model)+":generateContent";headers["x-goog-api-key"]=key;body={contents:[{parts:[{text:content}]}],generationConfig:{maxOutputTokens:512}};}
 else if(provider==="ollama"){delete body.max_tokens;body.stream=false;body.options={num_predict:512};}
 else headers.authorization="Bearer "+key;
 const response=await fetcher(url,{method:"POST",headers,body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error("Provider request failed");
 const data=await response.json();
 const text=provider==="anthropic"?data.content?.filter(x=>x.type==="text").map(x=>x.text).join(""):provider==="gemini"?data.candidates?.[0]?.content?.parts?.map(x=>x.text??"").join(""):provider==="ollama"?data.message?.content:data.choices?.[0]?.message?.content;
 if(typeof text!=="string")throw Error("Missing provider response");
 const u=data.usage??data.usageMetadata??data;
 const count=x=>Number.isSafeInteger(x)&&x>=0?x:null;
 return {provider,model,text,usage:{inputTokens:count(u.prompt_tokens??u.input_tokens??u.promptTokenCount??u.prompt_eval_count),outputTokens:count(u.completion_tokens??u.output_tokens??u.candidatesTokenCount??u.eval_count)}};
 };
}
