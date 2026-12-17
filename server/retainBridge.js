import { verifyGoogleUser } from "./authGuard.js";
const send=(res,status,payload)=>res.status(status).setHeader("Cache-Control","no-store").setHeader("Content-Type","application/json; charset=utf-8").json(payload);
const zones=new Set(["title","date_time","film_type","gauge","stretch","forces","handwriting"]);
function settings(localDev=false){
  const key=process.env.RETAIN_API_KEY;
  if(!key || key.length<32) return null;
  // Only the server-side Vite adapter can select this fixed loopback origin.
  if(localDev) return {key,origin:"http://127.0.0.1:8765"};
  try {
    // Prefer the existing shared tunnel; preserve an explicitly configured standalone deployment.
    const dedicated=process.env.RETAIN_TUNNEL_ORIGIN;
    const u=new URL(dedicated||process.env.NGROK_TUNNEL_ORIGIN);
    if(u.protocol!=="https:" || !/(^|\.)(ngrok-free\.dev|ngrok-free\.app|ngrok\.app|ngrok\.io)$/.test(u.hostname) || u.port || u.username || u.password || u.pathname!=="/" || u.search || u.hash) return null;
    return {key,origin:u.origin+(dedicated?"":"/retain")};
  } catch {return null;}
}
async function handle(req,res,localDev){
  if(!["GET","POST"].includes(req.method)) return send(res,405,{error:"Method not allowed."});
  // Always require a verified Google-only active account, independent of rollout flags.
  const auth=await verifyGoogleUser(req);
  if(!auth.ok) return send(res,auth.status,{error:auth.error});
  const allowed=(process.env.RETAIN_ALLOWED_EMAILS||"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
  if(!allowed.length) return send(res,503,{error:"Retain access is not configured."});
  if(!allowed.includes(String(auth.user.email||"").toLowerCase())) return send(res,403,{error:"This account is not authorized for Retain Testing."});
  const upstream=settings(localDev);
  if(!upstream) return send(res,503,{error:"Retain AI server is not configured."});
  let op="ready", body;
  if(req.method==="POST"){
    if(Number(req.headers?.["content-length"]||0)>2500000) return send(res,413,{error:"Image too large."});
    let input=req.body;
    if(typeof input==="string"){if(Buffer.byteLength(input)>2500000)return send(res,413,{error:"Image too large."});try{input=JSON.parse(input);}catch{return send(res,400,{error:"Invalid JSON."});}}
    op=input?.op;
    const image=input?.image;
    if(op==="catalog"){body=undefined;}
    else if(!["prepare","screen","extract"].includes(op)||typeof image!=="string"||!image.length||image.length>2400000||image.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return send(res,400,{error:"Invalid image request."});
    if(op==="prepare"||op==="screen"){
      const rotation=input.rotation??0;
      const corners=input.corners;
      if(![-90,0,90,180].includes(rotation)|| (corners!==undefined&&(!Array.isArray(corners)||corners.length!==4||!corners.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=1))))) return send(res,400,{error:"Invalid geometry."});
      body={image,rotation,...(corners?{corners}:{}),...(op==="screen"?{title_only:true}:{})};
    } else if(op==="extract"){
      if(!zones.has(input.zone)||image.length>600000)return send(res,400,{error:"Invalid crop."});
      body={image,zone:input.zone};
    }
  }
  try{
    const r=await fetch(upstream.origin+"/"+(op==="screen"?"prepare":op),{method:body?"POST":"GET",headers:{"X-Retain-Key":upstream.key,"ngrok-skip-browser-warning":"1",...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:"error",signal:AbortSignal.timeout(op==="extract"?125000:15000)});
    if(!r.ok){
      if(r.status===429){const seconds=Number(r.headers?.get("Retry-After"));res.setHeader("Retry-After",String(Number.isFinite(seconds)&&seconds>0?Math.min(65,Math.ceil(seconds)):5));}
      return send(res,[400,413,429].includes(r.status)?r.status:503,{error:r.status===429?"AI server busy or rate limited.":r.status===400?"Invalid report or crop.":"Retain AI server unavailable."});
    }
    const result=await r.json();
    if(op==="ready")return send(res,200,{ready:result.ready===true});
    if(op==="catalog"){
      if(!Array.isArray(result.films)||result.films.length<1||result.films.length>500||JSON.stringify(result.films).length>256000)return send(res,502,{error:"Invalid film catalog."});
      return send(res,200,{films:result.films,source:result.source==="private"?"private":"starter"});
    }
    if(op==="screen"){
      const title=result.crops?.title;
      if(typeof title!=="string"||!title.length||title.length>600000)return send(res,502,{error:"Invalid title crop."});
      return send(res,200,{crops:{title},frame:result.frame==="detected"?"detected":"estimate"});
    }
    if(op==="prepare"){
      if(typeof result.preview!=="string"||!result.crops||![...zones].every(z=>typeof result.crops[z]==="string"&&result.crops[z].length<=600000))return send(res,502,{error:"Invalid crop response."});
      return send(res,200,{preview:result.preview,crops:Object.fromEntries([...zones].map(z=>[z,result.crops[z]])),frame:result.frame==="detected"?"detected":"estimate"});
    }
    if(!result.values||typeof result.values!=="object")return send(res,502,{error:"Invalid extraction response."});
    const values=Object.fromEntries(Object.entries(result.values).filter(([,x])=>typeof x==="string"&&x.length<=100));
    return send(res,200,{values});
  }catch{return send(res,503,{error:"Retain AI server unavailable or timed out."});}
}

// Production never accepts a loopback upstream or a client-selected destination.
export function retainHandler(req,res){return handle(req,res,false);}
export function retainLocalHandler(req,res){return handle(req,res,true);}
