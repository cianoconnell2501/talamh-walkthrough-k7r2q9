/* Compile the original facade into render batches while indoors. The source
   meshes remain available for exterior editing and are restored on exit.
   Every animated leaf has its own local batch so its hinge/track still moves. */
function createJamieShellBatches(T,house,sources){
  const merge=createInteriorThreeUtils(T).mergeGeometries;
  let previousIds='',originals=[],batches=[];
  function layoutKey(mesh){
    const g=mesh.geometry;
    const attributes=Object.keys(g.attributes).sort().map(k=>{
      const a=g.attributes[k];return k+':'+a.itemSize+':'+a.normalized+':'+a.array.constructor.name;
    });
    return [mesh.material.id,Number(mesh.castShadow),Number(mesh.receiveShadow),Number(!!g.index),mesh.renderOrder,...attributes].join('/');
  }
  function animatedParent(mesh){
    let pivot=house;
    for(let n=mesh.parent;n&&n!==house;n=n.parent){
      if(n.userData.interiorFacing||n.name==='First-floor ceiling slab')return null;
      if(n.userData.walkDoor&&pivot===house)pivot=n;
    }
    return pivot;
  }
  function build(){
    for(const o of batches){o.removeFromParent();o.geometry.dispose();}
    originals=[];batches=[];
    const scopes=new Map();house.updateWorldMatrix(true,true);
    for(const node of sources){
      if(!node.parent||node.isInstancedMesh||Array.isArray(node.material)||node.userData.interiorFacing||node.name==='First-floor ceiling slab'||!node.geometry?.attributes.position)continue;
      const scope=animatedParent(node);if(!scope)continue;
      if(!scopes.has(scope))scopes.set(scope,new Map());
      const key=layoutKey(node),bins=scopes.get(scope);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push(node);
    }
    for(const [scope,bins] of scopes){
      const inverse=scope.matrixWorld.clone().invert();
      for(const parts of bins.values()){
        if(parts.length<2)continue;
        const first=parts[0],geometries=[];
        for(const node of parts){
          const g=node.geometry.clone();
          g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,node.matrixWorld));
          geometries.push(g);originals.push([node,node.visible]);
        }
        const geom=merge(geometries,false);
        for(const g of geometries)g.dispose();
        const batch=new T.Mesh(geom,first.material);
        batch.name='Indoor facade batch';batch.userData.indoorFacade=true;
        batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
        batch.renderOrder=first.renderOrder;batch.visible=false;scope.add(batch);batches.push(batch);
      }
    }
  }
  return {
    setInterior(value){
      if(value){
        const ids=sources.map(o=>o.material?.id).join(',');
        if(ids!==previousIds){build();previousIds=ids;}
      }
      for(const [node,visible] of originals)node.visible=value?false:visible;
      for(const node of batches)node.visible=value;
    }
  };
}
/* GTAO needs one opaque normal/depth pass. Grouping by surface finish in that
   pass repeats identical GPU work, so use spatial batches and the actual moving
   pivots. Colour, AO UVs, tangents and texture bindings are unnecessary here. */
