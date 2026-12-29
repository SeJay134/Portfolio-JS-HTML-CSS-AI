import { expertise, nextSelection } from './interactions/expertise.js';
const host=document.querySelector('#scene');
const button=document.querySelector('#motion');
const status=document.querySelector('#status');
const panel=document.querySelector('#details');
const choices=[...document.querySelectorAll('[data-planet]')];
let universe=null,selected=null;
function showSelection(name){
  selected=name;
  for(const choice of choices)choice.setAttribute('aria-pressed',String(choice.dataset.planet===name));
  panel.hidden=!name;
  if(name){
    document.querySelector('#detail-key').textContent=name;
    document.querySelector('#detail-title').textContent=expertise[name].title;
    document.querySelector('#detail-description').textContent=expertise[name].description;
  }
}
function choose(name){if(universe)universe.select(name);else showSelection(nextSelection(selected,name));}
for(const choice of choices)choice.addEventListener('click',()=>choose(choice.dataset.planet));
function close(){const old=selected;choose(null);choices.find(x=>x.dataset.planet===old)?.focus({preventScroll:true});}
document.querySelector('#close-details').addEventListener('click',close);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selected)close();});
try{
  const {mountUniverse}=await import('./core/mount.js');
  universe=await mountUniverse(host,{onMotionChange(paused){
    button.textContent=paused?'Resume motion':'Pause motion';
    button.setAttribute('aria-pressed',String(paused));
  },onSelectionChange:showSelection});
  if(selected)universe.select(selected);
  button.hidden=false;
  button.addEventListener('click',()=>universe.toggleMotion());
  status.textContent='Live 3D prototype · Reality dissolution & interactive planets.';
  window.addEventListener('pagehide',event=>{if(!event.persisted)universe.dispose();});
}catch(error){
  console.warn('AI Universe fallback:',error);
  status.textContent='3D preview unavailable. Expertise controls remain available.';
}
