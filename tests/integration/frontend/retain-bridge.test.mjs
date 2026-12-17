import process from "node:process";
import assert from "node:assert/strict";
import { test, afterEach } from "node:test";
import { retainHandler } from "../../../server/retainBridge.js";
const original=globalThis.fetch;
const keys=["SUPABASE_URL","SUPABASE_PUBLISHABLE_KEY","RETAIN_ALLOWED_EMAILS","RETAIN_API_KEY","RETAIN_TUNNEL_ORIGIN","NGROK_TUNNEL_ORIGIN"];
const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
afterEach(()=>{globalThis.fetch=original;for(const k of keys){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}});
function res(){return {status(code){this.code=code;return this;},setHeader(){return this;},json(body){this.body=body;return this;}};}
function config(){process.env.SUPABASE_URL="https://test.supabase.co";process.env.SUPABASE_PUBLISHABLE_KEY="sb_publishable_test";process.env.RETAIN_ALLOWED_EMAILS="tester@example.com";process.env.RETAIN_API_KEY="test-only-retain-secret-1234567890";process.env.RETAIN_TUNNEL_ORIGIN="https://retain.ngrok-free.app";}
const headers={authorization:"Bearer abcdefghijklmnopqrstuvwxyz"};
function mockAuth(email="tester@example.com"){
  return (url)=>{
    if(url.endsWith("/auth/v1/user"))return {ok:true,json:async()=>({id:"test",email,app_metadata:{provider:"google",providers:["google"]}})};
    if(url.includes("/rest/v1/profiles?"))return {ok:true,json:async()=>[{status:"active"}]};
    throw Error("Unexpected URL");
  };
}
test("Retain always requires Google authorization",async()=>{
  config();globalThis.fetch=()=>{throw Error("No upstream calls");};
  const r=res();await retainHandler({method:"GET",headers:{}},r);assert.equal(r.code,401);
});
test("Reject Google account not allowed for this tool",async()=>{
  config();globalThis.fetch=async(url)=>mockAuth("other@example.com")(url);
  const r=res();await retainHandler({method:"GET",headers},r);assert.equal(r.code,403);
});
test("Authorized relay uses separate server key and rejects arbitrary model/URL",async()=>{
  config();const calls=[];globalThis.fetch=async(url,options)=>{
    if(url.startsWith("https://test.supabase.co"))return mockAuth()(url);
    calls.push({url,options});return {ok:true,json:async()=>({values:{document_type:"Highlight Ultimate Test Plot"}})};
  };
  const bad=res();await retainHandler({method:"POST",headers,body:{op:"extract",zone:"unknown",image:"YWJj"}},bad);assert.equal(bad.code,400);assert.equal(calls.length,0);
  const r=res();await retainHandler({method:"POST",headers,body:{op:"extract",zone:"title",image:"YWJj",model:"evil",url:"https://evil.example"}},r);
  assert.equal(r.code,200);assert.equal(calls[0].url,"https://retain.ngrok-free.app/extract");
  assert.equal(calls[0].options.headers["X-Retain-Key"],process.env.RETAIN_API_KEY);
  assert.equal(calls[0].options.headers.Authorization,undefined);
  assert.deepEqual(JSON.parse(calls[0].options.body),{zone:"title",image:"YWJj"});
});

test("Shared tunnel uses existing ngrok origin with Retain path prefix",async()=>{
  config();delete process.env.RETAIN_TUNNEL_ORIGIN;
  process.env.NGROK_TUNNEL_ORIGIN="https://portfolio.ngrok-free.app";
  const calls=[];globalThis.fetch=async(url,options)=>{
    if(url.startsWith("https://test.supabase.co"))return mockAuth()(url);
    calls.push({url,options});return {ok:true,json:async()=>({ready:true})};
  };
  const r=res();await retainHandler({method:"GET",headers},r);
  assert.equal(r.code,200);
  assert.equal(calls[0].url,"https://portfolio.ngrok-free.app/retain/ready");
  assert.equal(calls[0].options.headers["X-Retain-Key"],process.env.RETAIN_API_KEY);
  assert.equal(calls[0].options.headers.Authorization,undefined);
});

test("Screen relay sends only title mode and catalog stays protected",async()=>{
  config();const calls=[];
  globalThis.fetch=async(url,options)=>{
    if(url.startsWith("https://test.supabase.co"))return mockAuth()(url);
    calls.push({url,options});
    if(url.endsWith("/catalog"))return {ok:true,json:async()=>({films:[{code:"ABC",formula:"ABC-1",aliases:[],by_line:{}}],source:"private"})};
    return {ok:true,json:async()=>({crops:{title:"YWJj",forces:"YWJj"},preview:"YWJj",frame:"estimate"})};
  };
  const screen=res();await retainHandler({method:"POST",headers,body:{op:"screen",image:"YWJj"}},screen);
  assert.equal(screen.code,200);
  assert.deepEqual(screen.body,{crops:{title:"YWJj"},frame:"estimate"});
  assert.equal(calls[0].url,"https://retain.ngrok-free.app/prepare");
  assert.deepEqual(JSON.parse(calls[0].options.body),{image:"YWJj",rotation:0,title_only:true});
  const unauthorized=res();await retainHandler({method:"POST",headers:{},body:{op:"catalog"}},unauthorized);
  assert.equal(unauthorized.code,401);assert.equal(calls.length,1);
  const catalog=res();await retainHandler({method:"POST",headers,body:{op:"catalog"}},catalog);
  assert.equal(catalog.code,200);assert.equal(calls[1].url,"https://retain.ngrok-free.app/catalog");
  assert.equal(calls[1].options.method,"GET");assert.equal(catalog.body.films[0].code,"ABC");
});
