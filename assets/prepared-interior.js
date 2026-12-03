// Bind the original shaders and interactions to losslessly decoded mesh data.
async function loadPreparedInterior(T,house){
 const worker=new Worker(window.jamieWorkerURL),shapes=[];
 const meta=await new Promise((resolve,reject)=>{
   worker.onerror=e=>{worker.terminate();reject(Error(e.message));};
   worker.onmessage=({data})=>{
     if(data.shapes){for(const s of data.shapes)shapes[s.id]=s;return;}
     worker.terminate();if(data.error)reject(Error(data.error));else resolve(data.meta);
   };
   worker.postMessage({manifest:JAMIE_INTERIOR_MANIFEST,assets:window.jamiePreparedFiles});
 });
 const geos=new Array(shapes.length),materials=new Array(meta.materials.length);
 function geometry(i){
   if(geos[i])return geos[i];const s=shapes[i],g=new T.BufferGeometry();
   for(const [key,a] of Object.entries(s.attrs))g.setAttribute(key,new T.BufferAttribute(a.array,a.size));
   if(s.index)g.setIndex(new T.BufferAttribute(s.index.array,1));
   for(const v of s.groups)g.addGroup(v.start,v.count,v.materialIndex);
   g.boundingBox=new T.Box3(new T.Vector3().fromArray(s.attrs.position.min),new T.Vector3().fromArray(s.attrs.position.max));
   g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(s.sphere),s.sphere[3]);shapes[i]=null;return geos[i]=g;
 }
 function material(i){
   if(materials[i])return materials[i];const m=meta.materials[i];
   const base=m.data.jamieFinish?JamieMaterials.get(T,m.data.jamieFinish):null;
   const obj=base?(m.registry?base:base.clone()):new T[m.type]();
   Object.assign(obj,m.values);obj.name=m.name;Object.assign(obj.userData,m.data);
   for(const [k,v] of Object.entries(m.colors))obj[k].fromArray(v);return materials[i]=obj;
 }
 const walls=new Map(meta.roomWalls);let j=0;
 for(const child of house.children)child.traverse(o=>{if(walls.has(j))o.userData.roomWallKey=walls.get(j);j++;});
 const slab=house.getObjectByName('First-floor ceiling slab');
 if(slab){const side=slab.material,ceiling=JamieMaterials.get(T,'ceiling');slab.material=[side,side,side,ceiling,side,side];}
 const nodes=[];let start=performance.now();
 for(const n of meta.nodes){
   let o;
   if(n.geometry===undefined)o=new T.Group();
   else{
     const g=geometry(n.geometry),m=Array.isArray(n.material)?n.material.map(material):material(n.material);
     if(n.matrices){o=new T.InstancedMesh(g,m,n.count);o.instanceMatrix.array.set(n.matrices);o.computeBoundingSphere();}
     else o=new T.Mesh(g,m);
     o.castShadow=n.cast;o.receiveShadow=n.receive;o.renderOrder=n.order;
   }
   o.name=n.name;o.userData=n.data;o.position.fromArray(n.p);o.quaternion.fromArray(n.q);o.scale.fromArray(n.s);
   (n.parent<0?house:nodes[n.parent]).add(o);nodes.push(o);
   if(n.data.styleId)JamieInteriorStyles.registerGroup(n.data.styleId,o);
   o.visible=n.visible;
   if(performance.now()-start>=6){await new Promise(r=>setTimeout(r,0));start=performance.now();}
 }
 const doors=meta.doors.map(d=>{
   const door={id:d.id,level:d.level,a:d.a,b:d.b,group:nodes[d.group],open:false,progress:0};
   door.pose=()=>{const t=door.progress,angle=door.group.rotation.y=d.swing*t*t*(3-2*t);
     const c=Math.cos(angle),s=Math.sin(angle);door.b[0]=d.a[0]+d.dx*c+d.dz*s;door.b[1]=d.a[1]-d.dx*s+d.dz*c;};
   return door;
 });
 const root=nodes[meta.structure],styleGroups=new Map(meta.styles.map(s=>[s,root.getObjectByName(s+' stair and landing balustrade')]));
 const interiors=attachInteriorWalk(root,meta.styles,doors,meta.blocks,meta.stair,styleGroups);
 interiors.roomPolygons=meta.roomPolygons;
 const furnishings={group:nodes[meta.furniture],dressingGroup:nodes[meta.dressing],obstacles:meta.obstacles,
   lightSources:meta.lightSources,emissiveMaterials:meta.emissive.map(material)};
 const compiled={batches:meta.batches,recordNames:meta.recordNames,originals:meta.originals,geometry,release(){geos.length=0;shapes.length=0;this.batches=this.originals=this.recordNames=null;}};
 return {interiors,furnishings,compiled};
}

function attachInteriorWalk(root,styles,doors,blocks,stair,styleGroups){
  const FFL=3.225;
  const groundRoom=(x,d)=>(
    (x>=.505&&x<=11.292&&d>=.505&&d<=10.946) ||
    (x>=4.76&&x<=7.329&&d>=-1.10&&d<=.65) ||
    (x>=.80&&x<=5.12&&d>=9.35&&d<=14.99) ||
    (d>=10.82&&d<=11.62&&((x>=6.475&&x<=7.375)||(x>=8.6&&x<=9.5))) ||
    (x>=5.91&&x<=10.08&&d>=11.53&&d<=12.02)
  );
  function onFlight(x,d){return x>=6.486&&x<=7.394&&d>=stair.bottom-.085&&d<=stair.top+.045;}
  function upperRoom(x,d){
    if(x<.505||x>11.295||d<.505||d>9.59)return false;
    return !(x>4.95&&x<7.43&&d<3.19) || onFlight(x,d);
  }
  const byId=new Map(doors.map(o=>[o.id,o]));
  function setBanister(value){if(styles.includes(value))for(const [id,g] of styleGroups)g.visible=(id===value);}
  setBanister('traditional');
  return {group:root,styles,doors,blocks,setBanister,stair,
    contains(x,z,level){const d=-z;return onFlight(x,d)||(level?upperRoom(x,d):groundRoom(x,d));},
    floorAt(x,z,previous=0){
      const d=-z;
      if(onFlight(x,d)){
        // A continuous support plane gives a natural eye movement over the treads.
        const first=stair.bottom-.085,progress=Math.max(0,Math.min(1,(d-first)/(stair.top-first)));
        return FFL*progress;
      }
      if(previous>FFL/2)return upperRoom(x,d)?FFL:null;
      return groundRoom(x,d)?0:null;
    },
    setOpen(id,open){const door=byId.get(id);if(door)door.open=open;},
    toggle(id){const door=byId.get(id);if(door)door.open=!door.open;},
    update(dt){
      let changed=false;
      for(const door of doors){
        const dist=Number(door.open)-door.progress;if(!dist)continue;
        door.progress+=Math.sign(dist)*Math.min(Math.abs(dist),dt*1.65);door.pose();changed=true;
      }
      return changed;
    }};
}
