const JamieInteriorStyles=(()=>{
  const ids=['standard','modern','traditional-irish','shaker-country','georgian-period'];
  const records=new Map(),variants=new Map(),prepared=new Map(),jobs=new Map(),warmed=new Set();
  let presetLoad,context,selected='standard',request=0,epoch=0,baseObstacles=[],collisionSets=new Map();
  const idle=()=>new Promise(resolve=>globalThis.requestIdleCallback?requestIdleCallback(resolve,{timeout:160}):setTimeout(resolve,12));
  let busy=false,requestedStyle='',entryWaiters=[],backgroundEnabled=false,backgroundJob,activeReady;
  function setBusy(value){
    busy=Boolean(value);
    if(!busy){for(const resume of entryWaiters)resume();entryWaiters=[];}
  }
  async function permit(id){
    while(busy&&requestedStyle!==id)await new Promise(resolve=>entryWaiters.push(resolve));
  }
  function loadPresets(){
    if(!presetLoad)presetLoad=Promise.all([...ids.map(async id=>{
      const path='styles/'+id+'.json',r=await fetch(globalThis.JamieEmbeddedAssets?.[path]||jamieAssetUrl(path));
      if(!r.ok)throw Error('Could not load interior style '+id);
      const p=await r.json();if(p.id!==id)throw Error('Wrong interior style in '+path);records.set(id,p);
    })]).catch(e=>{presetLoad=null;throw e;});
    return presetLoad;
  }
  const presets=()=>ids.map(id=>records.get(id)).filter(Boolean);
  const list=()=>presets().map(({id,label,swatches})=>({id,label,swatches}));
  function registerGroup(id,g){
    g.userData.styleVariant=true;g.userData.styleId=id;g.userData.keepSeparate=true;
    if(!variants.has(id))variants.set(id,[]);variants.get(id).push(g);g.visible=id===selected;return g;
  }
  function visible(id){for(const [v,gs] of variants)for(const g of gs)g.visible=v===id;}
  function use(id,dispatch=true){
    const p=records.get(id);visible(id);JamieMaterials.apply(p,prepared.get(id));
    context.furnishings.obstacles=collisionSets.get(id)||baseObstacles;selected=id;
    if(dispatch){window.dispatchEvent(new CustomEvent('jamie-interior-style',{detail:{id,preset:p}}));context.invalidated?.();}
  }
  const uploadedTextures=new WeakSet(),uploadedGeometry=new WeakSet();
  let probe;
  function uploadGeometry(geometry){
    const {T,renderer}=context;
    if(!probe){
      const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
      const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
      camera.position.z=2;
      const mesh=new T.Mesh(undefined,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide}));
      mesh.frustumCulled=false;scene.add(mesh);probe={target,scene,camera,mesh};
    }
    const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    const viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest();
    const {start,count}=geometry.drawRange,reset=renderer.info.autoReset,xr=renderer.xr.enabled;
    try{
      // Three uploads all attributes on first submission. Drawing one triangle
      // bounds raster work while retaining the actual shared GPU buffers.
      geometry.setDrawRange(0,3);probe.mesh.geometry=geometry;renderer.xr.enabled=false;
      renderer.info.autoReset=false;renderer.setRenderTarget(probe.target);renderer.render(probe.scene,probe.camera);
    }finally{
      geometry.setDrawRange(start,count);renderer.setRenderTarget(previous,face,mip);
      renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
      renderer.info.autoReset=reset;renderer.xr.enabled=xr;
    }
  }
  async function upload(id,textures,version){
    const {renderer}=context,queue=[];
    for(const tex of new Set(Object.values(textures).flat()))if(!uploadedTextures.has(tex))
      queue.push(()=>{if(!uploadedTextures.has(tex)){renderer.initTexture(tex);uploadedTextures.add(tex);}});
    const geometry=new Set();for(const root of variants.get(id)||[])root.traverse(m=>{if(m.isMesh)geometry.add(m.geometry);});
    for(const g of geometry)if(!uploadedGeometry.has(g))queue.push(()=>{if(!uploadedGeometry.has(g)){uploadGeometry(g);uploadedGeometry.add(g);}});
    for(let i=0;i<queue.length;){
      await permit(id);if(version!==epoch)return;
      const until=performance.now()+2;
      do{queue[i++]();}while(i<queue.length&&performance.now()<until);
      if(i<queue.length)await idle();
    }
  }
  async function prime(id){
    if(prepared.has(id)&&warmed.has(id))return;
    if(jobs.has(id))return jobs.get(id);
    const version=epoch;
    const job=(async()=>{
      const p=records.get(id),textures=await JamieMaterials.prepare(p);
      if(version!==epoch)return;
      // The visible interior pass uses the active material and light layout.
      // Other presets share those shader signatures; submit only their new
      // buffers and sampler sources, without traversing or compiling the site.
      if(id!==selected||warmed.size)await upload(id,textures,version);
      if(version!==epoch)return;
      prepared.set(id,textures);warmed.add(id);
    })();
    jobs.set(id,job);
    try{await job;}finally{if(jobs.get(id)===job)jobs.delete(id);}
  }
  async function select(id){
    if(!records.has(id)||!context)return false;
    const token=++request;requestedStyle=id;
    // Wake a queued background job when the visitor explicitly chooses it.
    for(const resume of entryWaiters)resume();entryWaiters=[];
    await prime(id);
    if(token!==request||!prepared.has(id))return false;
    use(id);requestedStyle='';return true;
  }
  function warmRemaining(){
    backgroundEnabled=true;
    if(!context||backgroundJob)return backgroundJob;
    backgroundJob=(async()=>{
      await activeReady;
      for(const id of ids){
        await idle();await permit(id);
        if(!prepared.has(id))try{await prime(id);}catch(e){console.error('Style preparation failed',id,e);}
      }
    })().finally(()=>{backgroundJob=null;});
    return backgroundJob;
  }
  async function refreshTextures(){
    ++epoch;prepared.clear();jobs.clear();
    try{await select(selected);if(backgroundEnabled)warmRemaining();}catch(e){console.error('Interior texture tier update failed',e);}
  }
  async function init(options){
    context=options;JamieMaterials.collect();baseObstacles=context.furnishings.obstacles;
    for(const p of presets()){
      collisionSets.set(p.id,baseObstacles.map(b=>{
        if(!b.upholstered)return b;
        const scale=p.furniture.seatRatio,hd=b.hd*scale,hw=b.hw;
        const rx=Math.abs(b.cos)*hw+Math.abs(b.sin)*hd,rz=Math.abs(b.sin)*hw+Math.abs(b.cos)*hd;
        return {...b,hd,minX:b.cx-rx,maxX:b.cx+rx,minZ:b.cz-rz,maxZ:b.cz+rz};
      }));
    }
    selected=records.has(options.initial)?options.initial:'standard';
    activeReady=select(selected);await activeReady;if(backgroundEnabled)warmRemaining();
  }
  return {loadPresets,presets,list,registerGroup,warmRemaining,setBusy,get activeReady(){return activeReady;},groups:id=>variants.get(id)||[],init,select,isReady:id=>prepared.has(id)&&warmed.has(id),get active(){return selected;},refreshTextures};
})();

