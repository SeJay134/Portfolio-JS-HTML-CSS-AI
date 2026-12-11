import { describe, expect, it } from "vitest";
import { Blob as NodeBlob } from "node:buffer";
import { formulaFor, titleMatches, emptyValues, validateValues, createWorkbook, createReportZip } from "../../../src/lib/retainTesting";
function unpack(bytes: Uint8Array): Record<string,Uint8Array>{
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const entries:Record<string,Uint8Array>={};
  let offset=0;
  while(view.getUint32(offset,true)===0x04034b50){
    const size=view.getUint32(offset+18,true),length=view.getUint16(offset+26,true),extra=view.getUint16(offset+28,true);
    const name=new TextDecoder().decode(bytes.slice(offset+30,offset+30+length)), start=offset+30+length+extra;
    entries[name]=bytes.slice(start,start+size);offset=start+size;
  }
  return entries;
}
describe("Retain reports",()=>{
  it("matches the exact title and the three EHB rules",()=>{
    expect(titleMatches(" Highlight Ultimate Test Plot ")).toBe(true);
    expect(titleMatches("Other report")).toBe(false);
    expect(formulaFor("P100000001","EHB")).toBe("EHB-M-20");
    expect(formulaFor("P400000001","EHB")).toBe("EHB-L-20");
    expect(formulaFor("P500000001","EHB")).toBe("EHB-L-20");
    expect(formulaFor("P500000001","EPB")).toBe("");
  });
  it("validates date/time, pallet and decimal measurements",()=>{
    expect(validateValues({...emptyValues(),date:"2026-02-31",time:"25:00",gauge:"3.2",cling:"abc",pallet_number:"oops"})).toHaveLength(5);
    expect(validateValues({...emptyValues(),date:"2026-12-09",time:"17:39:25",gauge:"75",cling:"47.00",pallet_number:"P500000001"})).toEqual([]);
  });
  it("exports real OOXML cells and a workbook for each reviewed report",async()=>{
    const old=globalThis.Blob;globalThis.Blob=NodeBlob as unknown as typeof Blob;
    try{
      const row={...emptyValues(),date:"2026-12-09",time:"17:39:25",pallet_number:"P500000001",formula:"EHB-L-20",film_type:"EHB",gauge:"75",stretch_percent:"400.68",unwind_force:"6.60",stretch_force:"74.46",take_up_force:"6.55",cling:"47.00"};
      const xlsx=await createWorkbook([row,{...row,formula:"=1+2"}]);
      const files=unpack(new Uint8Array(await xlsx.arrayBuffer()));
      const sheet=new TextDecoder().decode(files["xl/worksheets/sheet1.xml"]);
      expect(sheet).toContain('A1:K3');
      expect(sheet).toContain('<c r="G2" s="5"><v>400.68</v></c>');
      expect(sheet).toContain('<c r="C2" s="0" t="inlineStr">');
      expect(sheet).toContain("=1+2");expect(sheet).not.toContain("<f>");
      const zip=unpack(new Uint8Array(await (await createReportZip([row,row])).arrayBuffer()));
      expect(Object.keys(zip)).toEqual(["retain-001.xlsx","retain-002.xlsx"]);
      expect(unpack(zip["retain-001.xlsx"])["xl/workbook.xml"]).toBeDefined();
    }finally{globalThis.Blob=old;}
  });
});
