function mountJamieInteriorGuide(architecture) {
  const panel = document.querySelector('#interior-plan');
  const toggle = panel.querySelector('button');
  const svg = panel.querySelector('svg');
  const notice = document.querySelector('#room-notice');
  const floorNames = ['Ground floor', 'First floor'];
  const ns = 'http://www.w3.org/2000/svg';
  const rectangle = (x0, x1, d0, d1) => [[x0,d0],[x1,d0],[x1,d1],[x0,d1]];
  // CAD coordinates use positive depth into the house. SVG y is world z.
  const floors=architecture.roomPolygons;
  const outlines = [
    [[.18,.16],[4.45,.16],[4.45,-1.43],[7.64,-1.43],[7.64,.16],[11.62,.16],[11.62,11.16],[5.41,11.16],[5.41,15.30],[.49,15.30],[.49,9.91],[.18,9.91]],
    rectangle(.18,11.64,.16,9.96)
  ];
  function create(tag,attrs,parent=svg) {
    const node=document.createElementNS(ns,tag);
    for(const [name,value] of Object.entries(attrs))node.setAttribute(name,value);
    parent.append(node);return node;
  }
  function contains(ring,x,d) {
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [a,b]=ring[i],[c,e]=ring[j];
      if((b>d)!==(e>d)&&x<(c-a)*(d-b)/(e-b)+a)inside=!inside;
    }
    return inside;
  }
  function clearOfThreshold(ring,x,d){
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [a,b]=ring[i],[c,e]=ring[j],dx=c-a,dd=e-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(d-b)*dd)/(dx*dx+dd*dd)));
      if(Math.hypot(x-a-t*dx,d-b-t*dd)<.10)return false;
    }
    return true;
  }
  const points=ring=>ring.map(([x,d])=>x+','+(-d)).join(' ');
  let layer,marker,floor=-1,active=false,announced='',candidate='',pending=0;
  let latest=null;
  function drawFloor(level) {
    floor=level;svg.replaceChildren();
    svg.setAttribute('viewBox',level?'-.65 -10.6 13.1 11.4':'-.65 -16.05 13.1 18.3');
    panel.querySelector('[data-floor]').textContent=floorNames[level];
    create('polygon',{points:points(outlines[level]),fill:'#fbfaf5',stroke:'#394d44','stroke-width':.24});
    layer=create('g',{});
    for(const [name,ring] of floors[level])create('polygon',{'data-room':name,points:points(ring),fill:'none'},layer);
    for(const b of architecture.blocks.filter(b=>b.level===level)){
      create('rect',{x:b.x0,y:b.z0,width:b.x1-b.x0,height:b.z1-b.z0,fill:'#42534b'});
    }
    const s=architecture.stair;
    if(level)create('rect',{x:4.98,y:-3.2,width:1.50,height:3.03,fill:'#d2d7cf'});
    for(let i=0;i<14;i++){
      const y=-(s.bottom+i*(s.top-s.bottom)/13);
      create('line',{x1:s.left,y1:y,x2:s.right,y2:y,stroke:'#919c91','stroke-width':.055});
    }
    marker=create('g',{});create('path',{d:'M0 0 L-.64 -1.32 Q0 -1.65 .64 -1.32 Z',fill:'#127457',opacity:.36},marker);
    create('circle',{r:.29,fill:'#086852',stroke:'white','stroke-width':.09},marker);
  }
  function announce(room,key){
    if(!active||candidate!==key||!latest)return;
    announced=key;
    for(const p of layer.children)p.setAttribute('fill',p.getAttribute('data-room')===room?'#dce8dd':'none');
    notice.textContent=room;notice.classList.remove('show');void notice.offsetWidth;notice.classList.add('show');
  }
  function update({detail}){
    if(!detail.active){
      if(active){clearTimeout(pending);panel.hidden=true;notice.textContent='';notice.classList.remove('show');announced=candidate='';floor=-1;latest=null;}
      active=false;return;
    }
    active=true;panel.hidden=false;latest=detail;
    const {x,z,yaw}=detail,level=Number(detail.floor===1);
    if(floor!==level)drawFloor(level);
    marker.setAttribute('transform','translate('+x+' '+z+') rotate('+(yaw*180/Math.PI)+')');
    const area=floors[level].find(([,ring])=>contains(ring,x,-z));
    const room=area?.[0]||'';
    const key=room?level+'-'+room:'';
    if(key===candidate)return;
    if(area&&announced&&key!==announced&&!clearOfThreshold(area[1],x,-z)){clearTimeout(pending);candidate=announced;return;}
    candidate=key;clearTimeout(pending);
    if(room&&key!==announced)pending=setTimeout(()=>announce(room,key),310);
    if(!room)pending=setTimeout(()=>{if(!candidate){announced='';for(const p of layer.children)p.setAttribute('fill','none');}},700);
  }
  toggle.addEventListener('click',()=>{
    const expanded=toggle.getAttribute('aria-expanded')!=='true';
    toggle.setAttribute('aria-expanded',String(expanded));svg.style.display=expanded?'':'none';
  });
  const card=document.querySelector('.card');
  function place(){panel.style.top=(card.getBoundingClientRect().bottom+7)+'px';}
  new ResizeObserver(place).observe(card);window.addEventListener('resize',place);place();
  window.addEventListener('jamie-walk-pose',update);
}
