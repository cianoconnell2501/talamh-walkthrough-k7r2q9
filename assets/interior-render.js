const QUALITY_TIERS_ALLOWED = false;
/* The night bake contains direct and bounced light. These unshadowed slots
   supply local specular highlights. Restrict each receiver to its CAD room
   so a highlight on a tap cannot pass through a partition or a shut door. */
function configureJamieLightReceivers(T, floors) {
  let next=1;
  const ids=floors.map(f=>new Map(f.map(([name])=>[name,next++])));
  ids[0].set('Living Room',ids[0].get('Kitchen / Dining'));
  // Upload the two plan masks once, in red and green, so the ten stable
  // light slots need only a nearest-neighbour lookup per receiving fragment.
  const width=512,height=640,roomMap=new Uint8Array(width*height*4);
  const surface=document.createElement('canvas');surface.width=width;surface.height=height;
  const ctx=surface.getContext('2d',{willReadFrequently:true});
  for(let level=0;level<2;level++){
    ctx.clearRect(0,0,width,height);
    function paint(ring,id){
      ctx.fillStyle='rgb('+id+',0,0)';ctx.beginPath();
      for(const [x,d] of ring)ctx.lineTo(x/.025,(d+1.6)/.0275);
      ctx.closePath();ctx.fill();
    }
    for(const [name,ring] of floors[level])paint(ring,ids[level].get(name));
    if(level)paint([[4.95,.17],[6.48,.17],[6.48,3.2],[4.95,3.2]],ids[0].get('Hall'));
    const bytes=ctx.getImageData(0,0,width,height).data;
    for(let i=0;i<bytes.length;i+=4)roomMap[i+level]=bytes[i];
  }
  const mask=new T.DataTexture(roomMap,width,height,T.RGBAFormat,T.UnsignedByteType);
  mask.magFilter=mask.minFilter=T.NearestFilter;mask.generateMipmaps=false;mask.needsUpdate=true;
  for(const lib of Object.values(T.ShaderLib))if(lib.uniforms?.ambientLightColor){lib.uniforms.jamieRoomMask={value:mask};lib.uniforms.jamiePoolCounts={value:new T.Vector2(6,4)};}
  const header='uniform sampler2D jamieRoomMask;uniform vec2 jamiePoolCounts;\n'+
    'float jamieRoom(vec3 p){vec2 uv=vec2(p.x/12.8,(1.6-p.z)/17.6);if(p.y<-.12||p.y>6.04||any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1))))return 0.;vec2 id=texture2D(jamieRoomMask,uv).rg;return p.y<3.12?id.r:id.g;}\n'+
    'vec3 jamieWorld(vec3 p){return cameraPosition+p*mat3(viewMatrix);}\n';
  T.ShaderChunk.lights_pars_begin+="\n"+header;
  // Loop over uniform counts. ANGLE otherwise unrolls ten full PBR BRDF
  // evaluations into every material, including four complete LTC lookups.
  const pools=`
IncidentLight directLight;
#if defined( RE_Direct )
if(any(greaterThan(pointLights[0].color+spotLights[0].color+rectAreaLights[0].color,vec3(0.0)))){
  float room=jamieRoom(jamieWorld(geometryPosition+.045*geometryNormal));
  if(room>0.){
    vec3 priorDiffuse=reflectedLight.directDiffuse;
    for(int idx=0;idx<int(jamiePoolCounts.x);idx++){
      vec3 origin;
      if(idx<4){
        SpotLight light=spotLights[idx];
        if(!any(greaterThan(light.color,vec3(0.))))continue;
        origin=light.position;getSpotLightInfo(light,geometryPosition,directLight);
      }else{
        PointLight light=pointLights[idx-4];
        if(!any(greaterThan(light.color,vec3(0.))))continue;
        origin=light.position;getPointLightInfo(light,geometryPosition,directLight);
      }
      if(!directLight.visible||jamieRoom(jamieWorld(origin))!=room)continue;
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    }
    reflectedLight.directDiffuse=mix(priorDiffuse,reflectedLight.directDiffuse,.028);
    #ifdef RE_Direct_RectArea
    for(int idx=0;idx<int(jamiePoolCounts.y);idx++){
      RectAreaLight light=rectAreaLights[idx];
      if(!any(greaterThan(light.color,vec3(0.))))continue;
      vec3 direction=normalize(cross(light.halfHeight,light.halfWidth));
      if(jamieRoom(jamieWorld(light.position+.16*direction))!=room)continue;
      RE_Direct_RectArea(light,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    }
    #endif
  }
}
#endif
`;
  const source=T.ShaderChunk.lights_fragment_begin;
  const start=source.indexOf('IncidentLight directLight;'),sun=source.indexOf('#if ( NUM_DIR_LIGHTS');
  const area=source.indexOf('#if ( NUM_RECT_AREA_LIGHTS'),indirect=source.indexOf('#if defined( RE_IndirectDiffuse )');
  const special=source.slice(0,start)+pools+source.slice(sun,area)+source.slice(indirect);
  T.ShaderChunk.lights_fragment_begin='#if NUM_SPOT_LIGHTS == 4 && NUM_POINT_LIGHTS == 2 && NUM_RECT_AREA_LIGHTS == 4\n'+special+'\n#else\n'+source+'\n#endif\n';
}
/* Interior lighting for the r180 Jamie viewer. The site keeps its original
   renderer, sun controls, environment and facade reflections between walks. */
