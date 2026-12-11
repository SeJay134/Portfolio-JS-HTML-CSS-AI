// Start the existing Portfolio frontend and its actual Flask backend together.
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "node:net";
import process from "node:process";
import { loadEnv } from "vite";

const env={...loadEnv("development",process.cwd(),""),...process.env};
const missing=["VITE_SUPABASE_URL","VITE_SUPABASE_PUBLISHABLE_KEY","RETAIN_ALLOWED_EMAILS"].filter(k=>!env[k]?.trim());
if(missing.length){
  console.error("Configure the existing Google login in .env.local first. Missing: "+missing.join(", "));
  process.exit(1);
}
if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY)){
  console.error("Use a Supabase publishable key, not a secret or service role key.");
  process.exit(1);
}
let supabase;
try{supabase=new URL(env.VITE_SUPABASE_URL);}catch{}
if(!supabase||supabase.protocol!=="https:"||supabase.username||supabase.password||supabase.pathname!=="/"||supabase.search||supabase.hash){
  console.error("Invalid VITE_SUPABASE_URL.");process.exit(1);
}
// Keep local identity checks on the same project as the browser.
env.SUPABASE_URL=env.VITE_SUPABASE_URL;
env.SUPABASE_PUBLISHABLE_KEY=env.VITE_SUPABASE_PUBLISHABLE_KEY;
env.VITE_ENABLE_GOOGLE_AUTH="true";
env.RETAIN_DEV_LOCAL="1";
env.RETAIN_API_KEY=randomBytes(32).toString("hex");
env.RETAIN_TRUSTED_HOSTS="127.0.0.1,localhost";
const pythonRel=process.platform==="win32"?"Scripts/python.exe":"bin/python";
const candidates=[env.VIRTUAL_ENV&&resolve(env.VIRTUAL_ENV,pythonRel),resolve(".venv",pythonRel),resolve("venv",pythonRel),resolve(".venv-retain",pythonRel)].filter(Boolean);
const python=env.RETAIN_PYTHON||candidates.find(existsSync)||"python";
const check=spawnSync(python,["-c","import flask, waitress, flask_limiter, dotenv, cv2, PIL, numpy"],{stdio:"inherit"});
if(check.status!==0){
  console.error("Existing Python environment is missing Retain dependencies. Activate your project venv and run: python -m pip install -r requirements-retain.txt");
  process.exit(1);
}
async function portFree(port){
  const s=createServer();
  return new Promise(resolve=>{s.once("error",()=>resolve(false));s.listen(port,"127.0.0.1",()=>s.close(()=>resolve(true)));});
}
for(const port of [5001,8765]){
  if(!await portFree(port)){console.error("Port "+port+" already in use. Stop only the previous local development process.");process.exit(1);}
}
try{
  const r=await fetch("http://127.0.0.1:11434/api/tags",{signal:AbortSignal.timeout(5000)});
  const data=await r.json();
  if(!r.ok||!data.models?.some(m=>(m.name||m.model)==="qwen3.5:4b"))throw Error("Model missing");
}catch{console.error("Start Ollama and verify qwen3.5:4b is available.");process.exit(1);}
const children=[];
let stopping=false;
function stop(code){
  if(stopping)return;
  stopping=true;
  for(const child of children)if(child.exitCode===null)child.kill();
  process.exitCode=code;
}
function start(command,args){
  const child=spawn(command,args,{env,stdio:"inherit",windowsHide:true});
  children.push(child);
  child.on("error",()=>stop(1));
  child.on("exit",code=>stop(code||0));
  return child;
}
process.on("SIGINT",()=>stop(0));
process.on("SIGTERM",()=>stop(0));
console.log("Retain: starting Flask on 127.0.0.1:8765 and Portfolio on 127.0.0.1:5001");
start(python,["-c","from waitress import serve; from llm.retain_server import app; serve(app, listen='127.0.0.1:8765', threads=4)"]);
start(process.execPath,[resolve("node_modules/vite/bin/vite.js"),"--host","127.0.0.1","--port","5001","--strictPort"]);
console.log("Open http://127.0.0.1:5001/tools/retain-testing/ and sign in with Google.");
console.log("Ctrl+C stops both development processes. No tunnel is opened.");
