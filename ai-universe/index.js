import {core,planets} from './config/universe.js';
import {swipe} from './interactions/sheet.js';
import {sheet} from './interactions/sheet.js';
import { routes } from './interactions/projects.js';
import { projectLink,setupChat } from './interactions/chat.js';
setupChat();
import { expertise, nextSelection } from './interactions/expertise.js';
const host=document.querySelector('#scene');
const button=document.querySelector('#motion');
const status=document.querySelector('#status');
const panel=document.querySelector('#details');
const choices=[...document.querySelectorAll('[data-planet]')];
const syncSheet=sheet(panel,close);
let universe=null,selected=null;
function showSelection(name){
  const opening=!selected;
  selected=name;
  for(const choice of choices)choice.setAttribute('aria-pressed',String(choice.dataset.planet===name));
  const keyboard=document.activeElement?.matches('[data-planet]');
  panel.hidden=!name;
  syncSheet(name,opening);
  document.querySelector('.demo-controls').classList.toggle('exploring',!!name);
  document.querySelector('#chat').hidden=name!=='AI';
  document.querySelector('#projects').replaceChildren(...(routes[name]||[]).map(projectLink));
  if(name){
    const tint=[core,...planets].find(p=>p.name===name).color;
    panel.style.setProperty('--accent','#'+tint.toString(16).padStart(6,'0'));
    document.querySelector('#detail-key').textContent=name;
    document.querySelector('#detail-title').textContent=expertise[name].title;
    document.querySelector('#detail-description').textContent=expertise[name].description;
    if(keyboard)document.querySelector('#close-details').focus({preventScroll:true});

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
    button.setAttribute('aria-label',paused?'Resume motion':'Pause motion');
    button.textContent=paused?'Resume':'Pause';
    button.setAttribute('aria-pressed',String(paused));
  },onSelectionChange:showSelection});
  if(selected)universe.select(selected);
  button.hidden=false;
  button.addEventListener('click',()=>universe.toggleMotion());
  status.hidden=true;
  window.addEventListener('pagehide',event=>{if(!event.persisted)universe.dispose();});
}catch(error){
  console.warn('AI Universe fallback:',error);
  status.textContent='3D preview unavailable. Expertise controls remain available.';
}

const order=choices.map(c=>c.dataset.planet);
for(const area of [host,panel]){
  let start;
  area.addEventListener('touchstart',e=>{
    start=e.touches.length===1&&!e.target.closest('input,button')?e.touches[0]:null;
  },{passive:true});
  area.addEventListener('touchend',e=>{
    if(!start||!selected)return;
    const end=e.changedTouches[0];
    const step=swipe(end.clientX-start.clientX,end.clientY-start.clientY);
    start=null;
    if(step){
      e.preventDefault();
      choose(order[(order.indexOf(selected)+step+order.length)%order.length]);
    }
  },{passive:false});
}