function createJamieInteriorRenderer({T, renderer, scene, camera, house, sun, hemi, facadeGlass, architecture, furnishings, mobile, invalidate, solarAltitude, setClockRange}) {
  const cfg=JamieStyle.lighting, api=makeInteriorRenderAddons(T);
  const levels=['low','medium','high'];
  const gl=renderer.getContext(), debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=String(debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
  function initialTier(){
    if(/swiftshader|llvmpipe|software|basic render|Mali-[TG][346]\d|Adreno.*[45]\d\d/i.test(gpu)||!renderer.extensions.has('EXT_color_buffer_float')||navigator.deviceMemory<=3)return 'low';
    if(mobile||/intel.*(uhd|hd graphics)|iris|radeon.*graphics/i.test(gpu)||navigator.hardwareConcurrency<=4)return 'medium';
    return 'high';
  }
  let tier=QUALITY_TIERS_ALLOWED ? initialTier() : 'high',active=false,currentFloor=0,composer=null,ao=null,bloom=null,base=null;
  let postTier=null,warmPromise=null;
  let fade=null,exteriorShadow=null,insideShadow=null,lastTierTime=0,lastDraw=0,sampleTime=0,sampleCount=0;
  let sunChangedInside=false,drewLastFrame=false;
  const stats={tier,gpu,frames:0,draws:0,triangles:0,avgFrameMs:0,probeCount:0,active:false,lights:0};
  scene.userData.interiorPerformance=stats;
  const materials=new Set(Object.values(facadeGlass));
  const savedMaps=new Map();
  const vector=new T.Vector3(),lightPoint=new T.Vector3();
  const interiorBounds=new T.Box3(new T.Vector3(-.2,-.18,-15.65),new T.Vector3(12.05,6.12,1.8));
  let normalScene=null,occlusionValid=false,solarPreview=false;

  const markNormals=()=>{occlusionValid=false;normalScene?.markDirty();};
  window.addEventListener('jamie-interior-style',()=>{occlusionValid=false;});
  window.addEventListener("jamie-batches-ready",markNormals);
  document.getElementById("banister-picker").addEventListener("stylechange",markNormals);
  const viewportSize=new T.Vector2();let lastWidth=-1,lastHeight=-1;
  const tuning=()=>cfg.quality[tier];
  function announceTier(){
    stats.tier=tier;
    window.dispatchEvent(new CustomEvent('jamie-quality',{detail:{tier}}));
  }
  // Each image is an offline cube-UV PMREM from the finished room. Decode the
  // log radiance in small jobs; the HDR texture matches the site's Three r180
  // shader layout for both day and night.
  const floorMaps={day:[],night:[]},probeJobs=new Map();
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  function loadProbe(mode,floor,size){
    const key=mode+'/'+floor+'/'+size;
    if(probeJobs.has(key))return probeJobs.get(key);
    const path='materials/bake/'+(floor?'upper':'ground')+'-'+mode+'-reflections-'+size+'.png';
    const name=(mode==='day'?'Day':'Night')+' floor reflection '+floor;
    const job=loadJamieReflection(T,renderer,path,name).then(env=>{
      floorMaps[mode][floor]=env;stats.probeCount=floorMaps.day.filter(Boolean).length;
      if(active){applyEnvironment();invalidate();}return env;
    });
    probeJobs.set(key,job);job.catch(()=>probeJobs.delete(key));return job;
  }
  async function preloadProbes(){
    const size=tuning().probeSize>=128?128:64;
    for(const mode of ['day','night'])for(const floor of [0,1])await loadProbe(mode,floor,size);
  }
  function applyEnvironment(){
    if(!active)return;
    const day=floorMaps.day[currentFloor],night=snapshot&&floorMaps.night[currentFloor],texture=night||day;
    if(!texture)return;
    scene.environment=texture;
    for(const m of materials){
      if(m.envMap!==texture){
        const compile=m.envMap?.mapping!==texture.mapping||m.envMap?.image?.height!==texture.image.height;
        m.envMap=texture;if(compile)m.needsUpdate=true;
      }
      if(m.userData.interiorMirror)m.envMapIntensity=snapshot?(night ? .74 : .18):cfg.mirrorReflection;
      else m.envMapIntensity=snapshot?(night ? .23 : .065):cfg.glassReflection;
    }
  }
  function configureShadow(){
    const size=Math.min(renderer.capabilities.maxTextureSize,tuning().shadowSize);
    if(sun.shadow.map?.width!==size){
      if(sun.shadow.map&&sun.shadow.map!==exteriorShadow)sun.shadow.map.dispose();
      sun.shadow.map=null;
    }
    sun.shadow.mapSize.set(size,size);
    const c=sun.shadow.camera;
    c.position.copy(sun.position);c.lookAt(sun.target.position);c.updateMatrixWorld(true);
    const projected=new T.Box3().makeEmpty();
    for(const x of [interiorBounds.min.x,interiorBounds.max.x])for(const y of [interiorBounds.min.y,interiorBounds.max.y])for(const z of [interiorBounds.min.z,interiorBounds.max.z]){
      projected.expandByPoint(lightPoint.set(x,y,z).applyMatrix4(c.matrixWorldInverse));
    }
    c.left=projected.min.x-.4;c.right=projected.max.x+.4;
    c.bottom=projected.min.y-.4;c.top=projected.max.y+.4;
    c.near=Math.max(.1,-projected.max.z-9);c.far=-projected.min.z+8;c.updateProjectionMatrix();
    sun.shadow.normalBias=.008;sun.shadow.bias=-.00009;
    renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.needsUpdate=true;
  }
  function releasePost(){
    if(!composer)return;
    for(const pass of composer.passes)pass.dispose?.();
    composer.dispose();composer=null;ao=null;bloom=null;normalScene?.dispose();normalScene=null;lastWidth=lastHeight=-1;
  }
  function viewport(display=true){
    const dpr=Math.min(devicePixelRatio,mobile?1.25:1.5,tuning().dpr);
    if(display&&renderer.getPixelRatio()!==dpr)renderer.setPixelRatio(dpr);
    const size=renderer.getSize(viewportSize).multiplyScalar(dpr).floor();
    if(!composer||(lastWidth===size.x&&lastHeight===size.y))return;
    composer.setSize(size.x,size.y);
    ao.setSize(Math.max(1,Math.round(size.x*tuning().aoScale)),Math.max(1,Math.round(size.y*tuning().aoScale)));
    lastWidth=size.x;lastHeight=size.y;
  }
  function createPost(display=true){
    if(postTier===tier){viewport(display);return;}
    releasePost();postTier=tier;
    if(tuning().aoScale){
      // A linear HDR target preserves bright exterior fragments for thresholded bloom.
      const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,samples:tier==='low'?0:4});
      composer=new api.EffectComposer(renderer,target);composer.setPixelRatio(1);
      composer.addPass(new api.RenderPass(scene,camera));
      ao=new api.GTAOPass(scene,camera,1,1);
      ao.normalMaterial.side=T.DoubleSide;
      ao.setSceneClipBox(interiorBounds);ao.updateGtaoMaterial({radius:cfg.aoRadius,thickness:cfg.aoThickness,distanceFallOff:cfg.aoDistanceFalloff,samples:tuning().aoSamples});
      // The stock pass linearly extrapolates below black above intensity 1.
      // Optical-density weighting stays energy-positive even in deep creases.
      ao.blendMaterial.fragmentShader=ao.blendMaterial.fragmentShader.replace(
        'mix(vec3(1.), texel.rgb, intensity)',
        'mix(vec3(1.0), pow(clamp(texel.rgb, 0.0, 1.0), vec3(intensity)), 0.56)'
      );
      ao.blendIntensity=cfg.aoIntensity;ao.updatePdMaterial({radius:tier==='high'?8:6,samples:tier==='high'?16:12});ao.gtaoMaterial.fragmentShader=ao.gtaoMaterial.fragmentShader.replace('ao = pow(ao, scale);','ao = pow(ao, scale);\n\t\t\tao = mix(ao, 1., smoothstep(5.5, 10.0, -viewPos.z));');ao.gtaoMaterial.needsUpdate=true;
      normalScene=createJamieNormalScene(T,house,ao.normalMaterial);
      ao.scene=normalScene.scene;
      // Sun direction changes the beauty pass. Contact shading depends on geometry and viewpoint.
      // Keep the denoised occlusion target while scrubbing at a fixed camera.
      const lastView=new T.Matrix4(),lastProjection=new T.Matrix4(),renderAO=ao.render.bind(ao);
      let aw=0,ah=0;
      ao.render=(r,write,read,...args)=>{
        const target=ao.pdRenderTarget;
        if(solarPreview&&occlusionValid&&aw===target.width&&ah===target.height&&lastView.equals(camera.matrixWorld)&&lastProjection.equals(camera.projectionMatrix)){
          ao.copyMaterial.uniforms.tDiffuse.value=read.texture;ao.copyMaterial.blending=T.NoBlending;
          ao._renderPass(r,ao.copyMaterial,write);
          ao.blendMaterial.uniforms.intensity.value=ao.blendIntensity;
          ao.blendMaterial.uniforms.tDiffuse.value=target.texture;ao._renderPass(r,ao.blendMaterial,write);
        }else{
          renderAO(r,write,read,...args);occlusionValid=true;aw=target.width;ah=target.height;
          lastView.copy(camera.matrixWorld);lastProjection.copy(camera.projectionMatrix);
        }
      };
      occlusionValid=false;
      composer.addPass(ao);
      if(tuning().bloom){
        bloom=new api.UnrealBloomPass(new T.Vector2(1,1),cfg.bloomStrength,cfg.bloomRadius,cfg.bloomThreshold);
        composer.addPass(bloom);
      }
      composer.addPass(new api.OutputPass());
    }
    viewport(display);
  }
  api.RectAreaLightUniformsLib.init();
  configureJamieLightReceivers(T,architecture.roomPolygons);
  function pool(ctor,count,label){
    return Array.from({length:count},(_,i)=>{
      const light=new ctor(0xffd2a1,0);light.name=label+' '+(i+1);
      light.layers.set(3);light.castShadow=false;scene.add(light);
      if(light.isSpotLight)scene.add(light.target);
      return light;
    });
  }
  const spots=pool(T.SpotLight,4,'Ceiling spot highlight');
  const points=pool(T.PointLight,2,'Ceiling omni highlight');
  const portals=pool(T.RectAreaLight,4,'Open doorway spill');
  const lamps=[...spots,...points,...portals];
  const apertures=architecture.doors.map(d=>{
    const dx=d.b[0]-d.a[0],dz=d.b[1]-d.a[1],width=Math.hypot(dx,dz);
    return {d,x:(d.a[0]+d.b[0])/2,z:(d.a[1]+d.b[1])/2,width,nx:-dz/width,nz:dx/width};
  });
  const nightSky=new T.Color(0x05070a);
  let snapshot=null;
  let lightingX=NaN,lightingZ=NaN,lightingFloor=-1,lightingBake=null;
  const doorProgress=new Float64Array(apertures.length);
  function refreshNight(force=false){
    if(!snapshot)return;
    const bake=scene.userData.interiorNightBake;
    let changed=force||lightingX!==camera.position.x||lightingZ!==camera.position.z||lightingFloor!==currentFloor||lightingBake!==bake;
    for(let i=0;i<apertures.length;i++){const value=apertures[i].d.progress;if(doorProgress[i]!==value){changed=true;doorProgress[i]=value;}}
    if(!changed)return;
    lightingX=camera.position.x;lightingZ=camera.position.z;lightingFloor=currentFloor;lightingBake=bake;
    const eye=house.worldToLocal(vector.copy(camera.position));
    const distance=(x,z)=>(x-eye.x)**2+(z-eye.z)**2;
    const sorted=(furnishings.lightSources||[]).filter(s=>s.level===currentFloor)
      .sort((a,b)=>distance(a.x,a.z)-distance(b.x,b.z));
    function aim(pool,list){
      pool.forEach((light,i)=>{
        const source=list[i];
        if(!source){light.intensity=0;return;}
        light.position.set(source.x,source.y,source.z);house.localToWorld(light.position);
        light.color.set(source.color||0xffd2a1);
        light.distance=source.distance||6;light.decay=2;
        light.userData.fitting=source.room;
        // The photometric bake already contains the diffuse component.
        // Leave the full shape of the physical BRDF in wet and polished finishes.
        light.intensity=source.intensity*.25;
        if(light.isSpotLight){
          light.angle=source.angle||Math.PI/6;light.penumbra=.60;
          light.target.position.copy(light.position);light.target.position.y-=1;
        }
      });
    }
    const cone=s=>s.type==='downlight'||s.type==='ip-downlight'||s.type==='opaque-pendant';
    aim(spots,sorted.filter(cone));aim(points,sorted.filter(s=>!cone(s)));
    const open=apertures.filter(p=>p.d.level===currentFloor&&p.d.progress>.001&&bake?.doorSides?.[p.d.id])
      .sort((a,b)=>distance(a.x,a.z)-distance(b.x,b.z)).slice(0,4);
    portals.forEach((light,i)=>{
      const p=open[i];light.intensity=0;light.userData.door=null;if(!p)return;
      const sides=bake.doorSides[p.d.id];
      const lux=s=>bake.rooms.find(room=>room.id===s.room&&room.level===p.d.level)?.luminance||0;
      const delta=lux(sides[0])-lux(sides[1]);if(Math.abs(delta)<.0001)return;
      const dark=sides[delta>0?1:0];
      const side=Math.sign((dark.x-p.x)*p.nx+(dark.z-p.z)*p.nz),nx=p.nx*side,nz=p.nz*side;
      const angle=Math.abs(p.d.group.rotation.y);
      const fraction=Math.sin(angle),width=p.width*fraction;
      // The clear aperture grows from the latch edge towards the hinge.
      const offset=(1-fraction)*.5;
      const x=p.x+(p.x-p.d.a[0])*2*offset,z=p.z+(p.z-p.d.a[1])*2*offset;
      light.position.set(x+nx*.035,1.05+3.225*p.d.level,z+nz*.035);house.localToWorld(light.position);
      light.lookAt(house.localToWorld(lightPoint.set(x+nx,1.05+3.225*p.d.level,z+nz)));
      light.width=width;light.height=2.06;light.intensity=Math.abs(delta)*fraction*20;
      light.userData.door=p.d.id;light.userData.receiver=dark.room;
    });
    stats.lights=lamps.filter(l=>l.intensity>0).length;
  }
  function setNight(on){
    if(on===Boolean(snapshot))return;
    if(on&&!active)transition(true,performance.now());
    if(on){
      const extNodes=scene.children.filter(n=>n.visible&&n!==house&&!n.isLight&&!n.isCamera);
      snapshot={floor:currentFloor,background:scene.background,backgroundIntensity:scene.backgroundIntensity,
        environment:scene.environment,envI:scene.environmentIntensity,exposure:renderer.toneMappingExposure,fade,
        fog:scene.fog,sun:sun.intensity,sunColor:sun.color.clone(),sunPosition:sun.position.clone(),
        hemi:hemi.intensity,sky:hemi.color.clone(),ground:hemi.groundColor.clone(),
        extNodes,glass:new Map([...materials].map(m=>[m,[m.envMap,m.envMapIntensity]]))};
      fade=null;
      for(const node of extNodes)node.visible=false;
      scene.background=nightSky;scene.backgroundIntensity=1;
      scene.environmentIntensity=.065;hemi.intensity=0;sun.intensity=0;scene.fog=null;
      renderer.toneMappingExposure=snapshot.exposure*2**(-.75);
      scene.userData.interiorNightBake?.setNight(true);
      applyEnvironment();refreshNight(true);
    }else{
      const s=snapshot;snapshot=null;
      scene.background=s.background;scene.backgroundIntensity=s.backgroundIntensity;
      scene.environment=s.environment;scene.environmentIntensity=s.envI;scene.fog=s.fog;
      sun.position.copy(s.sunPosition);sun.color.copy(s.sunColor);sun.intensity=s.sun;
      hemi.color.copy(s.sky);hemi.groundColor.copy(s.ground);hemi.intensity=s.hemi;
      for(const node of s.extNodes)node.visible=true;
      for(const [m,[env,strength]] of s.glass){m.envMap=env;m.envMapIntensity=strength;}
      for(const lamp of lamps)lamp.intensity=0;stats.lights=0;
      scene.userData.interiorNightBake?.setNight(false);
      renderer.toneMappingExposure=s.exposure;
      fade=s.fade&&{...s.fade,from:s.exposure,start:performance.now()};
      if(currentFloor!==s.floor)applyEnvironment();
    }
    stats.night=Boolean(snapshot);invalidate();
  }
  function sunlight(){
    if(!active||snapshot)return;
    // Preserve the authored daylight balance while the directional sky fades at the horizon.
    const altitude=solarAltitude();
    const sky=T.MathUtils.smoothstep(altitude,-.04,.035);
    // Scale the directional share of the authored bake by projected sunlight.
    // The reference camera matrix was captured at 16:00 on June 21 in Ireland.
    const {skyStrength,ambientStrength,neutralSunStrength}=JamieStyle.bake;
    const diffuse=skyStrength+ambientStrength;
    const referenceAltitude=.7682525241;
    const skyAngle=(diffuse+neutralSunStrength*Math.max(0,altitude)/referenceAltitude)/(diffuse+neutralSunStrength);
    const gain=T.MathUtils.lerp(cfg.nightEnvironmentIntensity/cfg.environmentIntensity,1,sky)*skyAngle;
    scene.environmentIntensity=cfg.environmentIntensity*gain;
    hemi.intensity=T.MathUtils.lerp(cfg.nightHemisphere,cfg.hemisphere,sky)*skyAngle;
    scene.userData.interiorNightBake?.setDaylight(gain);
    const target=base.exposure*2**cfg.exposureEV*Math.sqrt(gain);
    if(fade)fade.target=target;else renderer.toneMappingExposure=target;
  }
  function shadowState(){const c=sun.shadow.camera;return [c.left,c.right,c.top,c.bottom,c.near,c.far];}
  function transition(next,now){
    if(!next&&snapshot)setNight(false);
    lastTierTime=now;lastDraw=0;sampleTime=sampleCount=0;stats.active=active=next;
    if(next){
      camera.layers.enable(3);
      const ext=fade?.target??renderer.toneMappingExposure;
      base={fog:scene.fog,env:scene.environment,envI:scene.environmentIntensity,hemi:hemi.intensity,tone:renderer.toneMapping,dpr:renderer.getPixelRatio(),type:renderer.shadowMap.type,size:sun.shadow.mapSize.x,bias:sun.shadow.bias,normalBias:sun.shadow.normalBias,frustum:shadowState(),exposure:ext};
      exteriorShadow=sun.shadow.map;sun.shadow.map=insideShadow;
      sunChangedInside=false;savedMaps.clear();for(const m of materials)savedMaps.set(m,[m.envMap,m.envMapIntensity]);
      scene.fog=null;renderer.toneMapping=T.AgXToneMapping;
      fade={from:renderer.toneMappingExposure,target:ext*2**cfg.exposureEV,start:now};
      applyEnvironment();configureShadow();createPost();
      setClockRange(true);sunlight();
    }else{
      camera.layers.disable(3);
      scene.userData.interiorNightBake?.setDaylight(1);
      const state=base;insideShadow=sun.shadow.map;sun.shadow.map=exteriorShadow;exteriorShadow=null;
      sun.shadow.mapSize.set(state.size,state.size);sun.shadow.bias=state.bias;sun.shadow.normalBias=state.normalBias;
      renderer.shadowMap.type=state.type;renderer.shadowMap.needsUpdate=true;
      const c=sun.shadow.camera;[c.left,c.right,c.top,c.bottom,c.near,c.far]=state.frustum;c.updateProjectionMatrix();
      scene.fog=state.fog;scene.environment=state.env;scene.environmentIntensity=state.envI;hemi.intensity=state.hemi;
      for(const [m,[map,intensity]] of savedMaps){m.envMap=sunChangedInside?null:map;m.envMapIntensity=intensity;m.needsUpdate=true;}
      for(const light of lamps)light.intensity=0;stats.lights=0;

      renderer.toneMapping=state.tone;if(renderer.getPixelRatio()!==state.dpr)renderer.setPixelRatio(state.dpr);
      fade={from:renderer.toneMappingExposure,target:state.exposure,start:now};
      setClockRange(false);
    }
    invalidate();
  }
  // Existing window glass has an explicit per-facade map, so supply the
  // floor probe to it as well as to materials using the scene environment.
  house.traverse(o=>{const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)if(m?.userData.interiorMirror)materials.add(m);});
  // Keep the exterior canvas available while the GPU links programs. Each
  // synchronous slice restores shared render state before returning control.
  async function prepareView(withBatches,permitWork){
    const timings={maxCompileSlice:0,drawMs:[],submissions:0};stats.prewarmTimings=timings;
    const began=performance.now(),privateCamera=camera.clone(),prepared=[],seen=new Set(),buffers=[],layouts=new Set(),drawables=[];
    privateCamera.layers.enable(3);privateCamera.near=.045;privateCamera.fov=58;
    privateCamera.updateProjectionMatrix();await preloadProbes();await permitWork();
    const postStarted=performance.now();createPost(false);timings.postInit=performance.now()-postStarted;
    const target=new T.WebGLRenderTarget(1,1);
    // In the direct-render tier match the default framebuffer's tone mapping.
    target.isXRRenderTarget=true;target.texture.colorSpace=renderer.outputColorSpace;
    const beauty=composer?.renderTarget1||target;
    const lightScene=new T.Scene();lightScene.environment=floorMaps.day[0];lightScene.fog=null;
    const idle=()=>new Promise(resolve=>setTimeout(resolve,0));
    let normalWork,firstWarmDraw=true;
    function compileState(renderTarget,work){
      const oldTarget=renderer.getRenderTarget(),tone=renderer.toneMapping,type=renderer.shadowMap.type;
      const before=[...materials].map(m=>[m,m.envMap]);const floorMap=lightScene.environment;
      try{
        for(const [m] of before)m.envMap=floorMap;
        renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.AgXToneMapping;
        renderer.setRenderTarget(renderTarget);return work();
      }finally{
        renderer.setRenderTarget(oldTarget);renderer.toneMapping=tone;renderer.shadowMap.type=type;
        for(const [m,map] of before)m.envMap=map;
      }
    }
    function addDrawable(o){
      if(o.isLight){lightScene.children.push(o);return;}
      if(!o.material||!(o.isMesh||o.isLine||o.isSprite||o.isPoints))return;
      drawables.push(o);const key=[Array.isArray(o.material)?o.material.map(m=>m.id).join('/'):o.material.id,
        o.type,o.isInstancedMesh,!!o.instanceColor,!!o.morphTargetInfluences,
        Object.keys(o.geometry?.attributes||{}).join('/')].join('|');
      if(!seen.has(key)){seen.add(key);prepared.push(o);}
      const layout=key+'/'+o.geometry?.id+(o.isInstancedMesh?'/'+o.id:'');
      if(!layouts.has(layout)){layouts.add(layout);buffers.push(o);}
    }
    try{
      await permitWork();const scanStarted=performance.now();withBatches(()=>{scene.traverseVisible(addDrawable);normalWork=normalScene?.prepare();});timings.meshSnapshot=performance.now()-scanStarted;timings.maxNormalSlice=0;
      if(normalWork){
        let done=false;
        while(!done){
          await permitWork();const start=performance.now();
          do{done=normalWork.next().done;}while(!done&&performance.now()-start<3);
          timings.maxNormalSlice=Math.max(timings.maxNormalSlice,performance.now()-start);if(!done)await idle();
        }
      }
      const inFlight=new Set(),textures=new Set(),slice=new T.Group();
      for(let i=0;i<prepared.length;){
        await permitWork();const batch=prepared.slice(i,i+6);i+=batch.length;if(typeof JamieEntry!=='undefined')JamieEntry.progress?.('warm',i/prepared.length);
        // These are the real drawables and material identities. Updating the
        // traversal does not reparent objects or duplicate instanced buffers.
        slice.traverse=visit=>batch.forEach(visit);
        const started=performance.now();const pending=compileState(beauty,()=>renderer.compileAsync(slice,privateCamera,lightScene));
        timings.maxCompileSlice=Math.max(timings.maxCompileSlice,performance.now()-started);timings.submissions++;
        inFlight.add(pending);pending.then(()=>inFlight.delete(pending),()=>inFlight.delete(pending));
        for(const obj of batch)for(const m of Array.isArray(obj.material)?obj.material:[obj.material])
          for(const t of Object.values(m))if(t?.isTexture&&t.image&&!t.isRenderTargetTexture&&!t.isDepthTexture)textures.add(t);
        if(inFlight.size>=4)await Promise.race(inFlight);
        await idle();
      }
      await Promise.all(inFlight);
      if(composer){
        const empty=new T.Scene(),quad=ao._fsQuad._mesh,output=composer.passes.at(-1);
        // OutputPass normally sets these at its first draw.
        output.material.defines={SRGB_TRANSFER:'',AGX_TONE_MAPPING:''};
        const passes=[ao.gtaoMaterial,ao.pdMaterial,ao.copyMaterial,ao.blendMaterial,output.material];
        if(bloom)passes.push(bloom.materialHighPassFilter,...bloom.separableBlurMaterials,bloom.compositeMaterial,bloom.blendMaterial);
        const postObjects=passes.map(m=>new T.Mesh(quad.geometry,m));
        const normals=normalScene.scene.children;
        for(const instanced of [false,true]){
          const mesh=normals.find(m=>!!m.isInstancedMesh===instanced);
          if(mesh)postObjects.push(mesh);
        }
        for(const mesh of postObjects){
          await permitWork();slice.traverse=visit=>visit(mesh);
          await compileState(beauty,()=>renderer.compileAsync(slice,privateCamera,empty));
          if(mesh.material===output.material)await compileState(null,()=>renderer.compileAsync(slice,privateCamera,empty));
          await idle();
        }
      }
      while(renderer.info.programs.some(program=>!program.isReady()))await nextFrame();
      let uploadStart=performance.now();
      for(const tex of textures){
        renderer.initTexture(tex);
        if(performance.now()-uploadStart>=3){await idle();await permitWork();uploadStart=performance.now();}
      }
      // Upload actual vertex/instance buffers and issue the small first draw a
      // driver requires to specialize each vertex layout. Shadow depth casters
      // need this too: compileAsync only initializes the beauty materials.
      const pilot=new T.Scene(),tinyShadow=sun.shadow.clone();
      tinyShadow.mapSize.set(16,16);pilot.matrixWorldAutoUpdate=false;
      const tiny=new T.WebGLRenderTarget(2,2,{type:composer?T.HalfFloatType:T.UnsignedByteType});
      tiny.isXRRenderTarget=!composer;if(!composer)tiny.texture.colorSpace=renderer.outputColorSpace;
      const addProxy=(o)=>{
        const mesh=Object.create(o);mesh.children=[];mesh.parent=null;mesh.visible=true;
        mesh.frustumCulled=false;mesh.matrixWorldAutoUpdate=false;
        mesh.onBeforeRender=mesh.onAfterRender=()=>{};return mesh;
      };
      timings.pilotWorst=0;timings.pilotBatches=0;
      try{
        const attachments=new Set();
        for(const pass of [composer,ao,bloom].filter(Boolean))for(const value of Object.values(pass)){
          if(value?.isWebGLRenderTarget)attachments.add(value);
          if(Array.isArray(value))for(const v of value)if(v?.isWebGLRenderTarget)attachments.add(v);
        }
        for(const rt of attachments){await permitWork();renderer.initRenderTarget(rt);await idle();}
        for(const [normal,nodes] of [[false,buffers],[true,normalScene?.scene.children||[]]]){
          pilot.environment=normal?null:lightScene.environment;pilot.fog=null;
          const lights=normal?[]:lightScene.children;
          for(let index=0;index<nodes.length;index+=5){
            await permitWork();const started=performance.now();
            pilot.children=lights.concat(nodes.slice(index,index+5).map(addProxy));
            const refreshed=renderer.shadowMap.needsUpdate,shadow=sun.shadow;
            try{
              sun.shadow=tinyShadow;renderer.shadowMap.needsUpdate=!normal;
              compileState(tiny,()=>renderer.render(pilot,privateCamera));
            }finally{sun.shadow=shadow;renderer.shadowMap.needsUpdate=refreshed;}
            timings.pilotWorst=Math.max(timings.pilotWorst,performance.now()-started);timings.pilotBatches++;
            await idle();
          }
        }
      }finally{tiny.dispose();tinyShadow.dispose();pilot.children=[];}
      // ANGLE defers active-uniform and vertex-layout introspection until the
      // first draw, even after KHR_parallel_shader_compile signals completion.
      for(const program of renderer.info.programs.slice()){
        await permitWork();while(program.program&&!program.isReady())await nextFrame();if(!program.program)continue;
        program.getUniforms();program.getAttributes();await idle();
      }
      const warmShadow=sun.shadow.clone(),at=new T.Vector3();
      const poses=[[0,6.05,1.65,2.88,6.05,-3],[0,6.05,1.65,.25,6.05,-3],[1,6.05,4.87,-4.88,6.97,-3.1]];
      const samples=[...Array.from({length:6},(_,i)=>({pose:poses[0],slice:i})),...poses.map(pose=>({pose,slice:-1}))];
      timings.partialMs=[];
      // The short approach, open hall and upstairs view cover near-clipped
      // entrance surfaces, both floor textures and geometry behind the door.
      let talamhStep=0;for(const {pose:[floor,x,y,z,lookX,lookZ],slice:part} of samples){if(typeof JamieEntry!=='undefined')JamieEntry.progress?.('draw',(talamhStep++)/samples.length);
        privateCamera.position.set(x,y,z);privateCamera.lookAt(at.set(lookX,y,lookZ));privateCamera.updateMatrixWorld(true);
        lightScene.environment=floorMaps.day[floor];
        await permitWork();const drawStart=performance.now();withBatches(()=>compileState(beauty,()=>{
          const env=scene.environment,fog=scene.fog,shadow=sun.shadow,refresh=renderer.shadowMap.needsUpdate;
          const hemiBefore=hemi.intensity,intensity=scene.environmentIntensity,xr=renderer.xr.enabled;
          const hidden=[],enabled=composer?.passes.map(pass=>pass.enabled);
          if(part>=0){
            drawables.forEach((obj,i)=>{if(obj.visible&&i%6!==part){hidden.push(obj);obj.visible=false;}});
            composer?.passes.forEach((pass,i)=>{pass.enabled=i===0;});
          }
          try{
            renderer.xr.enabled=false;
            sun.shadow=warmShadow;warmShadow.map=insideShadow;configureShadow();
            renderer.shadowMap.needsUpdate=firstWarmDraw||part>=0;if(part<0)firstWarmDraw=false;
            scene.fog=null;scene.environment=lightScene.environment;scene.environmentIntensity=cfg.environmentIntensity;hemi.intensity=cfg.hemisphere;
            if(composer){
              composer.renderToScreen=false;composer.passes[0].camera=privateCamera;ao.camera=privateCamera;
              if(part<0)normalScene.update(privateCamera);
              const passMs=[],original=composer.passes.map(pass=>pass.render);
              try{
                composer.passes.forEach((pass,i)=>{pass.render=function(...args){
                  const start=performance.now();try{return original[i].apply(this,args);}
                  finally{passMs.push(performance.now()-start);}
                };});
                composer.render();
              }finally{composer.passes.forEach((pass,i)=>{pass.render=original[i];});}
              if(part<0)(timings.passMs||=[]).push(passMs);
            }else renderer.render(scene,privateCamera);
          }finally{
            for(const obj of hidden)obj.visible=true;if(enabled)composer.passes.forEach((pass,i)=>{pass.enabled=enabled[i];});
            insideShadow=warmShadow.map;sun.shadow=shadow;renderer.shadowMap.needsUpdate=refresh;
            scene.environment=env;scene.fog=fog;scene.environmentIntensity=intensity;hemi.intensity=hemiBefore;renderer.xr.enabled=xr;
            if(composer){composer.renderToScreen=true;composer.passes[0].camera=camera;ao.camera=camera;occlusionValid=false;}
          }
        }));
        (part<0?timings.drawMs:timings.partialMs).push(performance.now()-drawStart);
        // Wait asynchronously for the driver to finish the representative draws
        // before reporting ready or issuing more work to a mobile GPU.
        const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
        if(fence){while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)await nextFrame();gl.deleteSync(fence);}
        await nextFrame();
      }
      stats.prewarmMs=performance.now()-began;stats.prewarmed=true;
    }finally{target.dispose();}
  }
  function prewarm(withBatches=run=>run(),permitWork=()=>Promise.resolve()){
    if(!warmPromise)warmPromise=prepareView(withBatches,permitWork).catch(error=>{warmPromise=null;throw error;});
    return warmPromise;
  }
  announceTier();
  return {stats,prewarm,preloadProbes,setNight,get night(){return Boolean(snapshot);},get active(){return active;},
    geometryMoved(){occlusionValid=false;},
    afterSun(){
      if(active&&!snapshot){
        base.envI=scene.environmentIntensity;base.hemi=hemi.intensity;base.frustum=shadowState();
        sunChangedInside=true;configureShadow();sunlight();
      }
    },
    update(now,inside,floor,scrubbing=false){
      solarPreview=scrubbing;
      if(!drewLastFrame||document.hidden){lastDraw=0;sampleTime=sampleCount=0;}drewLastFrame=false;
      if(inside!==active)transition(inside,now);
      if(active){
        if(floor!==currentFloor){currentFloor=floor;applyEnvironment();invalidate();}
        viewport();if(snapshot)refreshNight();
      }
      if(fade){
        const t=Math.min(1,(now-fade.start)/(1000*cfg.exposureFadeSeconds));
        renderer.toneMappingExposure=T.MathUtils.lerp(fade.from,fade.target,t*t*(3-2*t));invalidate();
        if(t===1)fade=null;
      }

    },
    render(now){
      if(!active){renderer.render(scene,camera);return;}
      drewLastFrame=true;stats.frames++;
      const auto=renderer.info.autoReset;renderer.info.autoReset=false;renderer.info.reset();
      try{if(composer){normalScene.update(camera);composer.render();}else renderer.render(scene,camera);}
      finally{stats.draws=renderer.info.render.calls;stats.triangles=renderer.info.render.triangles;renderer.info.autoReset=auto;}
      // Use consecutive resolved frames while moving, ignoring idle gaps and
      // shader compilation immediately after switching modes or quality.
      if(lastDraw&&now-lastTierTime>2500){
        sampleTime+=now-lastDraw;sampleCount++;
        if(sampleTime>1900&&sampleCount>=6){
          stats.avgFrameMs=sampleTime/sampleCount;sampleTime=sampleCount=0;
          if(QUALITY_TIERS_ALLOWED&&stats.avgFrameMs>1000/30&&tier!=='low'){
            tier=levels[levels.indexOf(tier)-1];lastTierTime=now;
            announceTier();configureShadow();createPost();invalidate();
          }
        }
      }
      lastDraw=now;
    }};
}
