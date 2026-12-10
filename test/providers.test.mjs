import test from "node:test";
import assert from "node:assert/strict";
import {createAI} from "../src/ai.mjs";
for(const [provider,data] of Object.entries({deepseek:{choices:[{message:{content:"ok"}}]},anthropic:{content:[{type:"text",text:"ok"}]},gemini:{candidates:[{content:{parts:[{text:"ok"}]}}]},ollama:{message:{content:"ok"}}})){
test(provider+" response normalization",async()=>{const ai=createAI({env:{DEEPSEEK_API_KEY:"mock",ANTHROPIC_API_KEY:"mock",GEMINI_API_KEY:"mock",OPENAGENT_OLLAMA:"1"},fetcher:async()=>({ok:true,json:async()=>data})});assert.equal((await ai({config:{provider,model:"test",prompt:"hi"},dependencies:{}})).text,"ok");});}
