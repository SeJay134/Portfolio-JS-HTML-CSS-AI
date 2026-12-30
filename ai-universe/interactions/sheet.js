export const levels=[25,50,85];
export function snap(percent,velocity=0){
  const predicted=percent+Math.max(-22,Math.min(22,velocity*120));
  return [0,...levels].reduce((best,n)=>Math.abs(n-predicted)<Math.abs(best-predicted)?n:best);
}
export function sheet(panel,close){
  const handle=panel.querySelector('#handle');
  const body=panel.querySelector('#sheet-body');
  let level=50, drag=null, moved=false;
  function set(n){
    drag=null;
    panel.classList.remove('dragging');
    panel.style.removeProperty('height');
    if(!n){close();return;}
    level=n;
    panel.style.setProperty('--sheet',n+'dvh');
    handle.setAttribute('aria-label','Panel '+n+'%. Tap to resize or use arrow keys');
  }
  handle.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    moved=false;
    drag={id:e.pointerId,y:e.clientY,h:panel.offsetHeight,t:e.timeStamp};
    handle.setPointerCapture(e.pointerId);
    panel.classList.add('dragging');
  };
  handle.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const dy=drag.y-e.clientY;
    if(Math.abs(dy)>4)moved=true;
    panel.style.height=Math.max(60,Math.min(innerHeight*.9,drag.h+dy))+'px';
  };
  handle.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return;
    const delta=100*(drag.y-e.clientY)/innerHeight;
    const v=delta/Math.max(60,e.timeStamp-drag.t);
    set(moved?snap(100*drag.h/innerHeight+delta,v):level);
  };
  handle.onpointercancel=()=>set(level);
  handle.onclick=e=>{if(!moved||!e.detail)set(level===85?25:level===25?50:85);};
  handle.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    set(levels[Math.min(2,levels.indexOf(level)+(e.key==='ArrowUp'?1:-1))]??0);
  };
  panel.querySelector('input').onfocus=()=>set(85);
  return (name,opening)=>{
    document.body.classList.toggle('inspecting',!!name);
    if(!name||opening)set(50);
    body.scrollTop=0;
  };
}
