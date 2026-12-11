import React, { useEffect, useRef, useState } from "react";
import { Drawer } from "./Drawer";
import { Icon } from "./Icon";
import { AccountMenu } from "../auth/AccountMenu";
import { useTheme } from "../hooks/useTheme";
import { getSupabase } from "../lib/supabase";
import { ContentPolicyGate } from "./ContentPolicyGate";
import { loadSafetyModel, screenImage } from "../lib/contentSafety";
import { columns, emptyValues, zones, titleMatches, formulaFor, defaultFormulas, validateValues, createWorkbook, createReportZip, type Values, type Field, type Zone } from "../lib/retainTesting";
type Row = {name:string;values:Values;title:string;reviewed:boolean;error:string;preview?:string;crops?:Record<Zone,string>};
type Prepared = {preview:string;crops:Record<Zone,string>;frame:string};
const accepted=(f:File)=>/\.(jpe?g|png|webp)$/i.test(f.name)&&f.size<=20_000_000;
async function api<T>(body:unknown,signal:AbortSignal):Promise<T>{
  const session=await getSupabase()?.auth.getSession();
  const token=session?.data.session?.access_token;
  if(!token)throw Error("Sign in again to continue.");
  const r=await fetch("/api/retain",{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),signal,cache:"no-store"});
  const result=await r.json().catch(()=>({}));
  if(!r.ok)throw Error(result.error||"Retain API unavailable.");
  return result as T;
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
  const [formulas,setFormulas]=useState({...defaultFormulas});
  const [formulaKey,setFormulaKey]=useState("");
  const [formulaValue,setFormulaValue]=useState("");
  const abort=useRef<AbortController|null>(null);
  const menuButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>()=>abort.current?.abort(),[]);
  const reviewed=rows.filter(r=>r.reviewed&&titleMatches(r.title)&&!r.error&&!validateValues(r.values).length&&Object.values(r.values).some(v=>v.trim()));
  function choose(items:FileList|null){if(busy)return;const list=Array.from(items||[]);const valid=list.filter(accepted).slice(0,30);setFiles(valid);setRows([]);setConfirmed(false);setMessage(list.length!==valid.length?"Unsupported or oversized files omitted; maximum 30 photos.":"");}
  function edit(i:number,k:Field,value:string){
    setRows(old=>old.map((r,j)=>{if(j!==i)return r;const values={...r.values,[k]:value};if(k==="pallet_number"||k==="film_type")values.formula=formulaFor(values.pallet_number,values.film_type,formulas);return {...r,values,reviewed:false};}));
  }
  async function process(){
    if(busy||!confirmed||!files.length)return;
    const controller=new AbortController();abort.current=controller;setBusy(true);setRows([]);
    try{
      setMessage("Checking connection and loading image safety filter…");
      const status=await api<{ready:boolean}>(null,controller.signal);
      if(!status.ready)throw Error("Qwen3.5:4b is not ready on the Retain server.");
      const safety=await loadSafetyModel();
      for(let i=0;i<files.length;i++){
        if(controller.signal.aborted)break;
        const file=files[i];let row:Row={name:file.name,values:emptyValues(),title:"",reviewed:false,error:""};
        try{
          setMessage("Checking "+(i+1)+"/"+files.length+" — "+file.name);
          if(await screenImage(file,safety,controller.signal))throw Error("Image did not pass the safety filter.");
          const prepared=await api<Prepared>({op:"prepare",image:await imageData(file,rotation),rotation:0},controller.signal);
          row={...row,preview:prepared.preview,crops:prepared.crops};
          const errors:string[]=[];
          for(const zone of zones){
            if(controller.signal.aborted)throw Error("Cancelled.");
            setMessage("Report "+(i+1)+"/"+files.length+" — "+zone);
            try{
              const {values}=await api<{values:Record<string,string>}>({op:"extract",zone,image:prepared.crops[zone]},controller.signal);
              if(zone==="title"){row.title=values.document_type||"";if(!titleMatches(row.title))throw Error("Document title mismatch; check rotation and crop.");}
              else for(const [key] of columns)if(key!=="formula"&&typeof values[key]==="string")row.values[key]=values[key];
            }catch(e){if(zone==="title"||controller.signal.aborted)throw e;errors.push(zone);}
          }
          row.values.formula=formulaFor(row.values.pallet_number,row.values.film_type,formulas);
          if(errors.length)row.error="Failed zones: "+errors.join(", ")+". Correct values before confirming.";
        }catch(e){row.error=e instanceof Error?e.message:"Report failed.";}
        if(!controller.signal.aborted)setRows(old=>[...old,row]);
      }
      setMessage(controller.signal.aborted?"Cancelled. Completed reports are available.":"Batch finished. Compare every value with the source before export.");
    }catch(e){setMessage(e instanceof Error?e.message:"Processing failed.");}
    finally{setBusy(false);abort.current=null;}
  }
  async function exportRows(zip:boolean){try{setMessage("Preparing download…");const data=reviewed.map(r=>r.values);download(zip?await createReportZip(data):await createWorkbook(data),zip?"Retain-Testing.zip":"Retain-Testing.xlsx");setMessage("Download prepared for "+data.length+" reviewed report(s).");}catch(e){setMessage(e instanceof Error?e.message:"Export failed.");}}
  function saveFormula(){
    const key=formulaKey.trim().toUpperCase(), value=formulaValue.trim().toUpperCase();
    if(!/^P\d{3}:[A-Z0-9-]+$/.test(key)||!value||value.length>40){setMessage("Enter a key like P100:EHB and a valid formula.");return;}
    const next={...formulas,[key]:value};setFormulas(next);
    setRows(old=>old.map(r=>({...r,reviewed:false,values:{...r.values,formula:formulaFor(r.values.pallet_number,r.values.film_type,next)}})));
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
          <label className="compressor-picker" htmlFor="retain-files" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();choose(e.dataTransfer.files);}}><span className="compressor-picker-symbol">+</span><strong>Drop photos here or browse</strong><span>JPG, PNG, WebP · up to 30 photos</span></label>
          <input id="retain-files" type="file" className="sr-only" accept=".jpg,.jpeg,.png,.webp" multiple disabled={busy} onChange={e=>{choose(e.currentTarget.files);e.currentTarget.value="";}}/>
          <p>{files.length} selected</p><ul className="retain-files">{files.map((f,i)=><li key={i}>{f.name}</li>)}</ul>
          <label>Additional rotation <select value={rotation} disabled={busy} onChange={e=>setRotation(Number(e.target.value))}><option value={0}>Auto portrait → landscape</option><option value={90}>+90°</option><option value={-90}>−90°</option><option value={180}>180°</option></select></label>
          <p className="compressor-note">Reports are transmitted to the authorized Retain AI server through Vercel. Do not upload reports without permission. Downloads are assembled in your browser; original files are not modified.</p>
          <ContentPolicyGate id="retain-content-policy" checked={confirmed} disabled={busy} onChange={setConfirmed}/>
          <div className="compressor-actions"><button className="button primary" disabled={busy||!files.length||!confirmed} onClick={()=>void process()}>Recognize reports <Icon name="arrow" size={18}/></button>{busy&&<button className="button secondary" onClick={()=>abort.current?.abort()}>Cancel</button>}</div>
        </div>
        <aside className="compressor-summary"><p className="eyebrow">02 / Download</p><h2>Review <span className="serif-accent">then export.</span></h2><p>{reviewed.length} of {rows.length} reports reviewed and ready.</p><p role="status" aria-live="polite">{message}</p><div className="retain-download"><button className="button primary" disabled={busy||!reviewed.length} onClick={()=>void exportRows(false)}>Download Excel</button><button className="button secondary" disabled={busy||!reviewed.length} onClick={()=>void exportRows(true)}>Download ZIP</button></div><p className="compressor-note">Excel contains all reviewed reports. ZIP contains one workbook per reviewed report. Unreviewed and failed reports are excluded.</p>
          <details><summary>Formula lookup (session only)</summary><ul>{Object.entries(formulas).map(([k,v])=><li key={k}>{k} → {v}</li>)}</ul><label>Line prefix and film type<input value={formulaKey} disabled={busy} placeholder="P100:EHB" onChange={e=>setFormulaKey(e.target.value)}/></label><label>Formula<input value={formulaValue} disabled={busy} onChange={e=>setFormulaValue(e.target.value)}/></label><button className="button secondary" disabled={busy} onClick={saveFormula}>Add / update rule</button></details>
        </aside>
      </section>
      <section className="section retain-results" aria-label="Review reports">{rows.map((r,i)=>{
        const issues=validateValues(r.values);const missing=columns.filter(([k])=>!r.values[k].trim()).map(([,label])=>label);
        return <article className="compressor-panel retain-report" key={i}><h2>{i+1}. {r.name}</h2>
          <p>{r.title||"Document title not recognized"}</p>{r.error&&<p className="compressor-warning" role="status">{r.error}</p>}
          {r.preview&&<details><summary>Source and seven recognition zones</summary><img className="retain-preview" src={"data:image/jpeg;base64,"+r.preview} alt="Aligned report"/><div className="retain-crops">{zones.map(z=><figure key={z}><img src={"data:image/png;base64,"+r.crops?.[z]} alt={z}/><figcaption>{z}</figcaption></figure>)}</div></details>}
          <div className="retain-fields">{columns.map(([k,label])=><label key={k}>{label}<input disabled={busy} value={r.values[k]} onChange={e=>edit(i,k,e.target.value)} placeholder={k==="formula"?"Lookup or manual":""}/></label>)}</div>
          {missing.length>0&&<p className="compressor-warning">Blank fields: {missing.join(", ")}. Confirm only if blanks are intentional.</p>}
          {issues.length>0&&<p className="compressor-warning">{issues.join(" ")}</p>}
          {r.error&&titleMatches(r.title)&&<button className="button secondary" disabled={busy||issues.length>0} onClick={()=>setRows(old=>old.map((x,j)=>i===j?{...x,error:"",reviewed:false}:x))}>I corrected the failed zones</button>}
          <label className="retain-confirm"><input type="checkbox" disabled={busy||!!r.error||!titleMatches(r.title)||issues.length>0||!Object.values(r.values).some(v=>v.trim())} checked={r.reviewed} onChange={e=>setRows(old=>old.map((x,j)=>i===j?{...x,reviewed:e.target.checked}:x))}/> I verified this report against the original, including any blank fields.</label>
        </article>;
      })}</section>
    </main>
  </>;
}