function createJamieNormalScene(T,house,material){
  const scene=new T.Scene(),utils=createInteriorThreeUtils(T),moving=[],owned=[];
  const extent=new T.Box3(new T.Vector3(-.2,-.25,-15.65),new T.Vector3(12.05,6.20,1.81));
  let dirty=true;
  function clear(){
    scene.clear();for(const geom of owned)geom.dispose();owned.length=0;moving.length=0;
  }
  function* build(){
    clear();house.updateWorldMatrix(true,true);
    const inputs=[],bins=new Map(),locals=new Map(),center=new T.Vector3(),worldBounds=new T.Box3();
    // Include all prebuilt style groups in this one static normal pass.
    // Individual groups can be hidden even though their child meshes are ready.
    function visit(node,variant,baseVisible){
      if(node.userData.styleVariant)variant=node;
      else baseVisible=baseVisible&&node.visible;
      if(!baseVisible)return;
      if(node.isMesh)inputs.push([node,variant]);
      for(const child of node.children)visit(child,variant,baseVisible);
    }
    function addNormal(node,variant){
      if(!node.isMesh||!node.material||node.material.transparent||node.material.visible===false)return;
      const source=node.geometry;if(!source?.attributes.position)return;
      if(node.isInstancedMesh){
        if(!node.boundingBox)node.computeBoundingBox();worldBounds.copy(node.boundingBox);
      }else{
        if(!source.boundingBox)source.computeBoundingBox();worldBounds.copy(source.boundingBox);
      }
      worldBounds.applyMatrix4(node.matrixWorld);if(!worldBounds.intersectsBox(extent))return;
      if(node.isInstancedMesh){
        const mesh=new T.InstancedMesh(source,material,node.count);
        mesh.instanceMatrix=node.instanceMatrix;mesh.matrixAutoUpdate=false;mesh.matrix.copy(node.matrixWorld);
        mesh.boundingSphere=node.boundingSphere;mesh.userData.variant=variant;scene.add(mesh);return;
      }
      let scope=house;
      for(let p=node.parent;p&&p!==house;p=p.parent){
        if(p.userData.walkDoor||p.userData.banister){scope=p;break;}
      }
      if(!locals.has(scope))locals.set(scope,scope.matrixWorld.clone().invert());
      const g=new T.BufferGeometry();g.setAttribute('position',source.attributes.position.clone());
      if(source.attributes.normal)g.setAttribute('normal',source.attributes.normal.clone());
      if(source.index)g.setIndex(source.index);
      else{
        const len=g.attributes.position.count,idx=len>65535?new Uint32Array(len):new Uint16Array(len);
        for(let i=0;i<len;i++)idx[i]=i;
        g.setIndex(new T.BufferAttribute(idx,1));
      }
      if(!g.attributes.normal)g.computeVertexNormals();
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(locals.get(scope),node.matrixWorld));
      worldBounds.getCenter(center);
      const id=scope===house?'static/'+[Math.floor(center.x/8),Math.floor(center.z/8),Number(center.y>3.22)].join('/'):scope.uuid;
      const key=id+"/"+(variant?.id||0);
      if(!bins.has(key))bins.set(key,{scope,variant,geoms:[]});bins.get(key).geoms.push(g);
    }
    visit(house,null,true);yield;
    for(const [node,variant] of inputs){addNormal(node,variant);yield;}
    for(const {scope,variant,geoms} of bins.values()){
      const geom=utils.mergeGeometries(geoms,false);
      for(const g of geoms)g.dispose();owned.push(geom);
      const mesh=new T.Mesh(geom,material);mesh.matrixAutoUpdate=false;mesh.matrix.copy(scope.matrixWorld);
      mesh.userData.variant=variant;scene.add(mesh);if(scope!==house)moving.push({scope,mesh});yield;
    }
    dirty=false;
  }
  const worldBox=new T.Box3();
  return {scene,prepare(){if(!dirty)return null;const work=build();work.next();return work;},update(camera){
    if(dirty){for(const _ of build()){} }
    for(const {scope,mesh} of moving){scope.updateWorldMatrix(true,false);mesh.matrix.copy(scope.matrixWorld);mesh.matrixWorldNeedsUpdate=true;}
    const obscured=house.userData.interiorOcclusionTest();
    for(const mesh of scene.children){
      if(mesh.userData.variant&&!mesh.userData.variant.visible){mesh.visible=false;continue;}
      const shape=mesh.isInstancedMesh?mesh:mesh.geometry;if(!shape.boundingBox)shape.computeBoundingBox();
      worldBox.copy(shape.boundingBox).applyMatrix4(mesh.matrix);
      mesh.visible=!obscured(worldBox,camera.position);
    }
  },markDirty(){dirty=true;},dispose:clear};
}
