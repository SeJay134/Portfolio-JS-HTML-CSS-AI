import { describe,expect,it } from "vitest";
import { estimateCargo, vehicles, type CargoProfile } from "../../../src/lib/cargoFit";
const p:CargoProfile={interior:[60,40,30],opening:[36,28],volume:50};
describe("cargo fit",()=>{
 it("rejects items that cannot enter despite small volume",()=>expect(estimateCargo([40,38,29],1,p,0,false,true)?.capacity).toBe(0));
 it("rotates boxes when permitted",()=>expect(estimateCargo([20,29,35],1,p,0,false,true)?.fit).toBe(true));
 it("does not tip upright cargo",()=>expect(estimateCargo([20,29,35],1,p,0,true,true)?.fit).toBe(false));
 it("counts trips and disables stacking",()=>{expect(estimateCargo([20,20,10],12,p,0,true,false)?.trips).toBe(2);expect(estimateCargo([20,20,10],12,p,0,true,true)?.fit).toBe(true);});
 it("honors clearance and rejects invalid input",()=>{expect(estimateCargo([60,36,28],1,p,2,false,true)?.fit).toBe(false);expect(estimateCargo([0,20,20],1,p,0,false,true)).toBeNull();});
 it("uses published volumes for both models",()=>expect(vehicles.map(v=>[v.up.volume,v.down.volume])).toEqual([[34.3,67.3],[29,69]]));
});
