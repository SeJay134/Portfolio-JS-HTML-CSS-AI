export type Dimensions = [number, number, number];
export type CargoProfile = { interior: Dimensions; opening: [number, number]; volume: number };
export const vehicles = [
  { id: "prius", name: "2013 Toyota Prius v", source: "Toyota published cargo volume; approximate dimensions from same-generation measurements.", up: { interior: [36, 40, 26], opening: [33, 26], volume: 34.3 }, down: { interior: [68, 40, 26], opening: [33, 26], volume: 67.3 } },
  { id: "jeep", name: "2002 Jeep Liberty Sport", source: "Published cargo volume; interior and opening dimensions are provisional estimates, not verified measurements.", up: { interior: [30, 40, 32], opening: [36, 30], volume: 29 }, down: { interior: [60, 40, 32], opening: [36, 30], volume: 69 } },
] satisfies { id: string; name: string; source: string; up: CargoProfile; down: CargoProfile }[];

export function estimateCargo(box: Dimensions, quantity: number, profile: CargoProfile, clearance: number, upright: boolean, stack: boolean) {
  if (![...box, ...profile.interior, ...profile.opening, profile.volume].every(n => Number.isFinite(n) && n > 0) || !Number.isSafeInteger(quantity) || quantity < 1 || !Number.isFinite(clearance) || clearance < 0) return null;
  const [l,w,h] = box;
  const orientations: Dimensions[] = upright ? [[l,w,h],[w,l,h]] : [[l,w,h],[l,h,w],[w,l,h],[w,h,l],[h,l,w],[h,w,l]];
  const usable = profile.interior.map(n => Math.max(0,n-clearance));
  const opening = profile.opening.map(n => Math.max(0,n-clearance));
  const boxVolume = l*w*h/1728;
  const volumeLimit = Math.floor(profile.volume/boxVolume);
  let capacity = 0;
  let orientation: Dimensions | null = null;
  for (const [a,b,c] of orientations) {
    // Straight loading through the rear opening; no diagonal maneuver assumed.
    if (b > opening[0] || c > opening[1]) continue;
    const layers = stack ? Math.floor(usable[2]/c) : Math.min(1,Math.floor(usable[2]/c));
    const count = Math.min(volumeLimit,Math.floor(usable[0]/a)*Math.floor(usable[1]/b)*layers);
    if (count > capacity) { capacity = count; orientation = [a,b,c]; }
  }
  return { capacity, orientation, trips: capacity ? Math.ceil(quantity/capacity) : null, totalVolume: boxVolume*quantity, fit: capacity >= quantity };
}
