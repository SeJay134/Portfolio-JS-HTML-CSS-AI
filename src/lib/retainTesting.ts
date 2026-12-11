import { createZip } from "./photoCompressor";

export const columns = [
  ["date", "Date"], ["time", "Time"], ["pallet_number", "Pallet Number"],
  ["formula", "Formula"], ["film_type", "Film Type"], ["gauge", "Gauge"],
  ["stretch_percent", "Stretch %"], ["unwind_force", "Unwind Force"],
  ["stretch_force", "Stretch Force"], ["take_up_force", "Take-Up Force"],
  ["cling", "Cling"],
] as const;
export type Field = typeof columns[number][0];
export type Values = Record<Field, string>;
export const emptyValues = (): Values => Object.fromEntries(columns.map(([key]) => [key, ""])) as Values;
export const zones = ["title", "date_time", "film_type", "gauge", "stretch", "forces", "handwriting"] as const;
export type Zone = typeof zones[number];
export const titleMatches = (value: string) => value.trim().replace(/\s+/g," ").toLowerCase() === "highlight ultimate test plot";
export const defaultFormulas: Record<string,string> = {"P100:EHB":"EHB-M-20","P400:EHB":"EHB-L-20","P500:EHB":"EHB-L-20"};
export function formulaFor(pallet: string, film: string, formulas = defaultFormulas): string {
  return formulas[pallet.trim().toUpperCase().slice(0,4) + ":" + film.trim().toUpperCase()] || "";
}
const numeric = new Set<Field>(["gauge","stretch_percent","unwind_force","stretch_force","take_up_force","cling"]);
function dateSerial(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Error("Date must be YYYY-MM-DD.");
  const d = new Date(value+"T00:00:00Z");
  if (!Number.isFinite(d.valueOf()) || d.toISOString().slice(0,10)!==value || d.getUTCFullYear()<1900) throw Error("Invalid date.");
  return d.valueOf()/86400000+25569;
}
function timeSerial(value: string): number {
  const m = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!m || +m[1]>23 || +m[2]>59 || +(m[3]||0)>59) throw Error("Time must be 24-hour HH:MM or HH:MM:SS.");
  return (+m[1]*3600 + +m[2]*60 + +(m[3]||0))/86400;
}
export function validateValues(v: Values): string[] {
  const issues: string[] = [];
  for (const [k,label] of columns) {
    const s=v[k].trim();
    if (!s) continue;
    try {
      if (k==="date") dateSerial(s);
      else if(k==="time") timeSerial(s);
      else if(numeric.has(k) && (!/^\d+(?:\.\d+)?$/.test(s) || !Number.isFinite(Number(s)) || (k==="gauge" && !Number.isInteger(Number(s))))) throw Error("Invalid numeric value.");
      else if(k==="pallet_number" && !/^P[0-9]+$/i.test(s)) throw Error("Expected a P-prefixed numeric pallet.");
      else if(s.length>100 || [...s].some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127)) throw Error("Invalid text.");
    } catch(e) { issues.push(label+": "+(e instanceof Error?e.message:"Invalid value.")); }
  }
  return issues;
}
const xml=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]!));
const mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const pkg="http://schemas.openxmlformats.org/package/2006/relationships";
const declaration='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const strCell=(ref:string,value:string,style=0)=>'<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>';
const numCell=(ref:string,value:number,style:number)=>'<c r="'+ref+'" s="'+style+'"><v>'+value+'</v></c>';
export async function createWorkbook(rows: Values[]): Promise<Blob> {
  if (!rows.length) throw Error("No reviewed reports.");
  let sheetRows='<row r="1">'+columns.map(([,label],i)=>strCell(String.fromCharCode(65+i)+"1",label,1)).join("")+'</row>';
  rows.forEach((v,index)=>{
    const issues=validateValues(v); if(issues.length) throw Error(issues.join(" "));
    const r=index+2;
    sheetRows+='<row r="'+r+'">'+columns.map(([k],i)=>{
      const ref=String.fromCharCode(65+i)+r, value=v[k].trim();
      if (!value) return '<c r="'+ref+'"/>';
      if(k==="date") return numCell(ref,dateSerial(value),2);
      if(k==="time") return numCell(ref,timeSerial(value),3);
      if(numeric.has(k)) return numCell(ref,Number(value),k==="gauge"?4:5);
      return strCell(ref,value);
    }).join("")+'</row>';
  });
  const styles='<styleSheet xmlns="'+ns+'"><numFmts count="2"><numFmt numFmtId="164" formatCode="m.d.yyyy"/><numFmt numFmtId="165" formatCode="hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF305496"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const files: Record<string,string> = {
    "[Content_Types].xml":'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    "_rels/.rels":'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml":'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Retain Testing" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>',
    "xl/styles.xml":styles,
    "xl/worksheets/sheet1.xml":'<worksheet xmlns="'+ns+'"><dimension ref="A1:K'+(rows.length+1)+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+[14,12,22,20,14,10,14,16,16,16,12].map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("")+'</cols><sheetData>'+sheetRows+'</sheetData><autoFilter ref="A1:K'+(rows.length+1)+'"/></worksheet>',
  };
  const zip=await createZip(Object.entries(files).map(([name,value])=>({name,blob:new Blob([declaration+value],{type:"application/xml"})})));
  return new Blob([zip],{type:mime});
}
export async function createReportZip(rows: Values[]): Promise<Blob> {
  const entries=[];
  for (let i=0;i<rows.length;i++) entries.push({name:"retain-"+String(i+1).padStart(3,"0")+".xlsx",blob:await createWorkbook([rows[i]])});
  return createZip(entries);
}
