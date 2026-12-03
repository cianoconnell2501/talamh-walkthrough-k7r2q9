function createInteriorWalk(T, architecture, furnishings, exterior, siteClear, siteGround, garage) {
  exterior.initialize();
  const leaves=[...architecture.doors,...exterior.leaves];
  const clearance=.25, furnitureRadius=.16;
  const doorways=leaves.map(leaf=>{
    const a=leaf.closedA||leaf.a,b=leaf.closedB||leaf.b;
    const dx=b[0]-a[0],dz=b[1]-a[1],width=Math.hypot(dx,dz);
    return {leaf,cx:(a[0]+b[0])/2,cz:(a[1]+b[1])/2,tx:dx/width,tz:dz/width,width};
  });
  let firstKitchenApproach=true,height=0,style='traditional';
  const clamp=(v,l,r)=>Math.max(l,Math.min(v,r));
  function boxContact(x,z,l,r,b,t,radius,normal){
    const dx=x-clamp(x,l,r),dz=z-clamp(z,b,t);
    if(dx*dx+dz*dz>=radius*radius)return false;
    if(normal){const len=Math.hypot(dx,dz)||1;normal.x=dx/len;normal.z=dz/len;}
    return true;
  }
  function hitsFurniture(b,x,z,normal){
    if(!boxContact(x,z,b.minX,b.maxX,b.minZ,b.maxZ,furnitureRadius,normal))return false;
    if(b.hw===undefined)return true;
    const dx=x-b.cx,dz=z-b.cz;
    if(!boxContact(dx*b.cos-dz*b.sin,dx*b.sin+dz*b.cos,-b.hw,b.hw,-b.hd,b.hd,furnitureRadius,normal))return false;
    if(normal){
      const worldX=normal.x*b.cos+normal.z*b.sin;
      normal.z=-normal.x*b.sin+normal.z*b.cos;normal.x=worldX;
    }
    return true;
  }
  function leafOpen(leaf){return (leaf.progress??exterior.value(leaf.id))>=.90;}
  function hitsLeaf(x,z,leaf,normal) {
    if(leafOpen(leaf))return false;
    const {a,b}=leaf,dx=b[0]-a[0],dz=b[1]-a[1];
    const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
    const nx=x-a[0]-t*dx,nz=z-a[1]-t*dz,dist=Math.hypot(nx,nz);
    if(dist>=clearance+.021)return false;
    if(normal){normal.x=nx/(dist||1);normal.z=nz/(dist||1);}
    return true;
  }
  // Bridge the shell thickness at clear openings. A closed door retains its
  // collision segment and the surrounding exterior wall still bounds the walk.
  function portalFloor(x,z){
    for(const door of exterior.leaves){
      if(exterior.value(door.id)<.04)continue;
      const [ax,az]=door.closedA,[bx,bz]=door.closedB;
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),u=((x-ax)*dx+(z-az)*dz)/len;
      if(u<clearance||u>len-clearance)continue;
      if(Math.abs((x-ax)*dz-(z-az)*dx)/len<.72)return door.floorY;
    }
    return null;
  }
  function inGarage(x,z){return x>garage.x+.47&&x<garage.x+garage.width-.47&&z<garage.z-.47&&z>garage.z-garage.depth+.47;}
  function support(x,z,previous,normal) {
    let y=architecture.floorAt(x,z,previous);
    let level=Number(y>1.62);
    // The traced floor mask already includes 0.15 m at outside walls. Keep
    // another 0.10 m at those edges for the camera's body and near plane.
    const extra=.10;
    const inside=Number.isFinite(y)&&architecture.contains(x,z,level)
      &&architecture.contains(x-extra,z,level)&&architecture.contains(x+extra,z,level)
      &&architecture.contains(x,z-extra,level)&&architecture.contains(x,z+extra,level);
    if(!inside){
      const threshold=portalFloor(x,z);
      if(threshold!==null)y=threshold;
      else if(inGarage(x,z)){if(boxContact(x,z,garage.x,garage.x+garage.width,garage.z-7.125,garage.z-7.025,.16,normal))return null;y=garage.y;}
      else if(siteClear(x,z))y=siteGround(x,z);
      else return null;
      level=0;
    }
    if(Math.abs(y-previous)>.32)return null;
    if(architecture.blocks.some(b=>b.level===level&&boxContact(x,z,b.x0,b.x1,b.z0,b.z1,clearance,normal)))return null;
    if(furnishings.obstacles.some(b=>b.level===level&&hitsFurniture(b,x,z,normal)))return null;
    if(leaves.some(d=>d.level===level&&hitsLeaf(x,z,d,normal)))return null;
    return y;
  }
  function doorwayAssist(p,delta){
    const speed=Math.hypot(delta.x,delta.z);if(speed<.00001)return;
    for(const door of doorways){
      if(door.leaf.level!==Number(height>1.62))continue;
      const rx=p.x-door.cx,rz=p.z-door.cz;
      const lateral=rx*door.tx+rz*door.tz,depth=rx*door.tz-rz*door.tx;
      const advance=delta.x*door.tz-delta.z*door.tx;
      if(Math.abs(depth)>1.35||Math.abs(lateral)>.535||depth*advance>0||Math.abs(advance)<speed*Math.cos(Math.PI/6))continue;
      if(firstKitchenApproach&&door.leaf.id==='Kitchen lobby'&&p.z>door.cz){
        architecture.setOpen(door.leaf.id,true);firstKitchenApproach=false;
      }
      if(!leafOpen(door.leaf)&&!(door.leaf.id==='Kitchen lobby'&&door.leaf.open))continue;
      const clearHalf=Math.max(.025,door.width/2-clearance-.09);
      const error=Math.max(0,Math.abs(lateral)-clearHalf);
      const nudge=Math.sign(lateral)*Math.min(error,speed*.86*(1-.45*Math.abs(depth)/1.35));
      delta.x-=door.tx*nudge;delta.z-=door.tz*nudge;return;
    }
  }
  function boundaryNormal(x,z,previous,normal){
    // Floor support includes irregular exterior bounds and landing/flight joins.
    // Sample the free side of this boundary only when no solid supplied a normal.
    const e=.006;
    normal.x=Number(support(x+e,z,previous)!==null)-Number(support(x-e,z,previous)!==null);
    normal.z=Number(support(x,z+e,previous)!==null)-Number(support(x,z-e,previous)!==null);
    const len=Math.hypot(normal.x,normal.z)||1;normal.x/=len;normal.z/=len;
  }
  function move(p,x,z) {
    const startX=p.x,startZ=p.z,startY=height;
    const delta={x:x-startX,z:z-startZ};
    doorwayAssist(p,delta);
    slide(p,delta);
    // A tangent between two converging contacts must never push a walker
    // backwards. Stay at the last valid position when the corner is closed.
    if((p.x-startX)*(x-startX)+(p.z-startZ)*(z-startZ)<0){
      p.x=startX;p.z=startZ;height=startY;
    }
  }
  function slide(p,delta){
    let previousNormal=null;
    // Each input substep sweeps to the first contact, then spends its remaining
    // distance on the tangent. The next contact handles the other face at a corner.
    for(let i=0;i<3&&Math.hypot(delta.x,delta.z)>.00003;i++){
      const originX=p.x,originZ=p.z,oldHeight=height;
      const clear=support(originX+delta.x,originZ+delta.z,height);
      if(clear!==null){p.x+=delta.x;p.z+=delta.z;height=clear;return;}
      let lo=0,hi=1;
      for(let j=0;j<10;j++){
        const mid=(lo+hi)/2;
        if(support(originX+mid*delta.x,originZ+mid*delta.z,oldHeight)===null)hi=mid;
        else lo=mid;
      }
      const hitX=originX+hi*delta.x,hitZ=originZ+hi*delta.z,normal={x:0,z:0};
      support(hitX,hitZ,oldHeight,normal);
      if(!normal.x&&!normal.z)boundaryNormal(hitX,hitZ,oldHeight,normal);
      p.x=originX+lo*delta.x;p.z=originZ+lo*delta.z;
      height=support(p.x,p.z,oldHeight)??oldHeight;
      const inward=delta.x*normal.x+delta.z*normal.z;
      if(inward>=-.000001)return;
      delta.x=(delta.x-inward*normal.x)*(1-lo);
      delta.z=(delta.z-inward*normal.z)*(1-lo);
      if(previousNormal&&delta.x*previousNormal.x+delta.z*previousNormal.z<-.000001)return;
      previousNormal=normal;
    }
  }
  function toggle(id) {
    if(id==='Kitchen lobby')firstKitchenApproach=false;
    if(exterior.has(id))exterior.toggle(id);else architecture.toggle(id);
  }
  function setOpen(id,open) {
    if(exterior.has(id))exterior.setOpen(id,open);else architecture.setOpen(id,open);
  }
  function update(dt) {
    const a=architecture.update(dt),b=exterior.update(dt);
    return a||b;
  }
  const styles={traditional:'Traditional timber',glass:'Glass panels',metal:'Metal balusters'};
  const picker=document.getElementById('banister-picker');
  const choices=picker.querySelector('[role=group]');
  function setStyle(value,save=true){
    if(!architecture.styles.includes(value))return;
    architecture.setBanister(value);style=value;
    for(const button of choices.children)button.setAttribute('aria-pressed',String(button.value===style));
    if(save){try{localStorage.setItem('talamh-jamie-phase2-banister',style);}catch{}}
  }
  for(const key of architecture.styles){
    const button=document.createElement('button');button.type='button';button.value=key;
    button.textContent=styles[key]||key;
    button.onclick=()=>{setStyle(key);picker.dispatchEvent(new Event('stylechange'));};
    choices.appendChild(button);
  }
  picker.querySelector('[data-close]').onclick=()=>picker.hidden=true;
  let initialStyle=style;
  try {initialStyle=localStorage.getItem('talamh-jamie-phase2-banister')||style;}catch{}
  setStyle(architecture.styles.includes(initialStyle)?initialStyle:style,false);
  const outside=new T.Vector3(6.05,0,2.88),inside=new T.Vector3(6.05,0,.25),aim=new T.Vector3(6.05,0,-3);
  return {move,toggle,setOpen,update,outside,inside,aim,get floor(){return height;},
    resetHeight(value){firstKitchenApproach=true;height=value;},support,
    inBuilding(x,z){return architecture.contains(x,z,Number(height>1.62))||inGarage(x,z);},
    frontReady:()=>exterior.value('Front door')>=.96,frontShut:()=>exterior.value('Front door')===0,
    detect(object){
      for(let node=object;node;node=node.parent){
        if(node.userData.walkDoor)return node.userData.walkDoor;
        if(node.userData.banister)return 'banister';
      }
    },
    setStyle,get style(){return style;},showPicker(){picker.hidden=false;},
    closePicker(){picker.hidden=true;},serializeDoors(){
      return [...exterior.serialize(),...architecture.doors.filter(d=>d.open).map(d=>d.id)];
    }};
}
