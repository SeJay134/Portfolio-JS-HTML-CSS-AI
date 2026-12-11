import { retainLocalHandler } from "./retainBridge.js";

const maxBody=2500000;
const hosts=new Set(["127.0.0.1:5001","localhost:5001"]);
const loopback=new Set(["127.0.0.1","::1","::ffff:127.0.0.1"]);

function send(res,status,payload){
  if(res.writableEnded||res.destroyed)return;
  res.statusCode=status;
  res.setHeader("Content-Type","application/json; charset=utf-8");
  res.setHeader("Cache-Control","no-store");
  res.end(JSON.stringify(payload));
}

// Only registered in Vite's opt-in DEV server, never in a production bundle.
export function retainDevMiddleware(req,res,next){
  if(req.url?.split("?")[0]!=="/api/retain")return next();
  const host=req.headers.host;
  const origin=req.headers.origin;
  if(!hosts.has(host)||!loopback.has(req.socket.remoteAddress)||
    (origin!==undefined&&origin!=="http://"+host)||
    req.headers["sec-fetch-site"]==="cross-site"){
    return send(res,403,{error:"Retain development is loopback-only."});
  }
  if(!["GET","POST"].includes(req.method))return send(res,405,{error:"Method not allowed."});
  if(req.method==="POST"&&!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"]||"")){
    return send(res,415,{error:"JSON required."});
  }
  if(Number(req.headers["content-length"]||0)>maxBody){
    req.resume();
    return send(res,413,{error:"Image too large."});
  }
  const adapter={
    status(code){res.statusCode=code;return this;},
    setHeader(name,value){res.setHeader(name,value);return this;},
    json(payload){send(res,res.statusCode,payload);return this;},
  };
  async function forward(){
    let body;
    if(req.method==="POST"){
      const chunks=[];let size=0;
      for await(const part of req){
        const chunk=Buffer.isBuffer(part)?part:Buffer.from(part);
        size+=chunk.length;
        if(size>maxBody){
          send(res,413,{error:"Image too large."});
          req.resume();
          return;
        }
        chunks.push(chunk);
      }
      try{body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}
      catch{return send(res,400,{error:"Invalid JSON."});}
    }
    if(!res.destroyed)await retainLocalHandler({method:req.method,headers:req.headers,body},adapter);
  }
  void forward().catch(()=>send(res,503,{error:"Local Retain API unavailable."}));
}

export function retainDevPlugin(){
  return {
    name:"retain-local-api",
    apply:"serve",
    configureServer(server){
      if(server.config.server.host!=="127.0.0.1"||server.config.server.port!==5001){
        throw Error("Retain development requires 127.0.0.1:5001.");
      }
      server.middlewares.use(retainDevMiddleware);
    },
  };
}
