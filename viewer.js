import * as THREE from './vendor/three.module.js';
import { buildMirrorFigure } from './mirror-figure.js';
import { buildArchitecture } from './architecture.js';
import { buildInteriors } from './interiors.js';

const $ = id => document.getElementById(id);
const viewport = document.querySelector('.viewport');
const canvas = $('view');

const fetchJson = async file => {
  const response = await fetch(new URL(file, import.meta.url));
  if (!response.ok) throw new Error('Could not open ' + file);
  return response.json();
};

function squaredDistanceToRectangle(x, y, rect) {
  if(rect.angle){
    const cx=rect.x+rect.w/2,cz=rect.y+rect.d/2,dx=x-cx,dz=y-cz;
    const cs=Math.cos(rect.angle),sn=Math.sin(rect.angle);
    x=cx+cs*dx-sn*dz;y=cz+sn*dx+cs*dz;
  }
  const dx = x - Math.max(rect.x, Math.min(x, rect.x + rect.w));
  const dy = y - Math.max(rect.y, Math.min(y, rect.y + rect.d));
  return dx * dx + dy * dy;
}
function squaredDistanceToSegment(x, y, segment) {
  const [a,b] = [segment.a,segment.b];
  const [dx,dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0,Math.min(1,((x - a[0])*dx + (y - a[1])*dy) / (dx*dx + dy*dy || 1)));
  return (x - a[0] - t*dx)**2 + (y - a[1] - t*dy)**2;
}

