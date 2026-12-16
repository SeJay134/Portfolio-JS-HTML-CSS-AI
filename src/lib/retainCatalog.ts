export type Film = {code:string;formula:string;aliases:string[];by_line:Record<string,string>};
export type Catalog = {films:Film[];source:"starter"|"private"};
export const normalizeFilm=(s:string)=>s.trim().toUpperCase();
const normalize=normalizeFilm;
function distance(a:string,b:string):number{
  let previous=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const next=[i];
    for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));
    previous=next;
  }
  return previous[b.length];
}
export function resolveFilm(raw:string,catalog:Catalog){
  const text=normalize(raw);
  const exact=catalog.films.find(f=>f.code===text);
  if(exact)return {code:exact.code,kind:"exact" as const,candidates:[exact.code]};
  const alias=catalog.films.find(f=>f.aliases.includes(text));
  if(alias)return {code:alias.code,kind:"alias" as const,candidates:[alias.code]};
  const candidates=text.length>=3&&text.length<=24?catalog.films.filter(f=>distance(text,f.code)===1).map(f=>f.code).sort():[];
  // Even unique one-character matches are only suggestions; never invent a film.
  return {code:"",kind:"unresolved" as const,candidates};
}
export function catalogFormula(pallet:string,film:string,catalog:Catalog,overrides:Record<string,string>={}){
  const code=normalize(film),line=normalize(pallet).slice(0,4);
  const entry=catalog.films.find(f=>f.code===code);
  if(!entry)return "";
  return overrides[line+":"+code]||entry.by_line[line]||overrides[code]||entry.formula||"";
}
export function catalogIssues(film:string,catalog:Catalog){
  return film.trim()&&!catalog.films.some(f=>f.code===normalize(film))?["Choose a Film Type from the approved catalog."]:[];
}
