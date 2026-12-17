import { describe, expect, it, vi } from "vitest";
import { classifyTitle, MAX_REPORTS, newBatch, runBatch } from "../../../src/lib/retainBatch";
import { resolveFilm, catalogFormula, catalogIssues, type Catalog } from "../../../src/lib/retainCatalog";
const catalog:Catalog={source:"starter",films:[
  {code:"AM1",formula:"APEX-L-38",aliases:["AMT"],by_line:{}},
  {code:"AML",formula:"",aliases:[],by_line:{}},
  {code:"EHB",formula:"",aliases:[],by_line:{P100:"EHB-M-20",P400:"EHB-L-20",P500:"EHB-L-20"}}
]};
describe("Retain upgrade",()=>{
  it("screens 100 files before extracting only five matching reports",async()=>{
    const items=newBatch(Array.from({length:110},(_,i)=>({name:"file-"+i+".jpg"})));
    expect(MAX_REPORTS).toBe(100);expect(items).toHaveLength(100);
    const screen=vi.fn(async(item:typeof items[number])=>({...item,...classifyTitle(item.index%20===0?"Highlight Ultimate Test Plot":"Other report")}));
    let zones=0;
    const extract=vi.fn(async(item:typeof items[number])=>{expect(screen).toHaveBeenCalledTimes(100);zones+=6;return {...item,state:"done" as const};});
    const results=items.slice();
    await runBatch(items,new AbortController().signal,screen,extract,item=>{results[item.index]=item;});
    expect(extract).toHaveBeenCalledTimes(5);expect(zones).toBe(30);
    expect(results.filter(x=>x.state==="skipped")).toHaveLength(95);
    expect(results.filter(x=>x.state==="done")).toHaveLength(5);
  });
  it("distinguishes unreadable, unrelated and matching titles",()=>{
    expect(classifyTitle("null").state).toBe("uncertain");
    expect(classifyTitle("").state).toBe("uncertain");
    expect(classifyTitle("Highlight Ultimate Test Plot 2").state).toBe("skipped");
    expect(classifyTitle(" HIGHLIGHT Ultimate  Test Plot ").state).toBe("accepted");
  });
  it("resumes without repeating completed work",async()=>{
    const items=newBatch([{name:"a"},{name:"b"},{name:"c"}]);
    items[0]={...items[0],state:"done"};
    items[1]={...items[1],state:"accepted"};
    const screen=vi.fn(async(item:typeof items[number])=>({...item,...classifyTitle("Other")}));
    const extract=vi.fn(async(item:typeof items[number])=>({...item,state:"done" as const}));
    await runBatch(items,new AbortController().signal,screen,extract,()=>{});
    expect(screen).toHaveBeenCalledTimes(1);expect(extract).toHaveBeenCalledTimes(1);
    expect(extract.mock.calls[0][0].name).toBe("b");
  });
  it("uses exact and approved aliases but never guesses an ambiguous film",()=>{
    expect(resolveFilm(" am1 ",catalog).code).toBe("AM1");
    expect(resolveFilm("AMT",catalog)).toMatchObject({code:"AM1",kind:"alias"});
    expect(resolveFilm("AMX",catalog)).toMatchObject({code:"",candidates:["AM1","AML"]});
    expect(resolveFilm("EHA",catalog)).toMatchObject({code:"",candidates:["EHB"]});
    expect(resolveFilm("XYZ",catalog).code).toBe("");
    expect(catalogIssues("AMT",catalog)).not.toEqual([]);
    expect(catalogIssues("AM1",catalog)).toEqual([]);
  });
  it("maps formula by exact film and line, preserving existing EHB rules",()=>{
    expect(catalogFormula("P500123","AM1",catalog)).toBe("APEX-L-38");
    expect(catalogFormula("","AM1",catalog)).toBe("APEX-L-38");
    expect(catalogFormula("P500123","AML",catalog)).toBe("");
    expect(catalogFormula("P100123","EHB",catalog)).toBe("EHB-M-20");
    expect(catalogFormula("P400123","EHB",catalog)).toBe("EHB-L-20");
    expect(catalogFormula("P500123","EHB",catalog)).toBe("EHB-L-20");
    expect(catalogFormula("P500123","AMT",catalog)).toBe("");
    expect(catalogFormula("P500123","AM1",catalog,{"P500:AM1":"OVERRIDE"})).toBe("OVERRIDE");
  });
});
