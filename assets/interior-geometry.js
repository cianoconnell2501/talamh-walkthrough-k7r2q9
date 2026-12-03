/* Talamh: plump two-panel cushion with seam piping and a soft top-centre dip.
   Replaces the boxy instanced cushion shape. Keeps the original size, attribute
   set (position, normal, uv, uv1) and UV ranges, so material, lightmap binding,
   instancing and draw calls are unchanged. */
function jamieCushionGeometry(T,src){
  src.computeBoundingBox();const bb=src.boundingBox;
  const W=bb.max.x-bb.min.x,H=bb.max.y-bb.min.y,D=bb.max.z-bb.min.z;
  const cx=(bb.max.x+bb.min.x)/2,cy=(bb.max.y+bb.min.y)/2,cz=(bb.max.z+bb.min.z)/2;
  const range=name=>{const a=src.attributes[name];if(!a)return null;let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(let i=0;i<a.count;i++){const u=a.getX(i),v=a.getY(i);u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
    return [u0,u1,v0,v1];};
  const r0=range('uv')||[0,1,0,1],r1=range('uv1')||r0;
  const N=30,pos=[],nor=[],uv=[],uv1=[],idx=[];
  const ss=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
  function surf(u,v,s){
    const ex=1-.075*(1-v*v),ey=1-.075*(1-u*u);           // edges pull in between corners
    let x=u*W/2*ex,y=v*H/2*ey;
    const px=Math.max(0,1-Math.pow(Math.abs(u),2.35)),py=Math.max(0,1-Math.pow(Math.abs(v),2.35));
    let z=(D/2)*Math.pow(px*py,.42);                      // domed fill, tapering to the seam
    const dip=Math.exp(-Math.pow(u/.24,2))*ss(.12,1,v);   // soft top-centre dip
    z*=1-.34*dip;y-=H*.05*Math.exp(-Math.pow(u/.26,2))*ss(.55,1,v);
    const cw=Math.pow(Math.abs(u*v),3);                   // small fabric folds into the corners
    z+=D*.035*cw*Math.sin(7*Math.atan2(v,u)+s*1.3)*(px*py>0?1:0);
    z+=D*.012*Math.sin(5.1*u+2.3*v+s)*Math.sin(3.7*v-1.1*u);// faint wrinkle
    return [cx+x,cy+y,cz+s*z];
  }
  for(const s of [1,-1]){
    const base=pos.length/3;
    for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
      const u=-1+2*i/N,v=-1+2*j/N,p=surf(u,v,s);pos.push(...p);nor.push(0,0,s);
      const a=(u+1)/2,b=(v+1)/2;
      uv.push(r0[0]+a*(r0[1]-r0[0]),r0[2]+b*(r0[3]-r0[2]));uv1.push(r1[0]+a*(r1[1]-r1[0]),r1[2]+b*(r1[3]-r1[2]));
    }
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const a=base+j*(N+1)+i,b=a+1,c=a+N+1,d=c+1;
      if(s>0)idx.push(a,b,d,a,d,c);else idx.push(a,d,b,a,c,d);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(src.attributes.uv1)g.setAttribute('uv1',new T.Float32BufferAttribute(uv1,2));
  g.setIndex(idx);g.computeVertexNormals();
  // Piping: a thin cord along the seam.
  const ring=[];for(let i=0;i<N;i++)ring.push([-1+2*i/N,-1]);for(let j=0;j<N;j++)ring.push([1,-1+2*j/N]);
  for(let i=N;i>0;i--)ring.push([-1+2*i/N,1]);for(let j=N;j>0;j--)ring.push([-1,-1+2*j/N]);
  const pts=ring.map(([u,v])=>surf(u,v,1)),R=Math.min(W,H)*.012,S=6,P=pts.length;
  const pp=[],pn=[],pu=[],pu1=[],pi=[];
  for(let k=0;k<P;k++){
    const a=pts[(k-1+P)%P],b=pts[(k+1)%P],c=pts[k];
    let tx=b[0]-a[0],ty=b[1]-a[1];const tl=Math.hypot(tx,ty)||1;tx/=tl;ty/=tl;
    const nx=ty,ny=-tx;                                    // outward in the seam plane
    for(let q=0;q<S;q++){
      const ang=q/S*Math.PI*2,ca=Math.cos(ang),sa=Math.sin(ang);
      const ox=nx*ca,oy=ny*ca,oz=sa;
      pp.push(c[0]+ox*R,c[1]+oy*R,c[2]+oz*R);pn.push(ox,oy,oz);
      const t=k/P;pu.push(r0[0]+t*(r0[1]-r0[0]),r0[2]);pu1.push(r1[0]+t*(r1[1]-r1[0]),r1[2]);
    }
  }
  for(let k=0;k<P;k++)for(let q=0;q<S;q++){
    const a=k*S+q,b=k*S+(q+1)%S,c=((k+1)%P)*S+q,d=((k+1)%P)*S+(q+1)%S;pi.push(a,c,b,b,c,d);
  }
  const off=pos.length/3,all=g.index.array.length;
  const P3=new Float32Array(pos.length+pp.length);P3.set(g.attributes.position.array);P3.set(pp,pos.length);
  const N3=new Float32Array(pos.length+pn.length);N3.set(g.attributes.normal.array);N3.set(pn,pos.length);
  const U2=new Float32Array(uv.length+pu.length);U2.set(uv);U2.set(pu,uv.length);
  const out=new T.BufferGeometry();
  out.setAttribute('position',new T.BufferAttribute(P3,3));out.setAttribute('normal',new T.BufferAttribute(N3,3));
  out.setAttribute('uv',new T.BufferAttribute(U2,2));
  if(src.attributes.uv1){const V2=new Float32Array(uv1.length+pu1.length);V2.set(uv1);V2.set(pu1,uv1.length);out.setAttribute('uv1',new T.BufferAttribute(V2,2));}
  const I=new Uint32Array(all+pi.length);I.set(g.index.array);for(let k=0;k<pi.length;k++)I[all+k]=pi[k]+off;
  out.setIndex(new T.BufferAttribute(I,1));
  for(const k of Object.keys(src.attributes))if(!out.attributes[k]){const a=src.attributes[k];out.setAttribute(k,new T.BufferAttribute(new a.array.constructor(out.attributes.position.count*a.itemSize),a.itemSize,a.normalized));}
  out.computeBoundingBox();out.computeBoundingSphere();g.dispose();
  return out;
}

/* Floor/material batching for the indoor view. Outside uses the original
   meshes, finish registrations and scene hierarchy. Coordinates remain metres. */
const JamieGeometry=(()=>{
  let utils;
  const utilities=T=>utils||(utils=createInteriorThreeUtils(T));
  function rounded(T,w,h,d,r,segments=1){
    return new (utilities(T).RoundedBoxGeometry)(w,h,d,segments,Math.min(r,.46*Math.min(w,h,d)));
  }
  function sources(house,architecture,furniture,extra=[]){
    const roots=[architecture.group,furniture.group,furniture.dressingGroup,...(Array.isArray(extra)?extra:[extra])].map(r=>r?.group||r).filter(Boolean);
    const items=[],visited=new Set();
    function visit(node,scope,floorBatch){
      if(!node||visited.has(node)||node.userData.keepSeparate||node.userData.styleVariant||node.isInstancedMesh||node.isSkinnedMesh)return;
      visited.add(node);
      if(!node.isMesh&&(node.userData.walkDoor||node.userData.banister)){scope=node;floorBatch=false;}
      if(node.isMesh&&node.visible&&node.geometry.attributes.position && !node.morphTargetInfluences){
        items.push({node,scope,floorBatch});
      }
      for(const c of node.children)visit(c,scope,floorBatch);
    }
    for(const root of roots)visit(root,house,true);
    house.traverse(o=>{if(o.userData.interiorFacing||o.name==='First-floor ceiling slab')visit(o,house,true);});
    return items;
  }
  function geometryIn(T,node,local,part){
    const g=node.geometry,idx=g.index?.array,attrs=g.attributes,range=part||{start:0,count:idx?.length||attrs.position.count};
    const out=new T.BufferGeometry();
    for(const name of ['position','normal','uv','color']){
      const a=attrs[name];if(!a)continue;
      const size=a.itemSize,arr=new Float32Array(range.count*size);
      for(let j=0;j<range.count;j++){
        const i=idx?idx[range.start+j]:range.start+j;
        for(let k=0;k<size;k++)arr[j*size+k]=a.getComponent(i,k);
      }
      out.setAttribute(name,new T.BufferAttribute(arr,size));
    }
    if(!out.attributes.normal)out.computeVertexNormals();
    if(!out.attributes.uv)out.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*range.count),2));
    return out.applyMatrix4(new T.Matrix4().multiplyMatrices(local,node.matrixWorld));
  }
  function pieces(node){
    if(!Array.isArray(node.material))return [[null,node.material]];
    return node.geometry.groups.map(g=>[g,node.material[g.materialIndex]]);
  }
  // The key depends on house-space corners, so material/style changes never
  // shift another room's UVs. Rebuild the atlas after moving its architecture.
  function triKey(p,i){
    let h=2166136261;
    for(let k=0;k<9;k++)h=Math.imul(h^Math.round(p[i+k]*1000),16777619);
    return h>>>0;
  }
  function candidate(p,i){
    const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2];
    const bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
    return x*x+y*y+z*z>.0016; // charts cover planar facets above .02 m²
  }
  function bakeInput(T,house,architecture,furniture,extra=[]){
    house.updateWorldMatrix(true,true);
    const local=house.matrixWorld.clone().invert(),floors=[[],[]],seen=new Set(),shadow=[];
    for(const {node,floorBatch} of sources(house,architecture,furniture,extra)){
      if(!floorBatch)continue;
      for(const [part,mat] of pieces(node)){
        if(mat.transparent&&!mat.alphaTest)continue;
        const geo=geometryIn(T,node,local,part),p=geo.attributes.position.array,n=geo.attributes.normal.array;
        geo.computeBoundingBox();const level=geo.boundingBox.getCenter(new T.Vector3()).y>=3.211?1:0;
        for(let i=0;i<p.length;i+=9){
          if(!candidate(p,i))continue;
          const key=triKey(p,i);if(seen.has(key))continue;seen.add(key);
          floors[level].push({key,p:Array.from(p.subarray(i,i+9)),n:Array.from(n.subarray(i,i+9))});
        }
      }
    }
    // Room-facing masonry, including the actual cut-outs for glazing, is in
    // the atlas. Roof shells and small props also cast into the static bake.
    const all=[architecture.group,furniture.group,...extra].map(r=>r?.group||r).filter(Boolean);
    const taken=new Set();
    function cast(o){
      if(!o.isMesh||o.isInstancedMesh||taken.has(o)||o.userData.banister||!o.visible)return;
      taken.add(o);
      for(const [part,m] of pieces(o)){
        if(!m||m.transparent)continue;
        const g=geometryIn(T,o,local,part),p=g.attributes.position.array;
        for(let i=0;i<p.length;i+=9)if(candidate(p,i))for(let j=0;j<9;j++)shadow.push(p[i+j]);
      }
    }
    for(const r of all)r.traverseVisible(cast);
    house.traverseVisible(o=>{if(o.userData.walkDoor||o.userData.interiorFacing||o.name==='First-floor ceiling slab'||o.parent?.userData.elevation)cast(o);});
    const architecturalShadowLength=shadow.length;
    for(const root of JamieInteriorStyles.groups('standard'))root.traverseVisible(cast);
    return {floors,shadow,architecturalShadowLength};
  }
  const sourcesUV='materials/bake/interior-uv.bin';
  const maps=['ground','upper','ground-night','upper-night'].map(name=>'materials/bake/'+name+'.webp');
  // The mesh with the neutral bake owns UV islands. Other mesh variants,
  // small mouldings and animated leaves use the directional field stored in
  // the lower 92 rows of the very same two images, without another sampler.
  function fieldLighting(T,m,level,full){
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+'-jamie-irradiance';
    m.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer);
      shader.uniforms.jamieFloorBase={value:level*3.225+.1};
      shader.uniforms.jamieFieldOnly={value:full};
      shader.vertexShader='varying vec3 vFieldPosition; varying vec3 vFieldNormal;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 fieldVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          fieldVertex=instanceMatrix*fieldVertex;
        #endif
        vFieldPosition=(modelMatrix*fieldVertex).xyz;
        vFieldNormal=inverseTransformDirection(transformedNormal,viewMatrix);`);
      const sample=`uniform float jamieFloorBase; uniform bool jamieFieldOnly; varying vec3 vFieldPosition; varying vec3 vFieldNormal;
        vec3 fieldAt(sampler2D atlas,vec2 cell,float plane,float axis){
          float i=plane*6.+axis;
          vec2 offset=vec2(mod(i,30.)*34.,floor(i/30.)*46.);
          return texture2D(atlas,(offset+cell+1.5)/1024.).rgb;
        }
        vec3 interpolateField(sampler2D atlas,vec2 cell,float height,float axis){
          float layer=floor(height);
          return mix(fieldAt(atlas,cell,layer,axis),fieldAt(atlas,cell,min(6.,layer+1.),axis),fract(height));
        }
        vec3 jamieIrradiance(sampler2D atlas){
          vec3 n=normalize(vFieldNormal);
          vec2 cell=clamp(vec2(vFieldPosition.x+.40,1.84-vFieldPosition.z)/.42,vec2(0.),vec2(31.,43.));
          float height=clamp((vFieldPosition.y-jamieFloorBase)/.45,0.,6.);
          vec3 w=n*n;
          return w.x*interpolateField(atlas,cell,height,n.x<0.?1.:0.)+
            w.y*interpolateField(atlas,cell,height,n.y<0.?3.:2.)+
            w.z*interpolateField(atlas,cell,height,n.z<0.?5.:4.);
        }\n`;
      const read='texture2D( lightMap, vLightMapUv )',field='vec4(jamieIrradiance(lightMap),1.)';
      shader.fragmentShader=sample+shader.fragmentShader.replace('#include <lights_fragment_maps>',T.ShaderChunk.lights_fragment_maps.replace(read,'(jamieFieldOnly||vLightMapUv.x<.001?'+field+':'+read+')'));
    };
  }
  async function loadBake(T){
    const texLoader=new T.TextureLoader(),url=k=>globalThis.JamieEmbeddedAssets?.[k]||jamieAssetUrl(k);
    const [response,roomReport,ground,upper,nightGround,nightUpper]=await Promise.all([fetch(url(sourcesUV)),fetch(url('materials/bake/night-rooms.json')).then(r=>r.json()),...maps.map(path=>texLoader.loadAsync(url(path)))]);
    if(!response.ok)throw Error('Missing interior UV1 table');
    const data=new DataView(await response.arrayBuffer()),lookup=new Map();
    if(data.getUint32(0,true)!==0x32424d4a)throw Error('Incorrect interior bake format');
    for(let i=8;i<data.byteLength;i+=20){
      const uv=[];for(let j=0;j<6;j++)uv.push(data.getUint16(i+6+2*j,true)/65535);
      lookup.set(data.getUint32(i,true),{floor:data.getUint8(i+4),uv});
    }
    for(const tex of [ground,upper,nightGround,nightUpper]){tex.channel=1;tex.colorSpace=T.NoColorSpace;tex.anisotropy=4;}
    return {lookup,textures:[ground,upper],night:[nightGround,nightUpper],roomReport,mode:'lightMap'};
  }
  function prepare(T,house,architecture,furniture,extra=[],viewCamera=null,renderer=null,compiled=null){
    const records=sources(house,architecture,furniture,extra),originals=[],batched=[];
    let active=false,built=false;
    const stats={sources:records.length,batches:0,bakedTriangles:0,bakedBatches:0,occluded:0};
    const candidates=[],blockers=[],scene=house.parent;
    const tagged=[],nightAPI={rooms:[],doorSides:{},active:false,daylight:1,setDaylight(gain){
      if(this.daylight===gain)return;
      this.daylight=gain;
      if(!this.active)for(const {m} of tagged)m.lightMapIntensity=(m.userData.dayMapIntensity??JamieStyle.bake.lightMapIntensity)*gain;
    },setNight(on){
      this.active=!!on;
      for(const {m,day,night} of tagged){
        m.lightMap=on?night:day;
        m.lightMapIntensity=(m.userData.dayMapIntensity??JamieStyle.bake.lightMapIntensity)*(on?nightAPI.gain:this.daylight);
      }
      for(const m of furniture.emissiveMaterials||[])m.emissiveIntensity=on?(m.userData.nightEmission||0):0;
    }};
    scene.userData.interiorNightBake=nightAPI;
    const addBlock=(axis,mid,lo,hi,bottom,top)=>blockers.push({axis,mid,lo,hi,bottom,top});
    house.updateWorldMatrix(true,true);
    architecture.group.traverse(o=>{
      if(!['Internal plaster wall','Sitting room front return','Study front return','Chimney breast west pier','Chimney breast east pier','First-floor boxed chimney chase'].includes(o.name))return;
      const b=new T.Box3().setFromObject(o),s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());
      const axis=s.x<s.z?0:2;
      addBlock(axis,axis===0?c.x:c.z,axis===0?b.min.z:b.min.x,axis===0?b.max.z:b.max.x,b.min.y,b.max.y);
    });
    // Opaque portions of the first-floor slab overlap at their junctions.
    // The full stair opening remains a real visibility portal.
    for(const [x,X,d,D] of [[.22,4.955,.21,9.90],[7.452,11.58,.21,9.90],[.22,11.58,3.215,9.90]])
      addBlock(1,3.21,x,X,-D,-d);
    // A shut leaf and its adjacent partition form one opaque span at eye level.
    const doorsAsWalls=architecture.doors.map(door=>{
      const [x,z]=door.a,[X,Z]=door.b,alongZ=Math.abs(z-Z)>Math.abs(x-X);
      const axis=alongZ?0:2,mid=alongZ?x:z,bottom=3.225*door.level+.036,top=bottom+1.98;
      let lo=Math.min(alongZ?z:x,alongZ?Z:X),hi=Math.max(alongZ?z:x,alongZ?Z:X);
      const neighbors=blockers.filter(w=>w.axis===axis&&Math.abs(w.mid-mid)<.015&&w.bottom<=bottom&&w.top>=top);
      for(const w of neighbors){if(Math.abs(w.hi-lo)<.055)lo=w.lo;if(Math.abs(w.lo-hi)<.055)hi=w.hi;}
      return {axis,mid,lo,hi,bottom,top,door};
    });
    const components=['x','y','z'];
    function behind(block,b,eye){
      const a=components[block.axis],u=block.axis===0?'z':'x',v=block.axis===1?'z':'y';
      const sign=block.mid-eye[a];if(Math.abs(sign)<.035)return false;
      if(sign>0?b.min[a]<block.mid+.022:b.max[a]>block.mid-.022)return false;
      const ta=sign/(b.min[a]-eye[a]),tb=sign/(b.max[a]-eye[a]);
      function fits(k,l,r){
        const low=b.min[k]-eye[k],high=b.max[k]-eye[k];
        return eye[k]+Math.min(low*ta,low*tb)>l+.009&&eye[k]+Math.max(high*ta,high*tb)<r-.009;
      }
      return fits(u,block.lo,block.hi)&&fits(v,block.bottom,block.top);
    }
    function obscuredByWall(box,eye){
      for(const w of blockers)if(behind(w,box,eye))return true;
      for(const w of doorsAsWalls)if(!w.door.open&&w.door.progress===0&&behind(w,box,eye))return true;
      return false;
    }
    house.userData.interiorOcclusionTest=()=>{
      return obscuredByWall;
    };
    if(viewCamera){
      const before=scene.onBeforeRender,after=scene.onAfterRender;let hidden=[];const hiddenParts=[],worldPart=new T.Box3();
      scene.onBeforeRender=function(renderer,s,c,...args){
        before?.call(this,renderer,s,c,...args);
        // Never cull shadow refreshes or cube captures from the player's
        // viewpoint; their lighting must include furniture behind the viewer.
        if(!active||!built||c!==viewCamera||renderer.shadowMap.needsUpdate||renderer.shadowMap.autoUpdate)return;
        hidden.length=0;const eye=c.position;
        const obscured=house.userData.interiorOcclusionTest();
        for(const [obj,localBounds,box] of candidates){
          if(!obj.visible)continue;
          box.copy(localBounds).applyMatrix4(obj.matrixWorld);
          if(obscured(box,eye)){obj.visible=false;hidden.push(obj);}
          else if(obj.userData.partBounds){
            for(const part of obj.userData.partBounds){
              worldPart.copy(part.box).applyMatrix4(obj.matrixWorld);
              if(obscured(worldPart,eye)){obj.setVisibleAt(part.id,false);hiddenParts.push(obj,part.id);}
            }
          }
        }
        stats.occluded=hidden.length;
      };
      scene.onAfterRender=function(...args){
        for(let i=0;i<hiddenParts.length;i+=2)hiddenParts[i].setVisibleAt(hiddenParts[i+1],true);hiddenParts.length=0;
        for(const m of hidden)m.visible=true;
        hidden.length=0;after?.apply(this,args);
      };
    }
    function visibility(){
      if(!built)return;
      for(const [node,visible] of originals)node.visible=active?false:visible;
      for(const node of batched)node.visible=active;
      if(active){
        // The façade batch is rebuilt when exterior finishes change.
        candidates.length=0;
        house.traverseVisible(o=>{
          if(!o.isMesh)return;
          if(o.isInstancedMesh||o.isBatchedMesh){if(!o.boundingBox)o.computeBoundingBox();}
          else if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
          candidates.push([o,(o.isInstancedMesh||o.isBatchedMesh)?o.boundingBox:o.geometry.boundingBox,new T.Box3()]);
        });
      }
    }
    async function build(bake){
      const clones=new Map(),plainFinishes=new Map();
      const names=compiled.recordNames;
      if(names.length!==records.length||records.some((r,i)=>r.node.name!==names[i]))throw Error('Prepared geometry and current model hierarchy disagree');
      for(const i of compiled.originals){const node=records[i].node;originals.push([node,node.visible]);}
      function plain(material){
        const signature=[material.side,material.envMapIntensity,material.flatShading].join('/');
        if(plainFinishes.has(signature))return plainFinishes.get(signature);
        const shared=material.clone();shared.name='Dressing plain finishes';shared.vertexColors=true;
              shared.color.setRGB(1,1,1);shared.roughness=1;shared.metalness=1;
              shared.onBeforeCompile=s=>{
                s.vertexShader='attribute vec2 finishRM; varying vec2 vFinishRM;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vFinishRM=finishRM;');
                s.fragmentShader='varying vec2 vFinishRM;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor*=vFinishRM.x;').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor*=vFinishRM.y;');
              };
        plainFinishes.set(signature,shared);return shared;
      }
      function mappedMaterial(material,level,fieldOnly){
        const key=material.id+'/'+level+'/'+fieldOnly;
        if(!clones.has(key)){
          const cloned=material.clone();cloned.onBeforeCompile=material.onBeforeCompile;cloned.customProgramCacheKey=material.customProgramCacheKey;
          cloned.lightMap=bake.textures[level];cloned.lightMapIntensity=JamieStyle.bake.lightMapIntensity;
          cloned.userData.jamieBakeFloor=level;fieldLighting(T,cloned,level,fieldOnly);
          tagged.push({m:cloned,day:bake.textures[level],night:bake.night[level]});clones.set(key,cloned);
        }
        return clones.get(key);
      }
      let started=performance.now();
      for(const b of compiled.batches){
        const {node,scope}=records[b.record];
        let m=node.userData.interiorFacing?JamieMaterials.get(T,node.userData.roomWallKey||'plaster'):(b.slot===null?node.material:node.material[b.slot]);
        if(b.plain)m=plain(m);
        if(bake&&m.isMeshStandardMaterial&&!m.transparent){
          const level=scope===house?b.level:Number(scope.getWorldPosition(new T.Vector3()).y>=3.211);
          m=mappedMaterial(m,level,!b.hits);stats.bakedBatches++;stats.bakedTriangles+=b.hits;
        }
        const geom=compiled.geometry(b.geometry);
        let mesh;
        if(scope===house&&!m.transparent&&b.pieces.length>1){
          const count=geom.attributes.position.count;
          mesh=new T.BatchedMesh(b.pieces.length,count,0,m);
          mesh.sortObjects=false;mesh.userData.partBounds=[];
          let at=0;
          for(const piece of b.pieces){
            const part=new T.BufferGeometry();
            for(const [key,attr] of Object.entries(geom.attributes)){
              const size=attr.itemSize,bytes=attr.array.subarray(at*size,(at+piece.count)*size);
              part.setAttribute(key,new T.BufferAttribute(bytes,size,attr.normalized));
            }
            const box=part.boundingBox=new T.Box3(new T.Vector3().fromArray(piece.box),new T.Vector3().fromArray(piece.box,3));
            part.boundingSphere=box.getBoundingSphere(new T.Sphere());
            const id=mesh.addInstance(mesh.addGeometry(part));
            mesh.userData.partBounds.push({id,box});at+=piece.count;
          }
          mesh.boundingBox=geom.boundingBox;mesh.boundingSphere=geom.boundingSphere;
        }else mesh=new T.Mesh(geom,m);
        mesh.name=(b.level?'Upper ':'Ground ')+'interior batch '+m.name;
        mesh.castShadow=b.cast;mesh.receiveShadow=b.receive;mesh.visible=false;
        scope.add(mesh);batched.push(mesh);
        if(performance.now()-started>6){await new Promise(r=>setTimeout(r,0));started=performance.now();}
      }
      furniture.dressingGroup?.traverse(o=>{if(o.isInstancedMesh&&/cushion/i.test(o.material?.name||'')&&!o.userData.talamhCushion){const old=o.geometry;o.geometry=jamieCushionGeometry(T,old);old.dispose();o.boundingSphere=null;o.boundingBox=null;o.computeBoundingSphere?.();o.userData.talamhCushion=true;}});
      if(bake){
        const finish=o=>{
          const m=o.material;if(!m?.isMeshStandardMaterial||m.transparent||m.userData.nightEmission||m.userData.interiorMirror)return;
          const g=o.geometry;if(!g.attributes.uv1)g.setAttribute('uv1',g.attributes.uv||new T.BufferAttribute(new Float32Array(2*g.attributes.position.count),2));
          o.material=mappedMaterial(m,o.userData.level||0,true);
        };
        for(const p of JamieInteriorStyles.presets())for(const group of JamieInteriorStyles.groups(p.id))group.traverse(o=>{if(o.isMesh)finish(o);});
        furniture.dressingGroup?.traverse(o=>{if(o.isInstancedMesh)finish(o);});
      }
      if(bake){
        Object.assign(nightAPI,bake.roomReport);nightAPI.setNight(nightAPI.active);
        if(renderer)for(const tex of [...bake.textures,...bake.night])renderer.initTexture(tex);
      }
      compiled.release();stats.batches=batched.length;built=true;visibility();
      globalThis.dispatchEvent(new Event('jamie-batches-ready'));
    }
    const ready=loadBake(T).then(b=>build(b)).catch(error=>{console.warn('Interior light bake:',error.message);throw error;});
    return {stats,ready,setInterior(v){active=!!v;visibility();}};
  }
  return {rounded,prepare,bakeInput};
})();