async function init(){
  const [layout,config] = await Promise.all(['layout','config'].map(key=>fetchJson('./'+key+'.json')));
  const query=new URLSearchParams(location.search);
  const mechanism=query.get('storage');
  if(mechanism==='slider' || mechanism==='hinged'){
    config.openings.storage.mechanism=mechanism==='slider'?'telescoping':'hinged';
  }
  $('storage-mechanism').value=config.openings.storage.mechanism==='telescoping'?'slider':'hinged';
  $('storage-mechanism').onchange=()=>{
    const next=new URL(location.href);
    next.searchParams.set('storage',$('storage-mechanism').value);
    next.searchParams.set('view',mode==='walk'?'overhead':mode);
    next.searchParams.set('room',config.guest?'guest':'day');
    if(night)next.searchParams.set('light','evening');else next.searchParams.delete('light');
    location.assign(next);
  };
  config.guest=query.get('room')==='guest';
  $('use').value=config.guest?'guest':'day';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e4e6dc');
  const renderer = new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const {standingEye,bodyRadius,speed,fieldOfView} = config.navigation;
  const roomW = layout.room[0], roomD = layout.room[1];
  const perspectiveCamera = new THREE.PerspectiveCamera(fieldOfView,1,.05,180);
  perspectiveCamera.rotation.order = 'YXZ';
  const planCamera = new THREE.OrthographicCamera(-10,10,10,-10,.1,130);
  planCamera.up.set(0,0,-1);
  const ctx = {scene,THREE,layout,config};
  let framePending = false, needsRender = true, ready = false;
  function requestFrame() {
    if (!ready || framePending || document.hidden) return;
    framePending = true;
    requestAnimationFrame(loop);
  }
  function invalidate(shadows = false) {
    needsRender = true;
    if (shadows) renderer.shadowMap.needsUpdate = true;
    requestFrame();
  }
  THREE.DefaultLoadingManager.onLoad = () => invalidate();
  const [architecture,interiors] = await Promise.all([buildArchitecture(ctx),buildInteriors(ctx)]);
  const colliders = [...architecture.colliders,...interiors.colliders];
  const keys = new Set();
  // The lens belongs to the monitor, so a furniture edit moves the webcam, too.
  const lens = interiors.webcam.getWorldPosition(new THREE.Vector3());
  const [matX,matZ,,matLength]=layout.family.yoga_mat;
  const matEye=[matX+config.yogaView.offsetFromAisleEdge,standingEye,matZ+matLength/2];
  const matTilt=THREE.MathUtils.degToRad(config.yogaView.downwardTiltDegrees);
  const figure=buildMirrorFigure(THREE,matEye,standingEye);scene.add(figure);
  let showFigure=true;
  const views = {
    ...config.views,
    yoga:{eye:matEye,target:[matEye[0]+1,standingEye-Math.tan(matTilt),matEye[2]],fov:config.yogaView.verticalFov},
    sofa:{eye:[layout.family.sleeper.back_center[0],3.75,layout.family.sleeper.back_center[1]-1.35],target:layout.family.tv_center},
    webcam: {eye:lens.toArray(), target:[0,lens.y,lens.z]},
  };
  const lensAngle = THREE.MathUtils.degToRad(layout.office.webcam_horizontal_fov);
  const fixedView = () => mode === 'overhead';
  let camera = perspectiveCamera, mode = 'entry', heading = 0, pitch = 0, night = false;
  let cabinetsOpen=false;
  const doors={
    driveway:{fraction:0,target:0,button:$('driveway-door'),label:'overhead door'},
    storage:{fraction:0,target:0,button:$('door'),label:'storage door'},
    entry:{fraction:1,target:1,button:$('entry-door'),label:'garage entry'}
  };
  let miniDirty = true, seatOption = null, noticeTimeout;
  let returnFloor = null, lastMapHeading = Infinity, activePointer = null;
  let lastTime = performance.now(), movedSincePreset = false;
  const viewButtons = [...document.querySelectorAll('[data-view]')];
  const map = $('mini'), pen = map.getContext('2d');

  function toast(message) {
    clearTimeout(noticeTimeout);
    $('notice').textContent = message;
    $('notice').classList.add('visible');
    noticeTimeout = setTimeout(()=>$('notice').classList.remove('visible'),2600);
  }
  function direction(){
    perspectiveCamera.rotation.set(pitch,-heading,0,'YXZ');
    miniDirty = true;invalidate();
  }
  const seatedView=key=>['chair','room','tv','sofa','webcam'].includes(key);
  function takeView(key) {
    if(key==='sofa' && config.guest)return;
    if(key !== 'overhead' && !views[key]) return;
    keys.clear();
    if (key === 'overhead' && document.pointerLockElement === canvas) document.exitPointerLock();
    if(key==='webcam'){
      interiors.webcam.getWorldPosition(lens);
      views.webcam.eye=lens.toArray();views.webcam.target=[0,lens.y,lens.z];
    }
    const wasSeated = seatedView(mode);
    if (seatedView(key) && !wasSeated && !fixedView()) returnFloor = perspectiveCamera.position.clone();
    if (key==='entry') returnFloor = null;
    mode = key;
    movedSincePreset = false;
    architecture.setOverhead(mode === 'overhead');interiors.setCutaway(mode==='overhead');
    viewport.classList.toggle('overhead', mode === 'overhead');
    viewport.classList.toggle('seated', seatedView(key));
    if (mode === 'overhead') {
      camera = planCamera;

    } else {
      camera = perspectiveCamera;
      const {eye,target,fov} = views[key];
      perspectiveCamera.fov=fov||fieldOfView;
      camera.position.fromArray(eye);
      const dx=target[0]-eye[0], dz=target[2]-eye[2];
      heading=Math.atan2(dx,-dz);
      pitch=Math.atan2(target[1]-eye[1],Math.hypot(dx,dz));
      direction();
    }
    resize();
    refreshUI();
    miniDirty = true;invalidate(true);
    canvas.focus({preventScroll:true});
  }
  const planDepth=config.garage.frontWallY+config.garage.drivewayDepth;
  function fitPlan(){
    const aspect=Math.max(.1,viewport.clientWidth / Math.max(1,viewport.clientHeight));
    const centerX=roomW/2,centerZ=planDepth/2;
    const halfH=Math.max((planDepth+3.5)/2,(roomW+3.5)/(2*aspect));
    planCamera.top=halfH; planCamera.bottom=-halfH; planCamera.left=-halfH*aspect; planCamera.right=halfH*aspect;
    planCamera.position.set(centerX,50,centerZ);
    planCamera.lookAt(centerX,0,centerZ);
    planCamera.updateProjectionMatrix();
  }
  function resize(){
    const width = Math.max(1,viewport.clientWidth), height = Math.max(1,viewport.clientHeight);
    canvas.style.width = width+'px';
    canvas.style.height = height+'px';
    renderer.setSize(width,height,false);
    perspectiveCamera.aspect = width/height;
    // Preserve the webcam's horizontal lens on landscape screens. Portrait crops its sides.
    if(mode==='webcam')perspectiveCamera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(lensAngle/2)/Math.max(1,width/height)));
    perspectiveCamera.updateProjectionMatrix();
    fitPlan();invalidate();
  }
  function clearAt(x,y,fraction=doors.storage.fraction){
    const garage=config.garage;
    if(x<bodyRadius || y<bodyRadius || y>planDepth-bodyRadius ||
      x>(y>roomD?garage.width:roomW)-bodyRadius)return false;
    if (colliders.some(r => squaredDistanceToRectangle(x,y,r) < bodyRadius*bodyRadius)) return false;
    const leafRadius=bodyRadius+.065;
    if(cabinetsOpen && interiors.cabinetSegments(1).some(leaf=>squaredDistanceToSegment(x,y,leaf)<(bodyRadius+.03)**2))return false;
    return Object.entries(doors).every(([key,state])=>
      architecture.doorEdges(key,key==='storage'?fraction:state.fraction).every(edge=>
        squaredDistanceToSegment(x,y,edge)>=leafRadius**2));
  }
  function nearestSeat(){
    const pos = perspectiveCamera.position;
    for (const key of (config.guest?['chair']:['chair','sofa'])) {
      const {x,y,w,d}=interiors.colliders.find(rect=>rect.id===key);
      if (squaredDistanceToRectangle(pos.x,pos.z,{x,y,w,d}) < 1.7**2) return key;
    }
    return null;
  }
  function syncFigure(){
    figure.visible=showFigure && mode==='yoga';
    $('figure').hidden=mode!=='yoga';
    $('figure').setAttribute('aria-pressed',String(showFigure));
    $('figure').textContent=showFigure?'Hide scale figure':'Show scale figure';
  }
  $('figure').onclick=()=>{showFigure=!showFigure;syncFigure();invalidate()};
  function showDrivewayAction(){
    const closeToDoor=Math.abs(perspectiveCamera.position.z-config.garage.frontWallY)<6;
    $('driveway-action').hidden=mode!=='driveway' && !(mode==='walk' && closeToDoor);
  }
  function refreshUI(){
    syncFigure();showDrivewayAction();
    viewButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===mode)));
    $('cabinets').hidden=!['studio','webcam','chair','overhead'].includes(mode);
    const seated = seatedView(mode);
    $('mode-label').textContent = mode==='overhead'?'Overhead cutaway':mode==='webcam'?'Webcam':seated?'Seated':'Standing';
    const nominal = Math.round(perspectiveCamera.position.y*12);
    $('height-label').textContent = mode==='overhead'?'Rear wall ↑':mode==='webcam'?nominal+'″ monitor lens':Math.floor(nominal/12)+'′ '+nominal%12+'″ eye level';
    seatOption = fixedView()?null:seated?'stand':nearestSeat();
    $('seat-action').hidden = !seatOption;
    $('seat-action').textContent = seatOption==='stand'?(mode==='webcam'?'Step away':'Stand up'):seatOption==='sofa'?'Sit on sofa':'Sit at desk';
    $('navigation-hint').innerHTML = seated?'Drag to look around':'<span class="key-group"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span> Walk <span class="divider"></span> Drag to look';
  }
  function refreshSeat(){
    const option = nearestSeat();
    if (option !== seatOption) refreshUI();
  }
  function stand(){
    const pos=perspectiveCamera.position;
    const {x,y:z,w,d}=interiors.colliders.find(rect=>rect.id===(mode==='sofa'?'sofa':'chair'));
    // Find a free spot immediately alongside the seat, even if a nearby door is open.
    const offsets = mode==='chair' ? [[.5,-.01],[1.01,.5],[-.01,.5],[.5,1.01]] : [[.5,-.01],[1.01,.5],[.5,1.01],[-.01,.5]];
    const spots=[];
    for(const [u,v] of offsets){
      for(const slide of [0,.3,-.3,.5,-.5]){
        const px = x+w*u + (u>1?bodyRadius+.08:u<0?-bodyRadius-.08:slide*w*.5);
        const pz = z+d*v + (v>1?bodyRadius+.08:v<0?-bodyRadius-.08:slide*d*.5);
        spots.push([px,pz]);
      }
    }
    if(returnFloor) spots.push([returnFloor.x,returnFloor.z]);
    spots.push([views.entry.eye[0],views.entry.eye[2]]);
    const free=spots.find(([px,pz])=>clearAt(px,pz));
    if(!free){toast('The path beside this seat is blocked.');return false}
    pos.set(free[0],standingEye,free[1]);
    mode='walk'; perspectiveCamera.fov=fieldOfView;perspectiveCamera.updateProjectionMatrix();
    movedSincePreset=true;pitch=Math.min(.35,Math.max(-.25,pitch));direction();
    viewport.classList.remove('seated');returnFloor=null;refreshUI();return true;
  }
  function useSeat(){
    if(seatOption==='stand') stand();
    else if(seatOption) takeView(seatOption);
    canvas.focus({preventScroll:true});
  }
  function move(dt){
    if(fixedView()||$('guide').open) return;
    let forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    let right=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    if(!forward && !right) return;
    if((seatedView(mode)) && !stand())return;
    const scale=speed*dt/Math.hypot(forward,right);
    let dx=(forward*Math.sin(heading)+right*Math.cos(heading))*scale;
    let dz=(-forward*Math.cos(heading)+right*Math.sin(heading))*scale;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));
    dx/=steps;dz/=steps;
    const pos=perspectiveCamera.position, ox=pos.x,oz=pos.z;
    for(let i=0;i<steps;i++){
      if(clearAt(pos.x+dx,pos.z))pos.x+=dx;
      if(clearAt(pos.x,pos.z+dz))pos.z+=dz;
    }
    if(Math.abs(pos.x-ox)+Math.abs(pos.z-oz)>.0001){
      if(!movedSincePreset){
        if(mode==='yoga'){perspectiveCamera.fov=fieldOfView;perspectiveCamera.updateProjectionMatrix()}
        mode='walk';movedSincePreset=true;refreshUI();
      }
      miniDirty=true;refreshSeat();showDrivewayAction();invalidate();
    }
  }
  function aim(dx,dy){
    if(fixedView() || $('guide').open) return;
    heading += dx*.0035;
    pitch = THREE.MathUtils.clamp(pitch-dy*.0035,-1.34,1.34);
    direction();
  }
  function setLighting(on){
    night=on;architecture.setNight(on);interiors.setNight?.(on);
    $('day').setAttribute('aria-pressed',String(!on));$('night').setAttribute('aria-pressed',String(on));
    if(mode==='overhead')architecture.setOverhead(true);
    scene.background.set(on?'#454f49':'#e4e6dc');invalidate(true);
  }
  function toggleCabinets(){
    // Test the whole quarter-turn before changing either leaf.
    if(!fixedView()){
      const {x,z}=perspectiveCamera.position;
      for(let i=0;i<=32;i++){
        if(interiors.cabinetSegments(i/32).some(leaf=>squaredDistanceToSegment(x,z,leaf)<(bodyRadius+.07)**2)){
          toast('Step clear of the printer cabinet doors.');return;
        }
      }
    }
    cabinetsOpen=!cabinetsOpen;
    interiors.setCabinets(Number(cabinetsOpen));
    $('cabinets').setAttribute('aria-pressed',String(cabinetsOpen));
    $('cabinets').textContent=cabinetsOpen?'Close printer cabinets':'Open printer cabinets';
    invalidate(true);
  }
  $('cabinets').onclick=toggleCabinets;
  function updateDoorButton(state){
    state.button.querySelector('span').textContent=(state.target?'Close ':'Open ')+state.label;
    state.button.setAttribute('aria-pressed',String(Boolean(state.target)));
    if(state===doors.driveway){
      $('driveway-action').textContent=state.button.querySelector('span').textContent;
      $('driveway-action').setAttribute('aria-pressed',String(Boolean(state.target)));
    }
  }
  function toggleDoor(key='storage'){
    const state=doors[key];
    state.target=1-state.target;
    state.moving=true;updateDoorButton(state);requestFrame();
  }
  function animateDoors(dt){
    for(const [key,state] of Object.entries(doors)){
      if(!state.moving)continue;
      const door=architecture.doors[key];
      const start=state.fraction,step=dt*(key==='driveway' ? .38 : 1.3);
      const delta=THREE.MathUtils.clamp(state.target-start,-step,step);
      const steps=Math.max(1,Math.ceil(Math.abs(delta)/.01));
      for(let i=1;i<=steps;i++){
        const next=start+delta*i/steps, pos=perspectiveCamera.position;
        const blocked=!fixedView() && architecture.doorEdges(key,next).some(edge=>
          squaredDistanceToSegment(pos.x,pos.z,edge)<(bodyRadius+.065)**2);
        if(blocked){
          state.moving=false;state.target=1-state.target;updateDoorButton(state);
          toast('Step clear of the '+state.label+'.');break;
        }
        state.fraction=next;
      }
      door.set(state.fraction);miniDirty=true;invalidate(true);
      if(Math.abs(state.target-state.fraction)<.0001)state.moving=false;
    }
  }
  function drawMap(){
    const size=map.width, pad=12, s=(size-2*pad)/Math.max(roomW,planDepth);
    pen.clearRect(0,0,size,size);pen.save();pen.translate((size-roomW*s)/2,pad);pen.scale(s,s);
    pen.strokeStyle='#788471';pen.lineWidth=.31;pen.fillStyle='#eef0e6';pen.fillRect(0,0,roomW,roomD);pen.strokeRect(0,0,roomW,roomD);
    pen.fillStyle='#c9ccca';pen.fillRect(0,roomD,config.garage.width,config.garage.frontWallY-roomD);
    pen.strokeRect(0,roomD,config.garage.width,config.garage.frontWallY-roomD);
    const garage=config.garage;
    pen.fillStyle='#d9dcd5';pen.fillRect(0,garage.frontWallY,garage.width,garage.drivewayDepth);
    const doorWidth=garage.overheadOpening[0],jamb=(garage.width-doorWidth)/2;
    pen.strokeStyle='#d9dcd5';pen.lineWidth=.42;pen.beginPath();
    pen.moveTo(jamb,garage.frontWallY);pen.lineTo(jamb+doorWidth,garage.frontWallY);pen.stroke();
    const v=garage.vehicle;
    pen.fillStyle='#fafafa';pen.fillRect(v.centerX-v.width/2,v.centerY-v.length/2,v.width,v.length);
    pen.strokeStyle='#eef0e6';pen.lineWidth=.39;
    const entry = config.openings.entry;
    pen.beginPath();pen.moveTo(entry.start,roomD);pen.lineTo(entry.end,roomD);pen.stroke();
    pen.fillStyle='#d2d8ca';
    for(const r of interiors.colliders){
      pen.save();pen.translate(r.x+r.w/2,r.y+r.d/2);pen.rotate(-(r.angle||0));
      pen.fillRect(-r.w/2,-r.d/2,r.w,r.d);pen.restore();
    }
    const [sx,sz,sw,sd]=layout.storage_clear;
    pen.fillStyle='#d1d1c9';pen.fillRect(sx,sz,sw,sd);
    pen.strokeStyle='#8a9684';pen.lineWidth=.17;
    const opening=config.openings.storage;
    pen.beginPath();pen.moveTo(sx,opening.start);pen.lineTo(sx,sz);
    pen.lineTo(sx+sw,sz);pen.lineTo(sx+sw,sz+sd);
    pen.lineTo(sx,sz+sd);pen.lineTo(sx,opening.end);pen.stroke();
    for(const [key,state] of Object.entries(doors)){
      pen.strokeStyle='#526b57';pen.lineWidth=.2;
      for(const seg of architecture.doorEdges(key,state.fraction)){
        pen.beginPath();pen.moveTo(...seg.a);pen.lineTo(...seg.b);pen.stroke();
      }
    }
    const {x,z}=perspectiveCamera.position;
    pen.translate(x,z);pen.rotate(heading);
    pen.fillStyle='#597a5d42';pen.beginPath();pen.moveTo(0,0);pen.arc(0,0,3.3,-Math.PI*.70,-Math.PI*.30);pen.closePath();pen.fill();
    pen.beginPath();pen.arc(0,0,.58,0,Math.PI*2);pen.fillStyle='#345b43';pen.fill();pen.lineWidth=.18;pen.strokeStyle='#fff';pen.stroke();pen.restore();
    miniDirty=false;lastMapHeading=heading;
  }
  function loop(now){
    framePending = false;
    const dt=Math.min(.075,Math.max(0,(now-lastTime)/1000));lastTime=now;
    move(dt);animateDoors(dt);
    if(!fixedView()&&(miniDirty||lastMapHeading!==heading))drawMap();
    if(needsRender){needsRender=false;renderer.render(scene,camera)}
    if(keys.size || Object.values(doors).some(state=>state.moving)) requestFrame();
  }
  const dock=document.querySelector('.dock');
  dock.addEventListener('wheel',event=>{
    if(event.ctrlKey || event.deltaX || !event.deltaY || dock.scrollWidth<=dock.clientWidth)return;
    const before=dock.scrollLeft;
    const unit=event.deltaMode===1?16:event.deltaMode===2?dock.clientWidth:1;
    dock.scrollLeft+=event.deltaY*unit;
    if(dock.scrollLeft!==before)event.preventDefault();
  },{passive:false});
  viewButtons.forEach(b=>b.addEventListener('click',()=>takeView(b.dataset.view)));
  function switchSleeper(opened) {
    if(opened && mode==='sofa')takeView('room');
    config.guest=opened;
    interiors.setGuest(opened);
    $('sofa').disabled=opened;
    if(mode==='walk' && !clearAt(perspectiveCamera.position.x,perspectiveCamera.position.z)){
      const [ax,az,aw,ad]=layout.family.aisle;
      const nextZ=THREE.MathUtils.clamp(perspectiveCamera.position.z,az+.8,az+ad-.8);
      if(clearAt(ax+aw/2,nextZ))perspectiveCamera.position.set(ax+aw/2,standingEye,nextZ);
      else takeView('entry');
      toast('Moved to the aisle to make room for the sleeper.');
    }
    const url=new URL(location.href);
    url.searchParams.set('room',opened?'guest':'day');
    if(night)url.searchParams.set('light','evening');else url.searchParams.delete('light');
    url.searchParams.delete('paint');url.searchParams.delete('wall');
    url.searchParams.set('view',mode==='walk'?'entry':mode);
    history.replaceState(null,'',url);
    miniDirty=true;refreshUI();invalidate(true);
  }
  $('use').onchange=()=>switchSleeper($('use').value==='guest');
  $('sofa').disabled=config.guest;
  $('day').onclick=()=>setLighting(false);$('night').onclick=()=>setLighting(true);for(const [key,state] of Object.entries(doors))state.button.onclick=event=>{
    toggleDoor(key);
    if(event.detail)canvas.focus({preventScroll:true});
  };
  $('driveway-action').onclick=()=>{toggleDoor('driveway');canvas.focus({preventScroll:true})};
  $('seat-action').onclick=useSeat;
  $('help').onclick=()=>{keys.clear();$('guide').showModal()};
  $('close-help').onclick=()=>$('guide').close();
  $('guide').addEventListener('click',event=>{if(event.target!==$('guide'))return;const rect=$('guide').getBoundingClientRect();if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)$('guide').close()});
  $('free-look').onclick=async()=>{
    $('guide').close();
    if(fixedView()) takeView('entry');
    try{
      if(!canvas.requestPointerLock)throw new Error('Free look unavailable');
      await canvas.requestPointerLock();
    }catch{toast('Drag inside the room to look around.')}
  };
  canvas.addEventListener('pointerdown',e=>{
    if(activePointer!==null||fixedView()||document.pointerLockElement===canvas||e.button!==0)return;
    canvas.focus({preventScroll:true});activePointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(activePointer?.id!==e.pointerId||document.pointerLockElement===canvas)return;
    aim(e.clientX-activePointer.x,e.clientY-activePointer.y);activePointer.x=e.clientX;activePointer.y=e.clientY;
  });
  const release=e=>{if(activePointer?.id===e.pointerId)activePointer=null};
  canvas.addEventListener('pointerup',release);canvas.addEventListener('lostpointercapture',release);
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)aim(e.movementX,e.movementY)});
  const walkCodes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
  window.addEventListener('keydown',e=>{
    if(e.target.closest?.('.dock, select')||$('guide').open||e.metaKey||e.ctrlKey||e.altKey||fixedView())return;
    if(walkCodes.has(e.code)){e.preventDefault();if(!keys.size)lastTime=performance.now();keys.add(e.code);requestFrame()}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  for(const b of document.querySelectorAll('[data-walk]')){
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);lastTime=performance.now();keys.add(b.dataset.walk);requestFrame()});
    for(const name of ['pointerup','lostpointercapture'])b.addEventListener(name,()=>keys.delete(b.dataset.walk));
  }
  window.addEventListener('blur',()=>keys.clear());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear();else invalidate();lastTime=performance.now()});
  new ResizeObserver(resize).observe(viewport);
  architecture.setDoor(0);
  setLighting(query.get('light')==='evening');
  const requestedView = new URLSearchParams(location.search).get('view');
  takeView(viewButtons.some(b => b.dataset.view === requestedView) ? (requestedView==='sofa' && config.guest?'room':requestedView) : 'entry');
  $('loading').hidden = true;
  window.walkthrough={
    scene,renderer,architecture,interiors,views,layout,config,get camera(){return camera},
    getState:()=>({mode,cabinetsOpen,position:camera.position.toArray(),heading,pitch,night,door:doors.storage.fraction,doorFraction:doors.storage.fraction,doorTarget:doors.storage.target,movingDoor:Boolean(doors.storage.moving),garageDoor:doors.entry.fraction,drivewayDoor:doors.driveway.fraction,views,fixtures:architecture.fixtures,colliders,bodyRadius}),
    setView:takeView,setNight:setLighting,toggleDoor,canStandAt:clearAt,
  };
  ready=true;invalidate(true);
}
init().catch(error=>{
  console.error(error);
  $('loading').textContent='Could not open the 3D room. Use the local launcher and a browser with WebGL enabled.';
});
