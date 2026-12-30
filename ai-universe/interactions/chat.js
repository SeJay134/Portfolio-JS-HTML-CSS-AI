import {projects,matchProjects} from './projects.js';

export function projectLink(key) {
  const [repo,title,description]=projects[key];
  const a=document.createElement('a');
  a.href='https://github.com/SeJay134/'+repo;
  a.target='_blank'; a.rel='noopener noreferrer'; a.className='project-link';
  const label=document.createElement('strong');
  label.textContent=title+' ↗';
  a.append(label,description);
  return a;
}

export function setupChat(){
  const form=document.querySelector('#ask');
  const input=form.elements.question;
  const log=document.querySelector('#messages');
  const mode=document.querySelector('#mode');
  const model=globalThis.LanguageModel;
  let previous=[],session,serial=0;
  const fallback='Project search · No language model connected';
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
    message(q,true);input.value='';
    const keys=matchProjects(q,previous);
    if(keys.length)previous=keys;
    const answer=message('Searching projects…');
    let result='';
    try{
      if(model && await model.availability()==='available' && id===serial){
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
    if(!result)mode.textContent=fallback;
    answer.textContent=result||(keys.length?'Matching GitHub projects':'Try “Python”, “RAG”, “web” or “automation”.');
    answer.append(...keys.map(projectLink));
    log.scrollTop=Math.max(0,answer.offsetTop-12);
  }
  form.onsubmit=e=>{e.preventDefault();ask(input.value);};
  for(const b of document.querySelectorAll('[data-ask]'))b.onclick=()=>ask(b.textContent);
}
