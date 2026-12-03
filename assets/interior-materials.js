/* A finish keeps one material class and a permanently populated sampler layout
   across every preset. Scalar changes and replacement textures need no recompile. */
const JamieMaterials=(()=>{
  const registry=new Map(),sets=new Map(),repeatMaps=new Map();
  let scene,renderer,loader,dirty,tier='medium',current,tracked=[],T,neutral;
  function onePixel(rgb,color=false){
    const t=new T.DataTexture(new Uint8Array([...rgb,255]),1,1,T.RGBAFormat);
    t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.needsUpdate=true;return t;
  }
  function neutralMaps(engine){
    T=engine;
    return neutral||(neutral=[onePixel([255,255,255],true),onePixel([128,128,255]),onePixel([255,255,255])]);
  }
  function definition(key){
    const p=current||JamieInteriorStyles.presets()[0];
    const d=p?.materials[key];
    if(!d)throw Error('Missing interior material '+key);
    return d;
  }
  function assign(m,d,maps){
    m.color.set(d.color);m.roughness=d.roughness??.7;m.metalness=d.metalness||0;
    [m.map,m.normalMap,m.roughnessMap]=maps||neutral;
    m.normalScale.setScalar(d.texture?(d.normal??.3):0);
    if(m.isMeshPhysicalMaterial && d.sheen){m.sheen=d.sheen;m.sheenRoughness=d.sheenRoughness??.6;m.sheenColor.set(d.color).lerp(new T.Color(0xffffff),.35);}
    if(d.transparent){m.transparent=true;m.opacity=d.opacity;m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true;m.envMapIntensity=.48;}
  }
  function get(engine,key){
    if(registry.has(key))return registry.get(key);neutralMaps(engine);
    const d=definition(key),Ctor=d.physical?T.MeshPhysicalMaterial:T.MeshStandardMaterial,m=new Ctor();
    m.name='Interior '+key;m.userData.jamieFinish=key;m.userData.metricUv=true;assign(m,d);
    registry.set(key,m);return m;
  }
  function mapUV(T,mesh){
    const m=mesh.material;
    if(!m?.userData?.metricUv||mesh.userData.metricUVReady)return;
    const geometry=mesh.geometry.clone(),p=geometry.attributes.position,n=geometry.attributes.normal;
    mesh.updateWorldMatrix(true,false);const scale=mesh.getWorldScale(new T.Vector3()),uv=new Float32Array(p.count*2);
    for(let i=0;i<p.count;i++){
      const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
      const x=p.getX(i)*scale.x,y=p.getY(i)*scale.y,z=p.getZ(i)*scale.z;
      if(ay>=ax&&ay>=az){uv[i*2]=x;uv[i*2+1]=-z;}
      else if(ax>az){uv[i*2]=-z;uv[i*2+1]=y;}
      else{uv[i*2]=x;uv[i*2+1]=y;}
    }
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2));mesh.geometry=geometry;mesh.userData.metricUVReady=true;
  }
  function resolution(p,name){
    return Math.min(JamieStyle.textureResolution[tier]||1024,p.textureMaxSize?.[name]||2048);
  }
  function fetchSet(p,name){
    const n=resolution(p,name),key=name+'/'+n;if(sets.has(key))return sets.get(key);
    const job=Promise.all(['color','normal','roughness'].map(async kind=>{
      const tex=await loader.loadAsync('materials/pbr/'+name+'-'+kind+'-'+n+'.ktx2');
      tex.colorSpace=kind==='color'?T.SRGBColorSpace:T.NoColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return tex;
    })).catch(e=>{sets.delete(key);throw e;});
    sets.set(key,job);return job;
  }
  async function prepare(p){
    const result={};const promises=new Map();
    for(const d of Object.values(p.materials))if(d.texture&&!promises.has(d.texture))promises.set(d.texture,fetchSet(p,d.texture));
    await Promise.all([...promises].map(async([name,job])=>{result[name]=await job;}));
    const per={};
    for(const [k,d] of Object.entries(p.materials)){
      if(!d.texture){per[k]=neutral;continue;}
      const size=d.size||[1,1],ref=d.texture+'/'+resolution(p,d.texture)+'/'+size.join(',');
      if(!repeatMaps.has(ref))repeatMaps.set(ref,result[d.texture].map(t=>{const tex=t.clone();tex.repeat.set(1/size[0],1/size[1]);return tex;}));
      per[k]=repeatMaps.get(ref);
    }
    return per;
  }
  function collect(){
    const all=new Set(registry.values());scene.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material||[]))if(m.userData.jamieFinish)all.add(m);});
    tracked=[...all];
  }
  function apply(p,textures){
    current=p;
    for(const m of tracked){
      const k=m.userData.jamieFinish,d=p.materials[k];if(!d)continue;assign(m,d,textures[k]);
      if(m.userData.jamieBakeFloor!==undefined&&m.lightMap){
        m.userData.dayMapIntensity=p.lightMapIntensity;
        const night=scene.userData.interiorNightBake;
        m.lightMapIntensity=p.lightMapIntensity*(night?.active?night.gain:(night?.daylight??1));
      }
    }
    if(scene){scene.userData.interiorTexturesReady=true;dirty();}
  }
  function init(engine,render,world,invalidate){
    neutralMaps(engine);renderer=render;scene=world;dirty=invalidate;tier=QUALITY_TIERS_ALLOWED?(matchMedia('(pointer:coarse)').matches?'low':'medium'):'high';
    const manager=new T.LoadingManager();manager.setURLModifier(u=>globalThis.JamieEmbeddedAssets?.[u]||jamieAssetUrl(u));
    loader=new (makeJamieKTX2Loader(T))(manager).setTranscoderPath('vendor/basis/').setWorkerLimit(2).detectSupport(renderer);
    window.addEventListener('jamie-quality',e=>{
      const next=e.detail.tier;
      if(next===tier||!JamieStyle.textureResolution[next])return;tier=next;
      if(current)JamieInteriorStyles.refreshTextures();
    });
  }
  return {get,mapUV,init,prepare,apply,collect};
})();
