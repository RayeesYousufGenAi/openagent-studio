import {createApi} from "./server.mjs";
import {createStore} from "./store.mjs";
const port=Number(process.env.PORT??3000);
createApi(process.env.OPENAGENT_TOKEN,createStore(process.env.OPENAGENT_DATA_DIR??".openagent-data")).listen(port,process.env.OPENAGENT_HOST??"127.0.0.1",()=>console.log("OpenAgent API listening on localhost:"+port));
