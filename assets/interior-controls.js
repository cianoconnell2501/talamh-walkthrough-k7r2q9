/* Interior controls use the same style, lighting and storage state as the scene. */
function createJamieInteriorControls({styles,storageKey,setNight,solar,initial,stylesReady,warmed}) {
  const box=document.getElementById('interior-actions'),opener=document.getElementById('interior-style-button');
  const panel=document.getElementById('interior-style-panel'),nightButton=document.getElementById('night-mode');
  const options=panel.querySelector('[role=group]'),close=panel.querySelector('[data-close]');
  const summary=solar.querySelector('summary'),solarHolder=solar.parentElement;
  let indoors=false,night=false,requested=0;
  function paint(id){
    for(const b of options.children)b.setAttribute('aria-pressed',String(b.dataset.style===id));
  }
  function showPanel(open,focus=false){
    panel.hidden=!open;opener.setAttribute('aria-expanded',String(open));
    if(open){solar.open=false;options.querySelector('[aria-pressed=true]')?.focus();}
    else if(focus)opener.focus();
  }
  for(const style of styles.list()){
    const item=document.createElement('button');item.type='button';item.dataset.style=style.id;
    const label=document.createElement('span');label.textContent=style.label;item.append(label);
    const strip=document.createElement('span');strip.className='style-swatches';strip.setAttribute('aria-hidden','true');
    for(const color of Object.values(style.swatches)){
      const chip=document.createElement('i');chip.style.background=typeof color==='number'?'#'+color.toString(16).padStart(6,'0'):color;strip.append(chip);
    }
    item.append(strip);options.append(item);
    item.onclick=async()=>{
      const ticket=++requested;
      for(const b of options.children)b.removeAttribute('aria-busy');
      if(!styles.isReady(style.id))item.setAttribute('aria-busy','true');
      try{
        await stylesReady;
        if(ticket!==requested)return;
        const applied=await styles.select(style.id);
        if(ticket!==requested||(!applied&&styles.active!==style.id))return;
        paint(style.id);
        try{localStorage.setItem(storageKey,style.id);}catch{}
      }catch(err){console.error('Interior style selection failed',err);panel.querySelector('[role=status]').textContent='This style could not load. Select it to retry.';}
      finally{if(ticket===requested){item.removeAttribute('aria-busy');if(styles.active===style.id)panel.querySelector('[role=status]').textContent='';}}
    };
  }
  paint(initial);window.addEventListener('jamie-interior-style',e=>paint(e.detail.id));
  opener.onclick=()=>showPanel(panel.hidden);
  close.onclick=()=>showPanel(false,true);
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!box.contains(e.target))showPanel(false);},true);
  document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();showPanel(false,true);}},true);
  function toggleNight(next){
    if(night===next)return;
    if(next)showPanel(false);
    setNight(next);night=next;
    solar.inert=night;summary.setAttribute('aria-disabled',String(night));
    if(night)solarHolder.title='Not available in night mode';else solarHolder.removeAttribute('title');
    nightButton.textContent=night?'Exit night mode':'Night mode';nightButton.setAttribute('aria-pressed',String(night));
  }
  for(const type of ['click','keydown']){
    solar.addEventListener(type,e=>{if(night){e.preventDefault();e.stopImmediatePropagation();}},true);
  }
  let ready=false,pendingNight=false;
  warmed.then(()=>{ready=true;if(pendingNight&&indoors){pendingNight=false;nightButton.removeAttribute('aria-busy');toggleNight(true);}});
  nightButton.onclick=()=>{
    if(ready){toggleNight(!night);return;}
    pendingNight=!pendingNight;nightButton.textContent=pendingNight?'Preparing night lighting…':'Night mode';
    nightButton.setAttribute('aria-busy',String(pendingNight));
  };
  window.addEventListener('jamie-walk-pose',({detail})=>{
    if(detail.active===indoors)return;
    indoors=detail.active;
    if(!indoors){pendingNight=false;nightButton.removeAttribute('aria-busy');nightButton.textContent='Night mode';toggleNight(false);showPanel(false);}
    box.hidden=!indoors;
  });
  return {get night(){return night;}};
}
