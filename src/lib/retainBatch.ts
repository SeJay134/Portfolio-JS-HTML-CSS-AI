import {titleMatches} from "./retainTesting";
export const MAX_REPORTS=100;
export type BatchState="pending"|"accepted"|"skipped"|"uncertain"|"failed"|"blocked"|"done";
export type BatchItem={index:number;name:string;state:BatchState;title:string;reason:string;seconds?:number};
export function newBatch(files:readonly {name:string}[]):BatchItem[]{
  return files.slice(0,MAX_REPORTS).map((file,index)=>({index,name:file.name,state:"pending",title:"",reason:""}));
}
export function classifyTitle(raw:string):Pick<BatchItem,"state"|"title"|"reason">{
  const title=raw.trim();
  if(titleMatches(title))return {state:"accepted",title,reason:""};
  if(!title||/^(null|none|unknown|unreadable|n\/a)$/i.test(title))return {state:"uncertain",title,reason:"Title unreadable; no data extracted."};
  return {state:"skipped",title,reason:"Document title does not match."};
}
export async function runBatch(items:BatchItem[],signal:AbortSignal,screen:(item:BatchItem)=>Promise<BatchItem>,extract:(item:BatchItem)=>Promise<BatchItem>,update:(item:BatchItem)=>void){
  const current=items.slice();
  const set=(item:BatchItem)=>{current[item.index]=item;update(item);};
  // Finish title screening before starting data extraction.
  for(const item of current){
    if(signal.aborted)return;
    if(item.state==="pending")set(await screen(item));
  }
  for(const item of current){
    if(signal.aborted)return;
    if(item.state==="accepted")set(await extract(item));
  }
}