/* Merge each static variant once in its parent's local coordinates. Door
   mouldings use the original moving pivot; all other pieces use the house. */
const JamieStyleParts=(()=>{
  let pending=new Map(),cache,decoded,geometry,packedViews,groups,validStyles;
  async function preload(){
    if(globalThis.JAMIE_BUILD_STYLE_PACK)return;
    const url='materials/interior/style-geometry.bin.gz';
    try{
      const response=await fetch(globalThis.JamieEmbeddedAssets?.[url]||url);
      if(!response.ok)throw Error('HTTP '+response.status);
      let bytes=new Uint8Array(await response.arrayBuffer());
      if(bytes[0]===31&&bytes[1]===139){
        const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        bytes=new Uint8Array(await new Response(stream).arrayBuffer());
      }
      const length=new DataView(bytes.buffer).getUint32(0,true);
      cache=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+length)));
      const start=4+((length+3)&~3);await MeshoptDecoder.ready;
      decoded=new Map();geometry=new Map();packedViews=bytes.subarray(start);groups=new Map();
      for(const row of cache.parts){
        const key=row[0]+'|'+row[1];
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(row);
      }
    }catch(error){cache=null;console.warn('Using procedural interior style geometry',error);}
  }
  function cached(p){
    if(!cache)return false;
    if(!validStyles)validStyles=new Map();
    if(!validStyles.has(p.id))validStyles.set(p.id,cache.signatures[p.id]===JSON.stringify([p.meshes,p.joinery,p.furniture,p.windowByRoom]));
    return validStyles.get(p.id);
  }
  const toBuild=()=>JamieInteriorStyles.presets().filter(p=>!cached(p));
  function unpack(T,id){
    if(geometry.has(id))return geometry.get(id);
    function array(i){
      if(decoded.has(i))return decoded.get(i);
      const [offset,length,kind,count,stride,mode]=cache.arrays[i],bytes=new Uint8Array(count*stride);
      MeshoptDecoder.decodeGltfBuffer(bytes,count,stride,packedViews.subarray(offset,offset+length),mode);
      let data;
      if(kind==='Int32Array'){
        const ints=new Int32Array(bytes.buffer);data=new Float32Array(ints.length);
        for(let j=0;j<ints.length;j++)data[j]=ints[j]*.0001;
      }else data=kind==='Uint32Array'?new Uint32Array(bytes.buffer):new Uint16Array(bytes.buffer);
      decoded.set(i,data);return data;
    }
    const [positions,normals,uv,indices,x,y,z,r]=cache.geometry[id],g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(array(positions),3));
    g.setAttribute('normal',new T.BufferAttribute(array(normals),3));
    g.setAttribute('uv',new T.BufferAttribute(array(uv),2));
    if(indices!==null)g.setIndex(new T.BufferAttribute(array(indices),1));
    g.boundingSphere=new T.Sphere(new T.Vector3(x,y,z),r+.0001);geometry.set(id,g);return g;
  }
  function attach(T,rows,group,materialFor){
    for(const [, ,index,role,side,level,cast,name] of rows){
      const m=materialFor(role);m.side=side;
      const mesh=new T.Mesh(unpack(T,index),m);mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=cast;mesh.userData.level=level;mesh.userData.metricUVReady=true;group.add(mesh);
    }
  }
  function installFittings(T,p,root,materials){
    if(!cached(p))return false;
    attach(T,groups.get(p.id+'|fittings'),root,k=>materials[k]);return true;
  }
  function installDetails(T,house,architecture){
    if(!cache)return;
    const targets=[['house',house],...architecture.doors.map(d=>[d.id,d.group])];
    for(const p of JamieInteriorStyles.presets())if(cached(p))for(const [target,parent] of targets){
      const rows=groups.get(p.id+'|'+target);if(!rows)continue;
      const group=JamieInteriorStyles.registerGroup(p.id,new T.Group());group.name='Interior details • '+p.id;
      parent.add(group);attach(T,rows,group,key=>JamieMaterials.get(T,key));
    }
    // BufferAttributes retain their decoded arrays. Release compressed source
    // and build-time lookup tables once all five prefabricated sets are bound.
    packedViews=null;decoded.clear();
  }
  function absorb(T,parent,p,source){
    source.updateWorldMatrix(true,true);parent.updateWorldMatrix(true,false);
    const inverse=parent.matrixWorld.clone().invert();
    if(!pending.has(parent))pending.set(parent,new Map());
    const all=pending.get(parent);if(!all.has(p.id))all.set(p.id,new Map());const bins=all.get(p.id);
    source.traverse(m=>{
      if(!m.isMesh)return;
      const original=m.geometry,level=m.matrixWorld.elements[13]>3.21?1:0;
      const slots=Array.isArray(m.material)?original.groups.map(g=>[m.material[g.materialIndex],g]):[[m.material,null]];
      for(const [material,part] of slots){
        if(!material?.isMaterial)throw Error('Missing material for '+source.name+' / '+m.name+' in '+p.id);
        const key=material.uuid+'|'+level;
        if(!bins.has(key))bins.set(key,{parts:[],material,cast:m.castShadow!==false,level});
        const g=original.clone();
        if(part){
          const indices=original.index?.array;
          g.setIndex(indices?Array.from(indices.subarray(part.start,part.start+part.count)):Array.from({length:part.count},(_,i)=>part.start+i));
          g.clearGroups();
        }
        const proxy=new T.Mesh(g,material);proxy.matrixAutoUpdate=false;proxy.matrix.copy(m.matrixWorld);
        proxy.userData.metricUVReady=m.userData.metricUVReady;
        JamieMaterials.mapUV(T,proxy);
        if(proxy.geometry!==g)g.dispose();
        bins.get(key).parts.push(proxy.geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld)));
      }
    });
    source.removeFromParent();
  }
  function finish(T){
    for(const [parent,all] of pending)for(const [id,bins] of all){
      const root=JamieInteriorStyles.registerGroup(id,new T.Group());root.name='Interior details • '+id;parent.add(root);
      for(const {parts,material,cast,level} of bins.values()){
        let nv=0,ni=0;for(const g of parts){nv+=g.attributes.position.count;ni+=g.index?.count||g.attributes.position.count;}
        const pts=new Float32Array(3*nv),normals=new Float32Array(3*nv),uv=new Float32Array(2*nv);
        const index=nv>65535?new Uint32Array(ni):new Uint16Array(ni);let v=0,i=0;
        for(const g of parts){
          const n=g.attributes.position.count;pts.set(g.attributes.position.array,3*v);normals.set(g.attributes.normal.array,3*v);
          if(g.attributes.uv)uv.set(g.attributes.uv.array,2*v);
          if(g.index)for(const j of g.index.array)index[i++]=j+v;else for(let j=0;j<n;j++)index[i++]=j+v;
          v+=n;g.dispose();
        }
        const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pts,3));g.setAttribute('normal',new T.BufferAttribute(normals,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(index,1));g.computeBoundingSphere();
        const obj=new T.Mesh(g,material);obj.name=id+' '+material.name;obj.castShadow=cast;obj.receiveShadow=true;obj.userData.level=level;obj.userData.metricUVReady=true;root.add(obj);
      }
    }
    pending=new Map();
  }
  return {absorb,finish,preload,toBuild,installDetails,installFittings};
})();

