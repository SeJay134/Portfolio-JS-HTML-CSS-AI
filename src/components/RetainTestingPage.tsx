import React, { useEffect, useRef, useState } from "react";
import { Drawer } from "./Drawer";
import { Icon } from "./Icon";
import { AccountMenu } from "../auth/AccountMenu";
import { useTheme } from "../hooks/useTheme";
import { getSupabase } from "../lib/supabase";
import { ContentPolicyGate } from "./ContentPolicyGate";
import { loadSafetyModel, screenImage } from "../lib/contentSafety";
import { columns, emptyValues, zones, titleMatches, validateValues, createWorkbook, createReportZip, type Values, type Field, type Zone } from "../lib/retainTesting";
import { resolveFilm, catalogFormula, catalogIssues, normalizeFilm, type Catalog } from "../lib/retainCatalog";
import { MAX_REPORTS, newBatch, classifyTitle, runBatch, type BatchItem } from "../lib/retainBatch";
type Row = {index:number;name:string;values:Values;title:string;reviewed:boolean;error:string;preview?:string;crops?:Record<Zone,string>;rawFilm:string;filmNote:string;filmCandidates:string[];manualFormula:boolean;failedZones:Zone[];timings:Partial<Record<Zone,number>>;rawZones:Partial<Record<Zone,Record<string,string>>>};
type Prepared = {preview:string;crops:Record<Zone,string>;frame:string};
const accepted=(f:File)=>/\.(jpe?g|png|webp)$/i.test(f.name)&&f.size<=20_000_000;
class ApiError extends Error {constructor(message:string,public status:number,public retryAfter:number){super(message);}}
function sleep(ms:number,signal:AbortSignal){return new Promise<void>((resolve,reject)=>{if(signal.aborted){reject(Error("Cancelled."));return;}const cancel=()=>{clearTimeout(timer);reject(Error("Cancelled."));};const timer=window.setTimeout(()=>{signal.removeEventListener("abort",cancel);resolve();},ms);signal.addEventListener("abort",cancel,{once:true});});}
async function api<T>(body:unknown,signal:AbortSignal):Promise<T>{
  const session=await getSupabase()?.auth.getSession();
  const token=session?.data.session?.access_token;
  if(!token)throw Error("Sign in again to continue.");
  const r=await fetch("/api/retain",{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),signal,cache:"no-store"});
  const result=await r.json().catch(()=>({}));
  if(!r.ok)throw new ApiError(result.error||"Retain API unavailable.",r.status,Number(r.headers.get("Retry-After"))||5);
  return result as T;
}
async function requestWithRetry<T>(body:unknown,signal:AbortSignal,progress:(s:string)=>void):Promise<T>{
  for(let attempt=0;;attempt++){
    try{return await api<T>(body,signal);}catch(e){
      if(!(e instanceof ApiError)||e.status!==429||attempt>=3||signal.aborted)throw e;
      const seconds=Math.min(65,Math.max(1,e.retryAfter));progress(`AI busy or rate limited. Retrying in ${seconds}s (${attempt+1}/3)…`);await sleep(seconds*1000,signal);
    }
  }
}
async function imageData(file:File,rotation:number):Promise<string>{
  const url=URL.createObjectURL(file);
  try{
    const im=new Image();im.src=url;await im.decode();
    if(im.naturalWidth*im.naturalHeight>40_000_000)throw Error("Image dimensions too large.");
    const turn=(im.height>im.width?-90:0)+rotation;
    const swap=Math.abs(turn%180)===90;
    const scale=Math.min(1,2000/Math.max(im.width,im.height));
    const c=document.createElement("canvas");c.width=Math.round((swap?im.height:im.width)*scale);c.height=Math.round((swap?im.width:im.height)*scale);
    const ctx=c.getContext("2d");if(!ctx)throw Error("Image processing unavailable.");
    ctx.translate(c.width/2,c.height/2);ctx.rotate(turn*Math.PI/180);ctx.drawImage(im,-im.width*scale/2,-im.height*scale/2,im.width*scale,im.height*scale);
    return c.toDataURL("image/jpeg",.9).split(",")[1];
  }finally{URL.revokeObjectURL(url);}
}
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);}
export function RetainTestingPage(){
  const {theme,selectTheme}=useTheme();
  const [menu,setMenu]=useState(false);
  const [files,setFiles]=useState<File[]>([]);
  const [rows,setRows]=useState<Row[]>([]);
  const [busy,setBusy]=useState(false);
  const [confirmed,setConfirmed]=useState(false);
  const [message,setMessage]=useState("");
  const [rotation,setRotation]=useState(0);
  const [formulas,setFormulas]=useState<Record<string,string>>({});
  const [catalog,setCatalog]=useState<Catalog|null>(null);
  const [batch,setBatch]=useState<BatchItem[]>([]);
  const [expanded,setExpanded]=useState<number[]>([]);
  const [formulaKey,setFormulaKey]=useState("");
  const [formulaValue,setFormulaValue]=useState("");
  const abort=useRef<AbortController|null>(null);
  const menuButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>()=>abort.current?.abort(),[]);
  const reviewed=rows.filter(r=>r.reviewed&&titleMatches(r.title)&&!r.error&&!validateValues(r.values).length&&catalog&&!catalogIssues(r.values.film_type,catalog).length&&Object.values(r.values).some(v=>v.trim()));
  const checked=batch.filter(x=>x.state!=="pending").length;
  const valid=batch.filter(x=>x.state==="accepted"||x.state==="done").length;
  const skipped=batch.filter(x=>x.state==="skipped").length;
  const uncertain=batch.filter(x=>x.state==="uncertain").length;
  const failed=batch.filter(x=>x.state==="failed"||x.state==="blocked").length;
  const processed=batch.filter(x=>x.state==="done").length;
  const pending=batch.some(x=>x.state==="pending"||x.state==="accepted");
  function choose(items:FileList|null){if(busy)return;const list=Array.from(items||[]);const selected=list.filter(accepted).slice(0,MAX_REPORTS);setFiles(selected);setRows([]);setExpanded([]);setBatch(newBatch(selected));setConfirmed(false);setMessage(list.length!==selected.length?"Unsupported or oversized files omitted; maximum "+MAX_REPORTS+" photos.":"");}
  function edit(i:number,k:Field,value:string){
    setRows(old=>old.map(r=>{
      if(r.index!==i)return r;
      const values={...r.values,[k]:k==="film_type"?normalizeFilm(value):value};
      const manualFormula=k==="formula"?true:r.manualFormula;
      if(catalog&&!manualFormula&&(k==="pallet_number"||k==="film_type"))values.formula=catalogFormula(values.pallet_number,values.film_type,catalog,formulas);
      return {...r,values,manualFormula,reviewed:false};
    }));
  }
  function applyZone(row:Row,zone:Zone,values:Record<string,string>,activeCatalog:Catalog,seconds:number){
    row.timings={...row.timings,[zone]:seconds};row.rawZones={...row.rawZones,[zone]:values};
    for(const [key] of columns)if(key!=="formula"&&typeof values[key]==="string")row.values[key]=values[key];
    if(zone==="film_type"){
      row.rawFilm=values.film_type||"";const resolved=resolveFilm(row.rawFilm,activeCatalog);
      row.values.film_type=resolved.code;
      row.filmCandidates=resolved.candidates;
      row.filmNote=resolved.kind==="alias"?"Catalog correction: "+row.rawFilm+" → "+resolved.code+". Verify the crop.":resolved.kind==="unresolved"?"Film type unresolved. Select an approved code or confirm an intentional blank.":"";
    }
    if(!row.manualFormula)row.values.formula=catalogFormula(row.values.pallet_number,row.values.film_type,activeCatalog,formulas);
  }
  async function process(mode:"new"|"resume"|"retry"="new"){
    if(busy||!confirmed||!files.length)return;
    const controller=new AbortController();abort.current=controller;setBusy(true);
    let working=mode==="new"?newBatch(files):batch.map(x=>mode==="retry"&&(x.state==="failed"||x.state==="uncertain")?{...x,state:"pending" as const,reason:"",title:""}:x);
    if(mode==="new"){setRows([]);setExpanded([]);}
    setBatch(working);
    const update=(item:BatchItem)=>{working=working.map(x=>x.index===item.index?item:x);setBatch(working);};
    const request=<T,>(body:unknown)=>requestWithRetry<T>(body,controller.signal,setMessage);
    try{
      setMessage("Checking connection and loading film catalog…");
      const status=await request<{ready:boolean}>(null);
      if(!status.ready)throw Error("Qwen3.5:4b is not ready on the Retain server.");
      const activeCatalog=await request<Catalog>({op:"catalog"});
      if(!Array.isArray(activeCatalog.films)||!activeCatalog.films.length)throw Error("Film catalog unavailable.");
      setCatalog(activeCatalog);
      const safety=working.some(x=>x.state==="pending")?await loadSafetyModel():null;
      await runBatch(working,controller.signal,async item=>{
        const file=files[item.index],start=performance.now();
        try{
          setMessage("Stage 1 / Checking title "+(item.index+1)+"/"+files.length+" — "+file.name);
          if(safety&&await screenImage(file,safety,controller.signal))return {...item,state:"blocked",reason:"Image did not pass the safety filter."};
          const prepared=await request<{crops:{title:string}}>({op:"screen",image:await imageData(file,rotation),rotation:0});
          const {values}=await request<{values:Record<string,string>}>({op:"extract",zone:"title",image:prepared.crops.title});
          return {...item,...classifyTitle(values.document_type||""),seconds:(performance.now()-start)/1000};
        }catch(e){
          if(controller.signal.aborted)throw e;
          return {...item,state:"failed",reason:e instanceof Error?e.message:"Title check failed."};
        }
      },async item=>{
        const file=files[item.index];
        const row:Row={index:item.index,name:file.name,values:emptyValues(),title:item.title,reviewed:false,error:"",rawFilm:"",filmNote:"",filmCandidates:[],manualFormula:false,failedZones:[],timings:{title:item.seconds},rawZones:{}};
        try{
          setMessage("Stage 2 / Preparing "+file.name);
          const prepared=await request<Prepared>({op:"prepare",image:await imageData(file,rotation),rotation:0});
          row.preview=prepared.preview;row.crops=prepared.crops;
          for(const zone of zones){
            if(zone==="title")continue;
            if(controller.signal.aborted)throw Error("Cancelled.");
            setMessage("Stage 2 / "+file.name+" — "+zone);
            const t=performance.now();
            try{
              const {values}=await request<{values:Record<string,string>}>({op:"extract",zone,image:prepared.crops[zone]});
              applyZone(row,zone,values,activeCatalog,(performance.now()-t)/1000);
            }catch(e){if(controller.signal.aborted)throw e;row.failedZones.push(zone);}
          }
          if(row.failedZones.length)row.error="Failed zones: "+row.failedZones.join(", ")+". Retry or correct before confirming.";
        }catch(e){if(controller.signal.aborted)throw e;return {...item,state:"failed",reason:e instanceof Error?e.message:"Report preparation failed."};}
        setRows(old=>[...old.filter(r=>r.index!==item.index),row].sort((a,b)=>a.index-b.index));
        return {...item,state:"done",reason:row.error};
      },update);
      setMessage(controller.signal.aborted?"Cancelled. Resume remaining files without repeating completed reports.":"Batch finished. Only matching reports are shown for review.");
    }catch(e){setMessage(controller.signal.aborted?"Cancelled. Completed reports are preserved.":e instanceof Error?e.message:"Processing failed.");}
    finally{setBusy(false);abort.current=null;}
  }
  async function retryZone(index:number,zone:Zone){
    if(busy||!catalog||zone==="title")return;
    const original=rows.find(r=>r.index===index);
    if(!original?.crops)return;
    const controller=new AbortController();abort.current=controller;setBusy(true);
    try{
      setMessage("Retrying "+original.name+" — "+zone);
      const t=performance.now();
      const {values}=await requestWithRetry<{values:Record<string,string>}>({op:"extract",zone,image:original.crops[zone]},controller.signal,setMessage);
      const row={...original,values:{...original.values},reviewed:false,failedZones:original.failedZones.filter(z=>z!==zone)};
      applyZone(row,zone,values,catalog,(performance.now()-t)/1000);
      row.error=row.failedZones.length?"Failed zones: "+row.failedZones.join(", "):"";
      setRows(old=>old.map(r=>r.index===index?row:r));
      setMessage("Zone updated. Review the new values.");
    }catch(e){setMessage(e instanceof Error?e.message:"Retry failed.");}
    finally{setBusy(false);abort.current=null;}
  }
  async function exportRows(zip:boolean){try{setMessage("Preparing download…");const data=reviewed.map(r=>r.values);download(zip?await createReportZip(data):await createWorkbook(data),zip?"Retain-Testing.zip":"Retain-Testing.xlsx");setMessage("Download prepared for "+data.length+" reviewed report(s).");}catch(e){setMessage(e instanceof Error?e.message:"Export failed.");}}
  function saveFormula(){
    const key=formulaKey.trim().toUpperCase(), value=formulaValue.trim().toUpperCase();
    if(!catalog||!/^((P\d{3}):)?[A-Z0-9-]+$/.test(key)||!catalog.films.some(f=>f.code===key.split(":").at(-1))||!value||value.length>60){setMessage("Enter an approved film code or line:film and a valid formula.");return;}
    const next={...formulas,[key]:value};setFormulas(next);
    setRows(old=>old.map(r=>r.manualFormula?r:({...r,reviewed:false,values:{...r.values,formula:catalogFormula(r.values.pallet_number,r.values.film_type,catalog,next)}})));
    setFormulaKey("");setFormulaValue("");
  }
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header"><div className="header-inner"><div className="header-left"><button ref={menuButton} className="menu-button" aria-expanded={menu} aria-controls="navigation-drawer" onClick={()=>setMenu(true)}><Icon name="menu"/><span>Menu</span></button><a className="wordmark" href="/">SP<span>.</span></a></div><span className="header-caption">Software developer / Data &amp; AI</span><div className="header-actions"><AccountMenu/><label className="sr-only" htmlFor="retain-theme">Color theme</label><select id="retain-theme" value={theme} onChange={e=>selectTheme(e.target.value)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></div></div></header>
    <Drawer open={menu} sectionHrefPrefix="/" activeTool="retain" onClose={reason=>{setMenu(false);if(reason==="dismiss")menuButton.current?.focus();}}/>
    <main id="main" className="compressor-page retain-page" tabIndex={-1}>
      <section className="section compressor-intro"><p className="eyebrow"><span className="status-dot"/> Web tools / AI document capture</p><h1>Retain <span className="serif-accent">Testing</span><span className="accent">.</span></h1><p className="compressor-lead">Turn film test reports into structured Excel rows. Upload, recognize, review and export.</p><div className="compressor-pills"><span>Qwen3.5:4b</span><span>Batch processing</span><span>Google account required</span></div></section>
      <section className="section compressor-workspace">
        <div className="compressor-panel"><p className="eyebrow">01 / Upload reports</p>
          <label className="compressor-picker" htmlFor="retain-files" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files);}}><span className="compressor-picker-symbol">+</span><strong>Drop photos here or browse</strong><span>JPG, PNG, WebP · up to {MAX_REPORTS} photos</span></label>
          <input id="retain-files" type="file" className="sr-only" accept=".jpg,.jpeg,.png,.webp" multiple disabled={busy} onChange={e=>{choose(e.currentTarget.files);e.currentTarget.value="";}}/>
          <p>{files.length} selected</p><ul className="retain-files">{files.map((f,i)=><li key={i}>{f.name}</li>)}</ul>
          <label>Additional rotation <select value={rotation} disabled={busy} onChange={e=>{setRotation(Number(e.target.value));setBatch(newBatch(files));setRows([]);setExpanded([]);}}><option value={0}>Auto portrait → landscape</option><option value={90}>+90°</option><option value={-90}>−90°</option><option value={180}>180°</option></select></label>
          <p className="compressor-note">Reports are transmitted to the authorized Retain AI server through Vercel. Do not upload reports without permission. Downloads are assembled in your browser; original files are not modified.</p>
          <ContentPolicyGate id="retain-content-policy" checked={confirmed} disabled={busy} onChange={setConfirmed}/>
          <div className="compressor-actions"><button className="button primary" disabled={busy||!files.length||!confirmed} onClick={()=>void process("new")}>Recognize reports <Icon name="arrow" size={18}/></button>{!busy&&pending&&checked>0&&<button className="button secondary" disabled={!confirmed} onClick={()=>void process("resume")}>Resume remaining</button>}{!busy&&(uncertain>0||batch.some(x=>x.state==="failed"))&&<button className="button secondary" disabled={!confirmed} onClick={()=>void process("retry")}>Retry failed / unreadable</button>}{busy&&<button className="button secondary" onClick={()=>abort.current?.abort()}>Cancel</button>}</div>
        </div>
        <aside className="compressor-summary"><p className="eyebrow">02 / Download</p><h2>Review <span className="serif-accent">then export.</span></h2><div className="retain-stats" aria-label="Batch progress">{[["Selected",files.length],["Titles checked",checked],["Matching reports",valid],["Skipped",skipped],["Unreadable",uncertain],["Failed / blocked",failed],["Processed",processed],["Remaining",batch.filter(x=>x.state==="pending"||x.state==="accepted").length]].map(([label,n])=><div key={label}><span>{label}</span><strong>{n}</strong></div>)}</div><progress value={checked} max={Math.max(files.length,1)} aria-label="Title checks completed"/><p>{reviewed.length} of {rows.length} reports reviewed and ready.</p><p role="status" aria-live="polite">{message}</p><div className="retain-download"><button className="button primary" disabled={busy||!reviewed.length} onClick={()=>void exportRows(false)}>Download Excel</button><button className="button secondary" disabled={busy||!reviewed.length} onClick={()=>void exportRows(true)}>Download ZIP</button></div><p className="compressor-note">Excel contains all reviewed reports. ZIP contains one workbook per reviewed report. Unreviewed and failed reports are excluded.</p>
          {catalog&&<details><summary>Film catalog ({catalog.films.length} types · {catalog.source})</summary><ul className="retain-files">{catalog.films.map(f=><li key={f.code}>{f.code} → {f.formula||"Line-specific / unknown"}{Object.entries(f.by_line).map(([line,formula])=>" · "+line+": "+formula).join("")}</li>)}</ul></details>}<details><summary>Formula overrides (session only)</summary><ul>{Object.entries(formulas).map(([k,v])=><li key={k}>{k} → {v}</li>)}</ul><label>Film type or line:film<input value={formulaKey} disabled={busy} placeholder="AM1 or P100:EHB" onChange={e=>setFormulaKey(e.target.value)}/></label><label>Formula<input value={formulaValue} disabled={busy} onChange={e=>setFormulaValue(e.target.value)}/></label><button className="button secondary" disabled={busy} onClick={saveFormula}>Add / update rule</button></details>
        </aside>
      </section>
      {batch.some(x=>["skipped","uncertain","failed","blocked"].includes(x.state))&&<section className="section"><details className="compressor-panel"><summary>Skipped / unreadable / failed files ({skipped+uncertain+failed})</summary><ul className="retain-files">{batch.filter(x=>["skipped","uncertain","failed","blocked"].includes(x.state)).map(x=><li key={x.index}><strong>{x.name}</strong> — {x.state}: {x.reason}{x.title?" · "+x.title:""}</li>)}</ul></details></section>}
      <section className="section retain-results" aria-label="Review reports">{rows.map((r,i)=>{
        const issues=[...validateValues(r.values),...(catalog?catalogIssues(r.values.film_type,catalog):[])];const missing=columns.filter(([k])=>!r.values[k].trim()).map(([,label])=>label);
        return <article className="compressor-panel retain-report" key={r.index}><h2>{i+1}. {r.name}</h2>
          <p>{r.title||"Document title not recognized"}</p>{r.error&&<p className="compressor-warning" role="status">{r.error}</p>}
          {r.preview&&<details onToggle={e=>{const open=e.currentTarget.open;setExpanded(old=>open?(old.includes(r.index)?old:[...old,r.index]):old.filter(index=>index!==r.index));}}><summary>Source and seven recognition zones</summary>{expanded.includes(r.index)&&<><img className="retain-preview" src={"data:image/jpeg;base64,"+r.preview} alt="Aligned report"/><div className="retain-crops">{zones.map(z=><figure key={z}><img src={"data:image/png;base64,"+r.crops?.[z]} alt={z}/><figcaption>{z}{r.timings[z]!==undefined?" · "+r.timings[z]?.toFixed(1)+"s":""}</figcaption>{z!=="title"&&<button className="button secondary" disabled={busy} onClick={()=>void retryZone(r.index,z)}>Retry {z}</button>}{r.rawZones[z]&&<pre className="retain-raw">{JSON.stringify(r.rawZones[z],null,2)}</pre>}</figure>)}</div></>}</details>}
          <div className="retain-fields">{columns.map(([k,label])=><label key={k}>{label}{k==="film_type"?<select disabled={busy} value={r.values[k]} onChange={e=>edit(r.index,k,e.target.value)}><option value="">Select / unknown</option>{catalog?.films.map(f=><option key={f.code} value={f.code}>{f.code}</option>)}</select>:<input disabled={busy} value={r.values[k]} onChange={e=>edit(r.index,k,e.target.value)} placeholder={k==="formula"?"Lookup or manual":""}/>}</label>)}</div>
          {r.rawFilm&&<p className="compressor-note">Raw Film Type: {r.rawFilm}{r.filmNote?" · "+r.filmNote:""}{r.filmCandidates.length&&!r.values.film_type?" · Suggestions: "+r.filmCandidates.join(", "):""}</p>}
          {r.manualFormula&&catalog&&<button className="button secondary" disabled={busy} onClick={()=>setRows(old=>old.map(x=>x.index===r.index?{...x,manualFormula:false,reviewed:false,values:{...x.values,formula:catalogFormula(x.values.pallet_number,x.values.film_type,catalog,formulas)}}:x))}>Use catalog formula</button>}
          {missing.length>0&&<p className="compressor-warning">Blank fields: {missing.join(", ")}. Confirm only if blanks are intentional.</p>}
          {issues.length>0&&<p className="compressor-warning">{issues.join(" ")}</p>}
          {r.error&&titleMatches(r.title)&&<button className="button secondary" disabled={busy||issues.length>0} onClick={()=>setRows(old=>old.map(x=>x.index===r.index?{...x,error:"",failedZones:[],reviewed:false}:x))}>I corrected the failed zones</button>}
          <label className="retain-confirm"><input type="checkbox" disabled={busy||!!r.error||!titleMatches(r.title)||issues.length>0||!Object.values(r.values).some(v=>v.trim())} checked={r.reviewed} onChange={e=>setRows(old=>old.map(x=>x.index===r.index?{...x,reviewed:e.target.checked}:x))}/> I verified this report against the original, including any blank fields.</label>
        </article>;
      })}</section>
    </main>
  </>;
}
