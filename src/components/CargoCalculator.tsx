import React, { useState } from "react";
import { estimateCargo, vehicles, type CargoProfile, type Dimensions } from "../lib/cargoFit";

export function CargoCalculator() {
  const [units,setUnits] = useState<"in"|"cm">("in");
  const [box,setBox] = useState<Dimensions>([0,0,0]);
  const [qty,setQty] = useState(1);
  const [seats,setSeats] = useState<"up"|"down">("down");
  const [upright,setUpright] = useState(false);
  const [stack,setStack] = useState(true);
  const [margin,setMargin] = useState(2);
  const [profiles,setProfiles] = useState<Record<string,CargoProfile>>({});
  const [weight,setWeight] = useState(0);
  const [limits,setLimits] = useState<Record<string,number>>({});
  const factor = units === "cm" ? 2.54 : 1;
  const display = (value: number) => value ? Math.round(value*factor*100)/100 : "";
  const valid = box.every(n=>n>0 && Number.isFinite(n)) && Number.isSafeInteger(qty) && qty>0;
  return <section className="cargo-calculator" aria-labelledby="cargo-title">
    <p className="eyebrow">Pickup planning</p><h2 id="cargo-title">Will it fit in my car?</h2>
    <p>Compare both vehicles using the packed dimensions of one rectangular item. Identical boxes only.</p>
    <div className="cargo-fields">
      <label>Units<select value={units} onChange={e=>setUnits(e.target.value==="cm"?"cm":"in")}><option value="in">Inches</option><option value="cm">Centimeters</option></select></label>
      {["Length","Width","Height"].map((label,i)=><label key={label}>{label} ({units})<input type="number" min="0" step="any" value={display(box[i])} onChange={e=>setBox(old=>old.map((n,j)=>i===j?Number(e.target.value)/factor:n) as Dimensions)} /></label>)}
      <label>Quantity<input type="number" min="1" step="1" value={qty || ""} onChange={e=>setQty(Number(e.target.value))}/></label>
      <label>Rear seats<select value={seats} onChange={e=>setSeats(e.target.value==="up"?"up":"down")}><option value="down">Folded down</option><option value="up">Upright</option></select></label>
      <label>Total clearance ({units})<input type="number" min="0" step="any" value={display(margin)} onChange={e=>setMargin(Number(e.target.value)/factor)}/></label>
      <label>Weight per item (lb, optional)<input type="number" min="0" step="any" value={weight || ""} onChange={e=>setWeight(Number(e.target.value))}/></label>
    </div>
    <div className="cargo-options"><label><input type="checkbox" checked={upright} onChange={e=>setUpright(e.target.checked)}/> Keep upright (no tipping)</label><label><input type="checkbox" checked={stack} onChange={e=>setStack(e.target.checked)}/> Allow stacking</label></div>
    <div className="cargo-results">
    {vehicles.map(vehicle=>{
      const key=vehicle.id+":"+seats;
      const profile=profiles[key]??vehicle[seats];
      const result=valid?estimateCargo(box,qty,profile,margin,upright,stack):null;
      const limit=limits[vehicle.id]??0;
      const checkedWeight=weight>0&&limit>0;
      const weightCapacity=checkedWeight?Math.floor(limit/weight):Infinity;
      const capacity=result?Math.min(result.capacity,weightCapacity):0;
      const trips=capacity>0?Math.ceil(qty/capacity):null;
      const change=(i:number,value:number)=>setProfiles(old=>{
        const next=old[key]??vehicle[seats];
        return {...old,[key]:i<3?{...next,interior:next.interior.map((n,j)=>i===j?value:n) as Dimensions}:{...next,opening:next.opening.map((n,j)=>i-3===j?value:n) as [number,number]}};
      });
      return <article key={vehicle.id} className="cargo-vehicle">
        <h3>{vehicle.name}</h3><p>{profile.volume} cu ft · {seats==="down"?"seats folded":"seats upright"}</p>
        <div aria-live="polite">
          {!valid?<p>Enter packed dimensions and quantity.</p>:!result?<p>Check vehicle dimensions and clearance.</p>:<>
            <strong>{capacity>=qty?"Likely fits (estimate)":capacity>0?"Multiple trips estimated":"Does not fit in this model"}</strong>
            <p>{capacity} identical boxes per trip{trips!==null?` · ${trips} trip(s)`:""}</p>
            {result.orientation&&<p>Box orientation (L × W × H): {result.orientation.map(n=>display(n)).join(" × ")} {units}</p>}
            <p>Total item volume: {result.totalVolume.toFixed(2)} cu ft</p>
            <p>{checkedWeight?`Total weight: ${(weight*qty).toFixed(1)} lb; available cargo weight: ${limit} lb.`:"Weight limit not checked."}</p>
          </>}
        </div>
        <details><summary>Vehicle measurements / adjust</summary><p>{vehicle.source} Measure your vehicle before bidding.</p>
          <div className="cargo-fields">{["Cargo length","Narrowest cargo width","Cargo height","Rear opening width","Rear opening height"].map((label,i)=><label key={label}>{label} ({units})<input type="number" min="0" step="any" value={display([...profile.interior,...profile.opening][i])} onChange={e=>change(i,Number(e.target.value)/factor)}/></label>)}
          <label>Available cargo weight (lb)<input type="number" min="0" step="any" value={limit||""} onChange={e=>setLimits(old=>({...old,[vehicle.id]:Number(e.target.value)}))}/></label></div>
          <button type="button" className="button secondary" onClick={()=>setProfiles(old=>({...old,[key]:vehicle[seats]}))}>Reset dimensions</button>
        </details>
      </article>;
    })}
    </div>
    <p className="auction-note">Planning estimate, not a fit guarantee. The model uses a rectangular cargo envelope, straight rear loading and uniform box orientation; real wheel arches, sloping roof, door shape, seat position and mixed packing may change results. Measure the actual vehicle and packaged item. Check the door-jamb payload label, subtract passengers and existing cargo, secure cargo, preserve driver visibility and never exceed vehicle or tire limits. Only stack if packaging permits it.</p>
  </section>;
}
