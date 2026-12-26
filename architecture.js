// Plan coordinates are feet from the inside rear-left corner. Three.js uses (x, height, planY).
import * as THREE from './vendor/three.module.js';
import { buildGarage } from './garage.js';

const floorSwatch = new URL('./assets/greige-plank.jpg', import.meta.url).href;
const mat = (color, roughness = 0.82, more = {}) =>
  new THREE.MeshStandardMaterial({color, roughness, ...more});

function group(name, parent) {
  const g = new THREE.Group(); g.name = name; parent.add(g); return g;
}

const unitBox = new THREE.BoxGeometry();
function box(parent, name, x, h, y, w, height, d, material, shadow=true) {
  const m = new THREE.Mesh(unitBox, material);
  m.name = name; m.position.set(x+w/2,h+height/2,y+d/2); m.scale.set(w,height,d);
  m.castShadow=shadow; m.receiveShadow=true; parent.add(m); return m;
}

function cylinder(parent,name,x,h,y,r,len,material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,24),material);
  m.name=name; m.position.set(x,h,y); m.receiveShadow=true; parent.add(m); return m;
}

// A softly defocused garden study beyond the existing six-lite door. No parcel geometry is implied.
function gardenTexture() {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=384;
  const g=canvas.getContext('2d');
  const gradient=g.createLinearGradient(0,0,0,384);
  gradient.addColorStop(0,'#9bb8c7'); gradient.addColorStop(.50,'#e4ece1');
  gradient.addColorStop(.57,'#b7bdaa'); gradient.addColorStop(.65,'#a7a78c');
  gradient.addColorStop(.86,'#738463'); gradient.addColorStop(1,'#a9aa87');
  g.fillStyle=gradient; g.fillRect(0,0,512,384);
  let seed=77; function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const colors=['#97a48e','#829581','#aeb9a1','#718773','#8e9c80','#b8bc98'];
  g.filter='blur(4px)';
  for(let i=0;i<750;i++) {
    const x=random()*540-14, ridge=174+13*Math.sin(x*.027)+8*Math.sin(x*.063+2);
    const y=ridge+random()*48;
    g.globalAlpha=.38+random()*.3; g.fillStyle=colors[Math.floor(random()*colors.length)];
    g.beginPath(); g.arc(x,y,3+random()*11,0,Math.PI*2);g.fill();
  }
  g.globalAlpha=.84;
  g.fillStyle='#938e76';g.fillRect(0,230,512,27);
  for(let x=0;x<512;x+=7){g.fillStyle=['#a9a68f','#a09f88','#979880'][Math.floor(random()*3)];g.fillRect(x,230,5.5,27);}
  g.globalAlpha=.22;
  for(let i=0;i<160;i++){
    g.fillStyle=random()>.45?'#b8b681':'#607559';g.beginPath();
    g.ellipse(random()*512,253+random()*137,5+random()*24,.5+random()*3,0,0,Math.PI*2);g.fill();
  }
  g.filter='none'; g.globalAlpha=1;
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;return tex;
}

// Low-frequency indoor reflections give painted metal, glass and upholstery a shared light environment.
function interiorBounceMap() {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const g=canvas.getContext('2d'),wash=g.createLinearGradient(0,0,0,256);
  for(const [stop,color] of [[0,'#d6d3cb'],[.34,'#969891'],[.53,'#656960'],[.72,'#827d72'],[1,'#a19c91']])wash.addColorStop(stop,color);
  g.fillStyle=wash;g.fillRect(0,0,512,256);
  const daylight=g.createRadialGradient(128,111,6,128,111,65);
  daylight.addColorStop(0,'rgba(250,255,255,.93)');daylight.addColorStop(1,'rgba(232,247,255,0)');
  g.fillStyle=daylight;g.fillRect(55,38,146,146);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.mapping=THREE.EquirectangularReflectionMapping;
  return map;
}

