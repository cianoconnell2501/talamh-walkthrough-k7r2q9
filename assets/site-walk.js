function createSiteWalk({camera,controls,canvas,start,houseCentre,ground,canStand,onChange,onEnter,interior}){
 const button=document.querySelector('#walk-toggle'),pad=document.querySelector('#walk-pad'),hint=document.querySelector('#walk-hint');
 const insideButton=document.querySelector('#walk-interior'),siteHint=hint.textContent;
 let indoors=false,entry=null;
 const keys=new Set(),moves=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
 let active=false,saved,yaw=0,pitch=0,look=null,stick=null,side=0,forward=0,last=0;
 const eye=1.65,coarse=matchMedia('(pointer: coarse)');
 let usedTouch=false;
 function updatePad(){const touch=usedTouch||coarse.matches;pad.hidden=!active||!touch;if(indoors)hint.textContent='Drag to look. '+(touch?'Use the pad or arrow keys to walk.':'Use arrow keys or WASD to walk.')+' Tap a door to open or close it.';}
 function rememberTouch(){if(!usedTouch){usedTouch=true;updatePad();}}
 window.addEventListener('pointerdown',event=>{if(event.pointerType==='touch')rememberTouch();},true);
 window.addEventListener('touchstart',rememberTouch,{capture:true,passive:true});
 coarse.addEventListener('change',updatePad);
 function notifyPose(){
   const p=camera.position;
   window.dispatchEvent(new CustomEvent('jamie-walk-pose',{detail:{
     active:active&&indoors,x:p.x,z:p.z,floor:Number(interior.floor>1.6125),height:interior.floor,yaw
   }}));
 }
 function fitNearPlane(){
   if(!active)return;
   const tan=Math.tan(camera.fov*Math.PI/360);
   camera.near=Math.min(.05,.13/Math.sqrt(1+(1+camera.aspect**2)*tan*tan));
 }
 function pose(){
   const p=camera.position,c=Math.cos(pitch);
   p.y=interior.floor+eye;
   controls.target.set(p.x+8*Math.sin(yaw)*c,p.y+8*Math.sin(pitch),p.z-8*Math.cos(yaw)*c);
   camera.lookAt(controls.target);camera.updateMatrixWorld();onChange();notifyPose();
 }
 function reset(){keys.clear();look=null;stick=null;side=forward=0;pad.style.removeProperty('--dx');pad.style.removeProperty('--dy');}
 function toggle(next,shared,mode='site'){
   const entering=next&&mode==='interior';
   if(active===next&&(!next||indoors===entering))return;
   if(active&&entry)interior.setOpen('Front door',false);
   if(next&&!active)saved={p:camera.position.clone(),t:controls.target.clone(),f:camera.fov,near:camera.near};
   interior.closePicker();active=next;indoors=entering;entry=null;reset();controls.enabled=!next;
   button.textContent=next&&!indoors?'Exit walk':'Walk site';
   insideButton.textContent=indoors?'Exit interior':'Walk interior';
   button.setAttribute('aria-pressed',String(next&&!indoors));
   insideButton.setAttribute('aria-pressed',String(indoors));
   hint.textContent=indoors?'Drag to look. Use the pad or arrow keys to walk. Tap a door to open or close it.':siteHint;
   hint.hidden=!next;updatePad();
   if(next){
     onEnter();
     if(indoors)interior.resetHeight(shared?shared.p[1]-eye:0);
     const p=shared?.p||(indoors?interior.outside.toArray():[start.x,0,start.y]);
     const t=shared?.t||(indoors?interior.aim.toArray():houseCentre);
     camera.position.set(...p);
     if(!indoors)interior.resetHeight(shared?shared.p[1]-eye:ground(p[0],p[2]));
     yaw=Math.atan2(t[0]-p[0],p[2]-t[2]);
     pitch=shared?Math.atan2(t[1]-p[1],Math.hypot(t[0]-p[0],t[2]-p[2])):0;
     camera.fov=58;fitNearPlane();
     if(indoors&&!shared){interior.setOpen('Front door',true);entry={phase:'opening',time:0};}
     last=performance.now();pose();
   }else{
     camera.position.copy(saved.p);controls.target.copy(saved.t);camera.fov=saved.f;camera.near=saved.near;controls.update();notifyPose();
   }
   camera.updateProjectionMatrix();onChange();
 }
 button.onclick=()=>toggle(!active||indoors);
 insideButton.onclick=()=>toggle(!indoors,null,'interior');
 canvas.addEventListener('pointerdown',e=>{if(active&&!entry&&look===null){look={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}});
 canvas.addEventListener('pointermove',e=>{
   if(look?.id!==e.pointerId)return;
   yaw+=(e.clientX-look.x)*.004;pitch=Math.max(-1.35,Math.min(1.35,pitch-(e.clientY-look.y)*.004));
   look.x=e.clientX;look.y=e.clientY;pose();
 });
 canvas.addEventListener('lostpointercapture',e=>{if(look?.id===e.pointerId)look=null;});
 function steer(e){
   const r=pad.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.35),y=(e.clientY-r.top-r.height/2)/(r.height*.35);
   const scale=Math.max(1,Math.hypot(x,y));side=x/scale;forward=-y/scale;
   pad.style.setProperty('--dx',side*18+'px');pad.style.setProperty('--dy',-forward*18+'px');
 }
 pad.onpointerdown=e=>{if(stick!==null)return;stick=e.pointerId;pad.setPointerCapture(stick);steer(e);};
 pad.onpointermove=e=>{if(e.pointerId===stick)steer(e);};
 pad.onlostpointercapture=()=>{stick=null;side=forward=0;pad.style.removeProperty('--dx');pad.style.removeProperty('--dy');};
 window.addEventListener('keydown',e=>{
   if(!active)return;
   if(e.key==='Escape'){const menu=document.querySelector('#banister-picker');if(!menu.hidden){menu.hidden=true;return;}toggle(false);return;}
   if(!moves.includes(e.code)||e.target.closest('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
   e.preventDefault();keys.add(e.code);
 });
 window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',reset);
 function update(now){
   const dt=Math.min(indoors?.25:.06,Math.max(0,(now-last)/1000));last=now;
   if(entry){
     if(entry.phase==='opening'&&interior.frontReady())entry.phase='walking';
     if(entry.phase==='walking'){
       entry.time+=(now-entry.previous||0)/1000;
       const t=Math.min(1,entry.time/1.45),ease=t*t*(3-2*t);
       camera.position.lerpVectors(interior.outside,interior.inside,ease);pose();
       if(t>=1){entry.phase='closing';interior.setOpen('Front door',false);}
     }
     if(entry.phase==='closing'&&interior.frontShut())entry=null;
     if(entry)entry.previous=now;
     return;
   }
   const f=forward+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
   const s=side+Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
   if(!f&&!s)return;
   const step=1.45*dt/Math.max(1,Math.hypot(f,s)),p=camera.position;
   const dx=(Math.sin(yaw)*f+Math.cos(yaw)*s)*step,dz=(-Math.cos(yaw)*f+Math.sin(yaw)*s)*step;
   {
     const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.075));
     for(let i=0;i<count;i++)interior.move(p,p.x+dx/count,p.z+dz/count);
   }
   pose();
 }
 notifyPose();
 return {fitNearPlane,get inBuilding(){return active&&interior.inBuilding(camera.position.x,camera.position.z)},get indoors(){return indoors},get entering(){return Boolean(entry)},get active(){return active},toggle,update};
}