function addJamieWindowStyles(T,house,room,pose,width,roles) {
  function box(g,mat,x,y,z,w,h,d){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);g.add(m);return m;
  }
  function rod(g,mat,x,y,z,r,len){
    const m=new T.Mesh(new T.CylinderGeometry(r,r,len,14),mat);m.rotation.z=Math.PI/2;m.position.set(x,y,z);g.add(m);
  }
  function drape(g,material,cx,width,drop,phase){
    const cols=32,rows=9,pos=[],uv=[],idx=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,fold=Math.sin(u*Math.PI*10+phase+.3*Math.sin(v*2.7));
      pos.push(cx+(u-.5)*width*(.79+.21*v),-.04-v*drop+.013*Math.cos(u*32)*v,.049+.027*fold+.012*v);
      uv.push(u*width*2,v*drop);
      if(i<cols&&j<rows){const k=j*(cols+1)+i;idx.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    const m=new T.Mesh(geo,material);m.userData.metricUVReady=true;g.add(m);
  }
  for(const p of JamieStyleParts.toBuild()){
    const root=new T.Group();root.applyMatrix4(pose);house.add(root);
    const requested=p.meshes.window,kind=p.windowByRoom?.[room.type]||requested;
    const cloth=JamieMaterials.get(T,'curtainTextile'),metal=JamieMaterials.get(T,'cabinetHandle');
    cloth.side=T.DoubleSide;
    if(kind==='roman'||kind==='roman-band'){
      const models={...roles,shade:cloth};
      for(const prim of JamiePropLibrary.get(T,JamieStyle.props.catalogue.romanBlind,models)){
        const m=new T.Mesh(prim.geometry,prim.material);m.scale.set(width,1,1);root.add(m);
      }
      if(kind==='roman-band')for(const s of [-1,1])box(root,metal,s*width*.36,-.030,.046,.017,.106,.007);
    }else if(kind==='roller'){
      rod(root,cloth,0,.020,.023,.039,width);
      box(root,cloth,0,-.041,.039,width,.089,.009);rod(root,metal,0,-.086,.041,.007,width-.011);
    }else{
      const pocket=Math.min(.26,Math.max(.115,width*p.joinery.curtainWidth));
      rod(root,metal,0,.060,.055,.013,width+2*pocket);
      for(const s of [-1,1]){
        const cx=s*(width/2+.011);
        drape(root,cloth,cx,pocket,p.joinery.curtainDrop,s*.34);
        const finial=new T.Mesh(new T.SphereGeometry(kind==='heavy-curtain'?.026:.020,12,8),metal);
        finial.position.set(s*(width/2+pocket),.060,.055);root.add(finial);
        for(let i=0;i<5;i++){const m=new T.Mesh(new T.TorusGeometry(.020,.0035,6,12),metal);m.rotation.y=Math.PI/2;m.position.set(cx+(i-2)*pocket/6,.047,.055);root.add(m);}
      }
    }
    JamieStyleParts.absorb(T,house,p,root);
  }
}