export function buildArchitecture({scene,layout,config={}}) {
  const [width,depth]=layout.room, [sx,sy,sw,sd]=layout.storage_clear;
  const height=config.ceilingHeight??9, wallT=.5, m=config.materials??{};
  const entry={start:7,end:10,height:80/12,...config.openings?.entry};
  const rear={start:10+2/3,end:13+1/3,height:80/12,...config.openings?.rear};
  const storage={start:14.25,end:16.75,height:80/12,...config.openings?.storage};
  const hingeAt=(obj)=>typeof obj.hinge==='number'?obj.hinge:(obj.hinge==='start'?obj.start:obj.end);
  const H=height, W=width, D=depth, outerX=sx-wallT, outerY=sy-wallT;
  const root=group('Office architecture',scene);
  const shell=group('Full-height walls and door casings',root);
  const lower=group('Cutaway wall sections',root);
  const ceiling=group('Ceiling and photographed soffit',root);
  const exterior=group('Illustrative yard through existing rear glazing',root);
  const land=group('Floor finishes',root);
  const body=mat(m.wall??'#dccfbb'), section=mat('#645c50'), ceilingPaint=mat(m.ceiling??'#f5f3ee');
  const casing=mat(m.door??'#f5f2ea',.63);
  const concrete=mat(m.concrete??'#98958d',.96);
  const doorShadow=mat('#D5D4CD'), handle=mat('#58534a',.33,{metalness:.64});
  const colliders=[];
  function solid(name,x,y,w,d,base=0,top=H) {
    box(shell,name,x,base,y,w,top-base,d,body);
    if(base<.01) {
      colliders.push({name,x,y,w,d});
      box(lower,name+' • cut',x,0,y,w,.71,d,body);
      box(lower,name+' • section face',x,.71,y,w,.025,d,section);
    }
  }
  solid('Left existing wall',-wallT,-wallT,wallT,D+wallT);
  solid('Right existing wall',W,-wallT,wallT,D+wallT);
  solid('Rear west of yard door',0,-wallT,rear.start,wallT);
  solid('Rear east of yard door',rear.end,-wallT,W-rear.end,wallT);
  solid('Yard opening head',rear.start,-wallT,rear.end-rear.start,wallT,rear.height);
  solid('Garage separation left',-wallT,D,entry.start+wallT,wallT);
  solid('Garage separation right',entry.end,D,W-entry.end+wallT,wallT);
  const sidePaint=mat(m.sideWall,.85,{emissive:m.sideWall,emissiveIntensity:.32});
  const backdropPaint=mat(m.shiplap,.83,{emissive:m.shiplap,emissiveIntensity:.40});
  const tvPaint=mat(m.tvAccent,.85,{emissive:m.tvAccent,emissiveIntensity:.14});
  for (const [parent, finishHeight] of [[shell,H],[lower,.735]]) {
    box(parent,'Rear TV wall paint',0,0,0,rear.start,finishHeight,.003,tvPaint,false);
    box(parent,'Rear paint behind crossover',rear.end,0,0,W-rear.end,finishHeight,.003,tvPaint,false);
    if(finishHeight>rear.height)box(parent,'Rear paint over yard opening',rear.start,rear.height,0,rear.end-rear.start,H-rear.height,.003,tvPaint,false);
    box(parent,'Charcoal left side wall',0,0,0,.003,finishHeight,D,sidePaint,false);
    box(parent,'Charcoal right side wall',W-.003,0,0,.003,finishHeight,outerY,sidePaint,false);
    box(parent,'Charcoal storage return',outerX,0,outerY-.003,W-outerX,finishHeight,.003,sidePaint,false);
    box(parent,'Charcoal desk return wall',0,0,D-.004,entry.start,finishHeight,.003,sidePaint,false);
    box(parent,'Charcoal garage partition',entry.end,0,D-.004,W-entry.end,finishHeight,.003,sidePaint,false);
    box(parent,'Charcoal storage door wall rear',outerX-.004,0,outerY,.003,finishHeight,storage.start-outerY,sidePaint,false);
    box(parent,'Charcoal storage door wall front',outerX-.004,0,storage.end,.003,finishHeight,D-storage.end,sidePaint,false);
    if(finishHeight>entry.height)box(parent,'Charcoal garage door head',entry.start,entry.height,D-.004,entry.end-entry.start,H-entry.height,.003,sidePaint,false);
    if(finishHeight>storage.height)box(parent,'Charcoal storage head',outerX-.004,storage.height,storage.start,.003,H-storage.height,storage.end-storage.start,sidePaint,false);
  }
  solid('Garage door opening head',entry.start,D,entry.end-entry.start,wallT,entry.height);
  solid('Storage wall behind worktop',outerX,outerY,W-outerX,wallT);
  solid('Storage door rear jamb wall',outerX,sy,wallT,storage.start-sy);
  solid('Storage door front jamb wall',outerX,storage.end,wallT,D-storage.end);
  solid('Storage door opening head',outerX,storage.start,wallT,storage.end-storage.start,storage.height);
  box(ceiling,'Reported nine-foot ceiling',-wallT,H,-wallT,W+wallT*2,.18,D+wallT*2,ceilingPaint);
  const soffit=config.soffit??{x:16.65,y:17.45,width:2.02,depth:1.05,drop:1.30};
  if(soffit.width>0 && soffit.depth>0 && soffit.drop>0) {
    box(ceiling,'Existing mechanical-side boxed soffit • photo-based approximation',
      soffit.x,H-soffit.drop,soffit.y,soffit.width,soffit.drop,soffit.depth,ceilingPaint);
  }

  // Continuous UVs across the L-shaped finish floor and a plain concrete storage floor.
  box(land,'Slab cut edge',-wallT,-.23,-wallT,W+2*wallT,.22,D+2*wallT,section,false);
  const texture=new THREE.TextureLoader().load(floorSwatch);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  scene.environment=interiorBounceMap();
  const vinyl=mat(m.floorTint??'#ffffff',.74,{map:texture,bumpMap:texture,bumpScale:.009});
  function surface(name,x,y,w,d,material) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute([x,0,y, x,0,y+d, x+w,0,y+d, x+w,0,y],3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute([x/8,y/8,x/8,(y+d)/8,(x+w)/8,(y+d)/8,(x+w)/8,y/8],2));
    geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();
    const face=new THREE.Mesh(geo,material);face.name=name;face.receiveShadow=true;land.add(face);
  }
  surface('Continuous greige plank lounge floor',0,0,W,outerY,vinyl);
  surface('Continuous greige plank office floor',0,outerY,outerX,D-outerY,vinyl);
  surface('Storage existing concrete',sx,sy,sw,sd,concrete);
  surface('Storage door threshold',outerX,storage.start,wallT,storage.end-storage.start,concrete);
  surface('Garage personnel threshold',entry.start,D,entry.end-entry.start,wallT,concrete);
  const drivewayDoor=buildGarage({root,shell,lower,ceiling,config,D,H,wallT,entry,box,colliders});

  // White painted skirtings stop at the openings.
  const skirting=(x,y,w,d)=>box(shell,'Painted baseboard',x,0,y,w,.33,d,casing,false);
  skirting(0,0,.049,D);
  skirting(W-.05,0,.05,outerY);
  skirting(0,0,rear.start-.18,.055);
  skirting(rear.end+.18,0,W-rear.end-.18,.055);
  skirting(0,D-.055,entry.start-.18,.055);
  skirting(entry.end+.18,D-.055,outerX-entry.end-.18,.055);
  skirting(outerX,outerY-.055,W-outerX,.055);
  skirting(outerX-.055,outerY,.055,Math.max(.01,storage.start-outerY-.18));
  skirting(outerX-.055,storage.end+.17,.055,D-storage.end-.17);
  function jambX(op,y,paint=casing) {
    const inv=(y<0)?1:-1, trimY=y+(inv<0?-.075:.01);
    box(shell,'Door casing head',op.start-.16,op.height,trimY,op.end-op.start+.32,.18,.065,paint);
    for(const x of [op.start-.16,op.end])
      box(shell,'Door casing',x,0,trimY,.16,op.height,.065,paint);
  }
  jambX(entry,D); jambX(rear,-.005);
  box(shell,'Storage casing head',outerX-.075,storage.height,storage.start-.16,.07,.18,storage.end-storage.start+.32,casing);
  for(const y of [storage.start-.16,storage.end])
    box(shell,'Storage door casing',outerX-.075,0,y,.07,storage.height,.16,casing);
  const frameDepth=.115;
  function paintedLeaf(parent,name,l,h) {
    const door=group(name,parent);
    box(door,'Painted door leaf',0,.027,-frameDepth/2,l,h-.045,frameDepth,casing);
    for(const side of [-1,1]) {
      const z=side<0?-.086:.058;
      for(const [base,panelH] of [[.60,2.04],[3.12,h-3.65]]) {
        const edge=.23, pw=l-2*edge, strip=.042;
        box(door,'Door panel central field',edge+.045,base+.045,z,pw-.09,panelH-.09,.014,casing,false);
        for(const x of [edge,l-edge-strip]) box(door,'Recessed panel bevel',x,base,z,pw>0?strip:0,panelH,.022,doorShadow,false);
        for(const pt of [base,base+panelH-strip]) box(door,'Recessed panel bevel',edge,pt,z,pw,strip,.022,doorShadow,false);
      }
      const lockX=l-.24;
      box(door,'Handle backplate',lockX-.07,2.91,side<0?-.098:.06,.14,.30,.037,handle);
      box(door,'Lever rose',lockX-.04,3.025,side<0?-.18:.09,.08,.067,.10,handle);
      box(door,'Lever handle',lockX-.24,3.02,side<0?-.21:.16,.27,.062,.054,handle);
    }
    return door;
  }
  function hingedDoor(name,opening,x,z,closedAngle,openAngle) {
    const length=opening.end-opening.start;
    const leaf=paintedLeaf(shell,name,length-.025,opening.height);
    const slice=group(name+' • cutaway',lower);
    leaf.position.set(x,0,z);slice.position.copy(leaf.position);
    box(slice,'Door section',0,0,-.065,length,.68,.13,casing);
    const angle=f=>THREE.MathUtils.lerp(closedAngle,openAngle,THREE.MathUtils.clamp(f,0,1));
    return {
      set(f){leaf.rotation.y=slice.rotation.y=angle(f);},
      segment(f){return {a:[x,z],b:[x+Math.cos(angle(f))*length,z-Math.sin(angle(f))*length]};}
    };
  }
  function slidingStorageDoor(){
    const {start,end,height}=storage,lap=1/12;
    const width=storage.sliderPanelWidth,park=end+.06;
    box(shell,'Twin storage track',sx+.02,height+.04,start-lap,.35,.13,park+width-start+lap,handle);
    const panels=[start-lap,(start-lap+park)/2].map((closed,i)=>{
      const x=sx+.09+i*.16;
      const full=group('Sliding storage panel '+(i+1),shell),cut=group('Sliding storage section',lower);
      box(full,'White sliding slab',-.055,.035,0,.11,height-.005,width,casing);
      if(i===0)for(const face of [-.061,.055]){
        box(full,'Flush pull',face,2.94,.17,.006,.34,.09,handle);
      }
      box(cut,'Sliding leaf section',-.055,0,0,.11,.68,width,casing);
      return {x,closed,full,cut};
    });
    const position=(p,f)=>THREE.MathUtils.lerp(p.closed,park,THREE.MathUtils.clamp(f,0,1));
    return {
      set(f){for(const p of panels){p.full.position.set(p.x,0,position(p,f));p.cut.position.copy(p.full.position);}},
      segments(f){return panels.map(p=>{
        const z=position(p,f);return {a:[p.x,z],b:[p.x,z+width]};
      });}
    };
  }
  const entryHinge=hingeAt(entry),storeHinge=hingeAt(storage);
  const entryRight=entryHinge===entry.end,storageFront=storeHinge===storage.end;
  const inward=storage.swing==='inward';
  const doors={
    driveway:drivewayDoor,
    entry:hingedDoor('Garage personnel door',entry,entryHinge,D+wallT,entryRight?Math.PI:0,entryRight?Math.PI-THREE.MathUtils.degToRad(entry.openDegrees??90):THREE.MathUtils.degToRad(entry.openDegrees??90)),
    storage:storage.mechanism==='telescoping'?slidingStorageDoor():hingedDoor('Storage door',storage,inward?sx:outerX,storeHinge+(storageFront?-.035:.035),
      storageFront?Math.PI/2:-Math.PI/2,inward?0:(storageFront?Math.PI:-Math.PI))
  };
  const setDoor=f=>doors.storage.set(f);
  function doorEdges(key,f){
    const door=doors[key];
    if(door.segments)return door.segments(f);
    const edge=door.segment(f);
    return edge?[edge]:[];
  }
  const doorSegment=f=>doorEdges('storage',f)[0];
  doors.entry.set(1);setDoor(0);
  // White six-lite upper sash.
  const rearLeaf=group('Existing 2868 glazed yard door',shell);
  const rw=rear.end-rear.start, rearY=-.205;
  rearLeaf.position.set(rear.start,0,rearY);const sill=2.95, glassTop=6.23, stile=.26;
  box(rearLeaf,'Rear door lower rail',0,.02,-.07,rw,sill-.02,.14,casing);
  box(rearLeaf,'Rear door top rail',0,glassTop,-.07,rw,rear.height-glassTop,.14,casing);
  for(const x of [0,rw-stile]) box(rearLeaf,'Yard door stile',x,sill,-.07,stile,glassTop-sill,.14,casing);
  const glaze=mat('#b4d2db',.16,{transparent:true,opacity:.08,depthWrite:false,side:THREE.DoubleSide});
  box(rearLeaf,'Six-lite clear glass',stile,sill,-.025,rw-2*stile,glassTop-sill,.034,glaze,false);
  for(const x of [stile-.035,rw/2-.025,rw-stile-.018]) box(rearLeaf,'Glazing bar',x,sill,-.058,.045,glassTop-sill,.106,casing);
  for(const ratio of [0,1/3,2/3,1]) box(rearLeaf,'Glazing bar',stile-.04,sill+ratio*(glassTop-sill)-.025,-.058,rw-2*stile+.08,.05,.106,casing);
  box(rearLeaf,'Yard door lock plate',.08,2.85,.075,.16,.54,.03,handle);
  box(rearLeaf,'Yard door thumb lever',.10,3.0,.11,.26,.075,.11,handle);
  colliders.push({name:'Closed rear door',x:rear.start,y:rearY-.07,w:rw,d:.14});
  box(lower,'Closed glazed door • cut',rear.start,0,rearY-.075,rw,.70,.15,casing);
  const gardenMat=new THREE.MeshBasicMaterial({map:gardenTexture(),toneMapped:false});
  const garden=new THREE.Mesh(new THREE.PlaneGeometry(36,18),gardenMat);
  garden.name='Soft garden study • illustrative'; garden.position.set((rear.start+rear.end)/2,4.8,-5.15);
  exterior.add(garden);

  // Seven receptacles are additions. Their proportions/offsets are graphical approximations.
  const slots=mat('#979590');
  function outlet(x,y,angle) {
    const plate=group('Added office receptacle • approximate position',shell);
    plate.position.set(x,1.20,y);plate.rotation.y=angle;
    box(plate,'Outlet faceplate',-.115,0,0,.23,.37,.018,casing,false);
    for(const h of [.071,.225]) {
      for(const dx of [-.037,.037]) box(plate,'Outlet slot',dx-.01,h,.019,.018,.054,.008,slots,false);
    }
  }
  outlet(.006,4.6,Math.PI/2);outlet(.006,10.75,Math.PI/2);
  outlet(W-.006,4.7,-Math.PI/2);outlet(W-.006,10.7,-Math.PI/2);
  outlet(5.95,D-.006,Math.PI);outlet(11.5,D-.006,Math.PI);outlet(outerX-.006,17.82,-Math.PI/2);

  // Physical fixtures and cutaway symbols share the same plan coordinates.
  const fittings=group('Seven physical office ceiling lights',root);
  const rings=group('Seven light centers • overhead symbols',root);
  const fixtureTrim=mat('#edeae2',.52), ringColor=new THREE.MeshBasicMaterial({color:'#24736f',depthTest:false});
  const existingRim=mat('#ddd8ca',.56);
  const downlights=[], lenses=[];
  const fixtures=[...layout.new_lights.map(([x,y])=>({x,y,existing:false})),{x:layout.existing_light[0],y:layout.existing_light[1],existing:true}];
  fixtures.forEach(({x,y,existing},index)=>{
    const r=existing?.33:.235, head=group(existing?'Existing center light':'New dimmable LED '+(index+1),fittings);
    cylinder(head,'Painted fixture rim',x,H-.035,y,r,.062,existing?existingRim:fixtureTrim);
    const opal=mat('#f4f1df',.44,{emissive:'#ffe3af',emissiveIntensity:.08});
    cylinder(head,'Opal lens',x,H-.072,y,r*.78,existing?.086:.03,opal);
    const light=new THREE.SpotLight(existing?'#fff0d9':'#ffebd0',0,27,1.20,.65,2);
    light.position.set(x,H-.12,y);light.target.position.set(x,0,y);
    light.name='Downward office illumination '+(index+1);root.add(light,light.target);
    downlights.push(light);lenses.push(opal);
    function ring(radius,tube) {
      const mesh=new THREE.Mesh(new THREE.TorusGeometry(radius,tube,8,40),ringColor);
      mesh.rotation.x=-Math.PI/2;mesh.position.set(x,H-.10,y);mesh.renderOrder=6;rings.add(mesh);
    }
    ring(.235,.026);if(existing)ring(.105,.02);
  });
  const ambient=new THREE.HemisphereLight('#f2f3eb','#a89780',1);ambient.name='Indirect ambient room light';root.add(ambient);
  const bounce=new THREE.SpotLight('#edf6ff',24,29,1.10,.85,2);
  bounce.position.set(rear.start+rw/2,4.85,-1.8);bounce.target.position.set(rear.start+rw/2-1.3,2.6,8);
  bounce.name='Broad daylight transmitted by existing glass';root.add(bounce,bounce.target);
  const sun=new THREE.DirectionalLight('#fffcf4',2.05);
  sun.name='Illustrative sun through glazed rear door';sun.position.set(14,10,-6.0);
  sun.target.position.set(9.7,0,7.2);root.add(sun,sun.target);
  sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.1,far:48});
  sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.028;sun.shadow.bias=-.00022;
  // A broad, low-intensity bounce lifts near-camera finishes without introducing a fixture.
  const entryFill=new THREE.PointLight('#fff1dd',15,28,2);
  entryFill.position.set(7.5,5.1,17.7);entryFill.name='Indirect bounced interior light';root.add(entryFill);
  // Cutaway lighting uses an independent soft key above the model.
  const cutLight=new THREE.DirectionalLight('#fff4e4',1.45);
  cutLight.position.set(-4,22,11);cutLight.target.position.set(W/2,0,D/2);root.add(cutLight,cutLight.target);
  let night=false, overhead=false;
  function lighting() {
    scene.environmentIntensity=night?.13:.38;
    ambient.color.set(night?'#e7e6e2':'#f4f6f5');
    ambient.groundColor.set(night?'#d7d2c9':'#c7c6c1');
    ambient.intensity=night?(overhead?.93:.94):(overhead?1.17:1.47);
    sun.intensity=night||overhead?0:2.05;sun.visible=sun.intensity>0;
    bounce.intensity=night?.3:21;
    entryFill.intensity=night?3.2:13;
    cutLight.intensity=overhead?(night?.75:1.45):0;
    gardenMat.color.set(night?'#30445d':'#f5f5e9');
    lenses.forEach(l=>l.emissiveIntensity=night?1.15:.055);
    downlights.forEach((light,i)=>{light.intensity=night?(i===6?26:30):.60;});
  }
  function setNight(on){night=Boolean(on);lighting();}
  function setOverhead(on){
    overhead=Boolean(on);shell.visible=!overhead;lower.visible=overhead;ceiling.visible=!overhead;
    fittings.visible=!overhead;rings.visible=overhead;exterior.visible=!overhead;lighting();
  }
  setOverhead(false);
  return {setNight,setOverhead,setDoor,doorSegment,doorEdges,doors,colliders,fixtures};
}
