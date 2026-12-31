import {projects,matchProjects,covers} from './projects.js';

export function projectLink(key) {
  const [repo,title,description]=projects[key];
  const a=document.createElement('a');
  a.href='https://github.com/SeJay134/'+repo;
  a.target='_blank'; a.rel='noopener noreferrer'; a.className='project-link';
  const label=document.createElement('strong');
  label.textContent=title+' ↗';
  const [cover,tools]=covers[key];
  const image=document.createElement('img');
  image.src='./assets/cards/'+cover+'.webp';image.alt='';image.loading='lazy';
  const stack=document.createElement('small');stack.textContent=tools;
  const source=document.createElement('span');
  source.innerHTML='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.5c-2.23.48-2.7-.95-2.7-.95-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.22.83 1.22.83.72 1.22 1.87.87 2.33.66.07-.51.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.96 0-.87.31-1.59.82-2.15-.08-.2-.35-1.02.08-2.12 0 0 .67-.22 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.43 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.08-1.87 3.75-3.65 3.95.29.25.54.74.54 1.49v2.21c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"/></svg> GitHub';
  a.append(image,label,description,stack,source);
  return a;
}

export function setupChat(){
  const form=document.querySelector('#ask');
  const input=form.elements.question;
  const log=document.querySelector('#messages');
  const mode=document.querySelector('#mode');
  const model=globalThis.LanguageModel;
  let previous=[],session,serial=0;
  const fallback='Local project search';
  mode.textContent=fallback;
  function message(text,mine=false){
    const p=document.createElement('p');
    p.textContent=text;
    if(mine)p.className='mine';
    log.append(p);
    log.scrollTop=log.scrollHeight;
    return p;
  }
  function clear(){
    serial++;
    delete document.body.dataset.thinking;
    session?.destroy();session=null;
    previous=[];log.replaceChildren();input.value='';
    mode.textContent=fallback;
    message('Ask about Sergei’s projects, tools or GitHub repositories.');
  }
  clear();
  document.querySelector('#reset').onclick=clear;
  async function ask(raw){
    const q=raw.trim();
    if(!q)return;
    const id=++serial;
    document.body.dataset.thinking="true";
    message(q,true);input.value='';
    const keys=matchProjects(q,previous);
    if(keys.length)previous=keys;
    const answer=message('Searching projects…');
    let result='';
    try{
      try{
        const ready=await fetch('/api/ready',{signal:AbortSignal.timeout(5000),cache:'no-store'});
        if(ready.ok && (await ready.json()).status==='ready' && id===serial){
          mode.textContent='Portfolio AI · Server';
          const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({message:q}),signal:AbortSignal.timeout(45000)});
          if(r.ok){const data=await r.json();if(typeof data.reply==='string')result=data.reply.trim();}
        }
      }catch{/* Offline preview uses local search or an installed model. */}
      if(!result && model && await model.availability()==='available' && id===serial){
        if(!session){
          const created=await model.create({initialPrompts:[{role:'system',content:
            'You are Sergei’s portfolio guide. Answer briefly using only these public projects. No URLs or unsupported claims. '+JSON.stringify(projects)}]});
          if(id!==serial){created.destroy();return;}
          session=created;
        }
        mode.textContent='On-device AI · Portfolio guide';
        result=await session.prompt(q);
      }
    }catch{session?.destroy();session=null;}
    if(id!==serial)return;
    delete document.body.dataset.thinking;
    if(!result)mode.textContent=fallback;
    answer.textContent=result||(keys.length?'Matching GitHub projects':'Try “Python”, “RAG”, “web” or “automation”.');
    answer.append(...keys.map(projectLink));
    log.scrollTop=Math.max(0,answer.offsetTop-12);
  }
  form.onsubmit=e=>{e.preventDefault();ask(input.value);};
  for(const b of document.querySelectorAll('[data-ask]'))b.onclick=()=>ask(b.textContent);
}
