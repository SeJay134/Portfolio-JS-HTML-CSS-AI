import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import process from "node:process";
import { test } from "node:test";
import { retainDevMiddleware } from "../../../server/retainDev.js";
import { retainHandler } from "../../../server/retainBridge.js";

test("production refuses a localhost upstream; local adapter uses fixed loopback after Google auth",async()=>{
  const keys=["SUPABASE_URL","SUPABASE_PUBLISHABLE_KEY","RETAIN_ALLOWED_EMAILS","RETAIN_API_KEY","RETAIN_TUNNEL_ORIGIN"];
  const before=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  const original=globalThis.fetch;
  Object.assign(process.env,{SUPABASE_URL:"https://test.supabase.co",SUPABASE_PUBLISHABLE_KEY:"sb_publishable_test",RETAIN_ALLOWED_EMAILS:"tester@example.com",RETAIN_API_KEY:"local-test-key-with-at-least-32-chars",RETAIN_TUNNEL_ORIGIN:"http://127.0.0.1:8765"});
  const calls=[];
  globalThis.fetch=async(url,options)=>{
    if(url.endsWith("/auth/v1/user"))return {ok:true,json:async()=>({id:"test",email:"tester@example.com",app_metadata:{provider:"google",providers:["google"]}})};
    if(url.includes("/rest/v1/profiles?"))return {ok:true,json:async()=>[{status:"active"}]};
    calls.push({url,options});
    return {ok:true,json:async()=>({ready:true})};
  };
  const server=createServer((req,res)=>retainDevMiddleware(req,res,()=>{res.statusCode=404;res.end();}));
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  // Node fetch rewrites the Host header; use raw HTTP for host-bound middleware.
  const get=(headers)=>new Promise((resolve,reject)=>{
    const req=request({hostname:"127.0.0.1",port:server.address().port,path:"/api/retain",method:"GET",headers},res=>{
      let data="";res.setEncoding("utf8");res.on("data",chunk=>data+=chunk);
      res.on("end",()=>resolve({status:res.statusCode,json:async()=>JSON.parse(data)}));
      res.on("error",reject);
    });
    req.on("error",reject);req.end();
  });
  const headers={host:"127.0.0.1:5001",authorization:"Bearer abcdefghijklmnopqrstuvwxyz"};
  try{
    const prod={status(code){this.code=code;return this;},setHeader(){return this;},json(body){this.body=body;return this;}};
    await retainHandler({method:"GET",headers},prod);
    assert.equal(prod.code,503);
    assert.equal(calls.length,0);
    const missing=await get({host:"127.0.0.1:5001"});
    assert.equal(missing.status,401);
    const bad=await get({...headers,origin:"https://untrusted.example"});
    assert.equal(bad.status,403);
    assert.equal(calls.length,0);
    const good=await get(headers);
    assert.equal(good.status,200);
    assert.deepEqual(await good.json(),{ready:true});
    assert.equal(calls[0].url,"http://127.0.0.1:8765/ready");
    assert.equal(calls[0].options.headers.Authorization,undefined);
    assert.equal(calls[0].options.headers["X-Retain-Key"],process.env.RETAIN_API_KEY);
  }finally{
    await new Promise(resolve=>server.close(resolve));
    globalThis.fetch=original;
    for(const k of keys){if(before[k]===undefined)delete process.env[k];else process.env[k]=before[k];}
  }
});
