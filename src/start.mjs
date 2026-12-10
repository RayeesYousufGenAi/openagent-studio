import {createApi} from "./server.mjs";
const port=Number(process.env.PORT??3000);
createApi(process.env.OPENAGENT_TOKEN).listen(port,"127.0.0.1",()=>console.log("OpenAgent API listening on localhost:"+port));
