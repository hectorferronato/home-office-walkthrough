// Furniture in feet. Each primary group fits the corresponding plan rectangle.
// The group origin is the centre of its footprint. Local Y is always height.
import { Reflector } from './vendor/Reflector.js';
import { furnishStudy } from './family.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

export function buildInteriors({scene, THREE: T, layout, config}) {
  const furniture = layout.furniture;
  const palette = config.materials || {};
  const root = new T.Group();
  root.name = 'Office, play and guest furnishings';
  scene.add(root);
  const colliders = [];
  const emissiveStrips = [];
  const geoCache = new Map();
  const material = (color, extra = {}) => new T.MeshStandardMaterial({color, roughness: 0.78, ...extra});
  const cache = (key, make) => {
    if (!geoCache.has(key)) geoCache.set(key, make());
    return geoCache.get(key);
  };
  function texture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  function rng(seed) {
    let n = seed;
    return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
  }
  const woodMap = texture(512, 256, (g,w,h) => {
    g.fillStyle=typeof palette.wood==='string'?palette.wood:'#ae8764'; g.fillRect(0,0,w,h);
    const random=rng(377);
    for (let i=0; i<680; i++) {
      const y=random()*h, phase=random()*6.28;
      g.strokeStyle=i%4 ? 'rgba(74,43,25,.10)' : 'rgba(252,222,174,.22)';
      g.lineWidth=.25+random()*.9;
      g.beginPath(); g.moveTo(0,y);
      for(let x=0;x<=w;x+=8) g.lineTo(x,y+Math.sin(x*.012+phase)*2+Math.sin(x*.022+phase)*1.2);
      g.stroke();
    }
  });
  const fabricMap=texture(128,128,(g,w,h)=>{
    g.fillStyle='#f4f1ed'; g.fillRect(0,0,w,h);
    const random=rng(388), data=g.getImageData(0,0,w,h);
    for(let i=0;i<w*h;i++) {
      const noise=Math.floor(random()*22)-11;
      for(let channel=0;channel<3;channel++) data.data[i*4+channel]+=noise;
    }
    g.putImageData(data,0,0);
  });
  fabricMap.wrapS=fabricMap.wrapT=T.RepeatWrapping;
  fabricMap.repeat.set(4,4);
  const colorValue=(key,fallback)=>typeof palette[key]==='string'?palette[key]:fallback;
  const oak=material('#ffffff',{map:woodMap}), darkOak=material('#9c7859',{map:woodMap});
  const ivory=material('#e8e4d7'), white=material('#f6f3eb'), black=material('#282a28');
  const slate=material('#383b39'), gray=material('#545654'), clay=material('#B87967',{map:fabricMap});
  const brass=material(colorValue('brass','#b49861'),{metalness:.52,roughness:.42}), steel=material('#444a49',{metalness:.38,roughness:.42});
  const sage=material('#83907d',{map:fabricMap}), linen=material('#d7c6a9',{map:fabricMap});
  const chairUpholstery=material(colorValue('chair','#313332'),{roughness:.57,map:fabricMap}), chairSeams=material('#50524c');
  const glazed=material('#b5c1b9',{metalness:.38,roughness:.25});
  const shadowMap=texture(128,128,(g,w,h)=>{
    const grad=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    grad.addColorStop(0,'rgba(44,28,16,.68)'); grad.addColorStop(.5,'rgba(44,28,16,.42)');
    grad.addColorStop(1,'rgba(44,28,16,0)'); g.fillStyle=grad; g.fillRect(0,0,w,h);
  });
  const contactMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:.48,depthWrite:false});
  function group(name,parent=root) {
    const g=new T.Group(); g.name=name; parent.add(g); return g;
  }
  function furnitureGroup(key, baseWidth, baseDepth) {
    const [x,y,w,d]=furniture[key];
    const g=group(key);
    g.position.set(x+w/2,0,y+d/2); g.scale.set(w/baseWidth,1,d/baseDepth);
    colliders.push({x,y,w,d,id:key});
    return g;
  }
  function mesh(g,name,geometry,mat,x,y,z,cast=true) {
    const m=new T.Mesh(geometry,mat);
    m.name=name; m.position.set(x,y,z); m.receiveShadow=true; m.castShadow=cast;
    g.add(m); return m;
  }
  function box(g,name,x,y,z,w,h,d,mat,r=0) {
    const geom=cache(['b',w,h,d,r].join(','),()=>r
      ?new RoundedBoxGeometry(w,h,d,2,Math.min(r,w*.45,h*.45,d*.45))
      :new T.BoxGeometry(w,h,d));
    return mesh(g,name,geom,mat,x,y,z);
  }
  function cylinder(g,name,x,y,z,rt,rb,h,mat,n=18) {
    return mesh(g,name,cache(['c',rt,rb,h,n].join(','),()=>new T.CylinderGeometry(rt,rb,h,n)),mat,x,y,z);
  }
  function oval(g,name,x,y,z,rx,ry,rz,mat) {
    const m=mesh(g,name,cache('ball',()=>new T.SphereGeometry(1,16,10)),mat,x,y,z);
    m.scale.set(rx,ry,rz); return m;
  }
  function rod(g,name,a,b,r,mat) {
    const start=new T.Vector3(...a),end=new T.Vector3(...b),v=end.clone().sub(start);
    const mid=start.clone().add(end).multiplyScalar(.5);
    const m=cylinder(g,name,mid.x,mid.y,mid.z,r,r,v.length(),mat,10);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    return m;
  }
  function panel(g,name,x,y,z,w,h,mat,angle=0) {
    const p=mesh(g,name,cache('plane',()=>new T.PlaneGeometry(1,1)),mat,x,y,z,false);
    p.scale.set(w,h,1); p.rotation.y=angle; return p;
  }
  function shadow(g,width,depth,height=.023) {
    const p=panel(g,'Contact shadow',0,height,0,width,depth,contactMat);
    p.rotation.x=-Math.PI/2; p.renderOrder=2;
  }
  const screen=texture(640,360,(g,w,h)=>{
    const random=rng(377);
    const sky=g.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#8dabb7');sky.addColorStop(.5,'#e0d4b5');sky.addColorStop(1,'#778d91');
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    for(const [i,tone] of ['#919e9f','#677f7c','#475f57'].entries()){
      g.fillStyle=tone;g.beginPath();g.moveTo(0,h*.61);
      for(let x=0;x<=w;x+=2)g.lineTo(x,h*(.34+i*.08)+16*Math.sin(.011*x+i*.8)+6*Math.sin(.024*x+2*i)-random()*(i+1)*1.25);
      g.lineTo(w,h*.61);g.lineTo(0,h*.61);g.fill();
    }
    for(let i=0;i<200;i++){
      g.fillStyle=random()>.55?'rgba(255,244,211,.30)':'rgba(70,93,91,.24)';
      g.fillRect(random()*w,h*(.61+random()*.39),6+random()*40,.7+random()*1.8);
    }
  });
  const screenMat=material('#ffffff',{map:screen,emissiveMap:screen,emissive:'#ffffff',emissiveIntensity:.26,roughness:.42});
  const face=group('Rear TV');face.position.fromArray(layout.family.tv_center);
  face.rotation.y=T.MathUtils.degToRad(layout.family.tv_swivel_degrees);
  const [tvX,tvH,tvZ]=layout.family.tv_center;
  box(root,'TV wall bracket',tvX,tvH,.06,.68,.58,.1,black,.025);
  rod(root,'Articulated TV mount',[tvX-.13,tvH,.10],[tvX+.06,tvH,tvZ-.09],.07,steel);
  box(face,'TV frame',0,0,-.078,4.50,2.52,.15,black,.049);
  panel(face,'TV glass',0,0,0,4.42,2.44,screenMat);
  // One existing desk section, long axis front-to-back. The chair faces +X.
  const desk=furnitureGroup('desk',24.5/12,4.5);
  desk.position.y=layout.office.work_height-2.5;
  const deskWhite=material(colorValue('desk','#f4f2eb'));
  const taskBlack=material('#292d2c',{roughness:.42});
  box(desk,'54-inch desktop',0,2.456,0,24.5/12,.088,4.5,deskWhite,.035);
  for(const x of [-.85,.85])for(const z of [-2.08,2.08]){
    box(desk,'White steel leg',x,1.22,z,.095,2.42,.095,deskWhite,.013);
    box(desk,'Leveling glide',x,.042,z,.09,.054,.09,black,.01);
  }
  box(desk,'Soft desk pad',-.32,2.512,-.10,1.05,.021,2.04,slate,.017);
  box(desk,'Keyboard',-.32,2.563,.04,.51,.08,1.42,black,.029);
  for(let row=0;row<5;row++)for(let col=0;col<12;col++) {
    box(desk,'Key',-.535+row*.10,2.61,-.54+col*.106,.073,.018,.076,gray,.006);
  }
  oval(desk,'Mouse',-.28,2.562,-.85,.145,.092,.105,chairUpholstery);
  box(desk,'Monitor foot',.58,2.53,-.005,.53,.055,.67,steel,.016);
  box(desk,'Monitor stand',.64,2.86,-.005,.12,.65,.14,steel,.016);
  box(desk,'Monitor rear housing',.746,3.53,0,.118,1.37,2.78,black,.05);
  const desktopMat=material('#fff',{roughness:.39,map:texture(480,288,(g,w,h)=>{
    const grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#586a62');grad.addColorStop(1,'#253c43');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
    const tones=['#708076','#52685e','#3d5955','#344e4b'];
    tones.forEach((tone,i)=>{g.fillStyle=tone;g.beginPath();g.moveTo(0,139+i*29);
      g.bezierCurveTo(97,160+i*23,170,76+i*35,260,117+i*20);
      g.bezierCurveTo(350,157+i*26,434,69+i*25,480,85+i*24);g.lineTo(w,h);g.lineTo(0,h);g.fill();});
    g.fillStyle='rgba(239,241,228,.55)';g.fillRect(w*.43,h*.93,w*.14,2);
  })});
  panel(desk,'Monitor display',.679,3.53,0,2.70,1.29,desktopMat,-Math.PI/2);
  box(desk,'Webcam',.746,4.27,0,.15,.14,.23,black,.034);
  oval(desk,'Webcam lens',.667,4.27,0,.018,.037,.037,glazed);
  const lampX=.48,lampZ=1.77;
  cylinder(desk,'Task light base',lampX,2.542,lampZ,.18,.20,.077,black);
  rod(desk,'Task light lower arm',[lampX,2.575,lampZ],[lampX+.02,3.05,lampZ+.13],.025,brass);
  rod(desk,'Task light upper arm',[lampX+.02,3.05,lampZ+.13],[lampX-.12,3.45,lampZ-.12],.022,brass);
  const taskShade=cylinder(desk,'Task shade',lampX-.12,3.40,lampZ-.14,.07,.14,.19,slate);
  taskShade.rotation.z=-.32;

  const webcam = new T.Object3D();
  webcam.name='Webcam optical center';
  webcam.position.fromArray(layout.office.webcam_offset);
  desk.add(webcam);

  const chairFootprint=furnitureGroup('chair',2,2);
  const chair=group('Executive chair facing storage',chairFootprint);chair.rotation.y=-Math.PI/2;
  shadow(chair,2.55,2.55,.06);
  cylinder(chair,'Pneumatic lift',0,.87,0,.105,.127,.88,steel);
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5,dx=Math.cos(a)*.84,dz=Math.sin(a)*.84;
    rod(chair,'Caster spoke',[0,.48,0],[dx,.27,dz],.058,steel);
    oval(chair,'Twin-wheel caster',dx,.15,dz,.103,.109,.122,black);
  }
  box(chair,'Padded seat',0,1.48,0,1.64,.35,1.63,chairUpholstery,.15);
  const back=box(chair,'High back',0,2.76,.674,1.60,2.56,.32,chairUpholstery,.15);
  back.rotation.x=.060;
  for(const h of [2.0,2.49,2.98,3.48]){
    const pos=.49+(h-2.70)*.06;
    box(chair,'Upholstered back bolster',0,h,pos,1.36,.44,.18,chairUpholstery,.081);
    box(chair,'Stitched channel',0,h-.20,pos-.06,1.20,.014,.018,chairSeams,.006);
  }
  for(const x of [-.89,.89]){
    rod(chair,'Arm support',[x*.87,1.40,.27],[x,2.06,.28],.061,steel);
    box(chair,'Padded armrest',x,2.10,-.03,.20,.15,.97,chairUpholstery,.065);
  }

  // The oval rug stays centered on the office chair.
  const officeRug=group('Oval office rug');
  officeRug.position.set(furniture.chair[0]+.9167,.015,furniture.chair[1]-.1875);
  const officeWeave=texture(512,512,(g,w,h)=>{
    g.fillStyle='#b7a182';g.fillRect(0,0,w,h);
    for(let k=0;k<64;k++){g.strokeStyle=k%5===0?'#a98f72':'#c5b193';g.lineWidth=k%5===0?1.3:.75;
      g.beginPath();g.ellipse(w/2,h/2,(k+1)*4,(k+1)*4,0,0,Math.PI*2);g.stroke();}
    g.strokeStyle='#7f7161';g.lineWidth=5;g.beginPath();g.arc(w/2,h/2,251,0,Math.PI*2);g.stroke();
  });
  const rugDisc=mesh(officeRug,'Oval woven face',new T.CircleGeometry(1,84),material('#fff',{map:officeWeave}),0,.025,0,false);
  rugDisc.rotation.x=-Math.PI/2;rugDisc.scale.set(74.25/24,64.5/24,1);

  // One continuous work level. The small offset at the desk end is a scribed joint.
  const {work_height: workHeight, shelf_width: towerWidth, shelf_tops: levels} = layout.office;
  const sideboard = furnitureGroup('sideboard', 4, 1.5);
  const cap = .125;
  box(sideboard, 'Closed laptop', 0, workHeight+.032, .02, 1.21, .065, .82, steel, .026);
  box(sideboard, 'Leather journal', .07, workHeight+.10, -.03, .58, .07, .44, darkOak, .022);

  const [, , cornerWidth, cornerDepth] = furniture.corner;
  const corner = furnitureGroup('corner', cornerWidth, cornerDepth);
  box(corner, 'Oak corner infill', 0, workHeight-cap/2, 0, cornerWidth, cap, cornerDepth, oak, .007);
  box(corner,'Slender corner leg',cornerWidth/2-.10,(workHeight-cap)/2,-cornerDepth/2+.12,
      .085,workHeight-cap,.085,steel,.01);
  box(corner, 'Wall cleat', 0, workHeight-.22, cornerDepth/2-.05,
      cornerWidth-.22, .18, .09, oak);

  const [, , shelfDepth, overall] = furniture.backdrop;
  const backdrop = furnitureGroup('backdrop', shelfDepth, overall);
  const panelWidth = overall - 2*towerWidth;
  const charcoal = material(colorValue('shiplap','#343638'), {roughness:.83,emissive:'#333537',emissiveIntensity:.52});
  // A soft bounce from the desk keeps the black chair legible against the panel.
  const bounceFill = new T.PointLight('#fff4e7',12,8,2);
  bounceFill.position.set(4.35,5.97,0);
  bounceFill.name='Desk bounce';
  backdrop.add(bounceFill);
  const recess = material(colorValue('shiplap','#343638'));
  const panelHeight = layout.office.panel_height;
  box(backdrop, 'Shiplap backing', -.445, panelHeight/2, 0, .11, panelHeight, panelWidth, recess);
  const strips = 14;
  const board = panelWidth / strips;
  for (let i=0; i<strips; i++) {
    const z = (i+.5)*board-panelWidth/2;
    box(backdrop, 'Vertical charcoal board', -.366, panelHeight/2, z, .052, panelHeight, board-.008, charcoal, .006);
  }
  const warmStrip = material('#ffdeb1',{emissive:'#ffb15c',emissiveIntensity:.7});
  emissiveStrips.push(warmStrip);
  const shelfWood = material('#f1cba0', {map:woodMap, emissive:'#5f3a1c',emissiveIntensity:.32});
  const shelfLights = [];
  const backLight = texture(256,256,(g,w,h)=>{
    const light = g.createRadialGradient(w/2,0,0,w/2,0,h*.96);
    light.addColorStop(0,'#ffbf75');
    light.addColorStop(.24,'#b97744');
    light.addColorStop(.62,'#543722');
    light.addColorStop(1,'#171615');
    g.fillStyle = light;
    g.fillRect(0,0,w,h);
  });
  const alcove = material(colorValue('shiplap','#343638'), {emissiveMap:backLight,emissive:'#ffdb9d',emissiveIntensity:.55});
  const left = (overall-towerWidth)/2;
  const right = -left;
  const shelfThickness = .088;
  const top = levels[levels.length-1];
  const join = furniture.sideboard[0];
  for (const z of [left,right]) {
    const tower = group(z===left ? 'Counter tower' : 'Lounge tower', backdrop);
    tower.position.z=z;
    const start = levels[0];
    const clearWidth = towerWidth-.135;
    box(tower, 'Cabinet back', -.393, (start+top)/2, 0, .12, top-start, towerWidth, recess);
    for (const side of [-1,1]) {
      box(tower, 'Charcoal stile', -.004, (start+top)/2, side*(towerWidth/2-.033),
          .986,top-start,.066,charcoal,.008);
    }
    // The left bottom shelf meets the oak sideboard cap at its back corner.
    const depth = z===left ? join : shelfDepth;
    box(tower,'Oak shelf sill',(depth-shelfDepth)/2,start-shelfThickness/2,0,depth,shelfThickness,towerWidth,shelfWood,.006);
    if (z===left) {
      // Continue the sill and its charcoal end up to the sideboard without overlapping its top.
      const returnLength=furniture.sideboard[1]-furniture.backdrop[1]-overall+towerWidth;
      const joinZ=(returnLength-towerWidth)/2;
      box(tower,'Scribed sill',join/2,start-shelfThickness/2,joinZ,shelfDepth-join,shelfThickness,returnLength,shelfWood,.003);
    }
    for(let i=1; i<levels.length; i++) {
      const h=levels[i], base=levels[i-1], space=h-shelfThickness-base;
      box(tower,'Oak display shelf',.015,h-shelfThickness/2,0,.94,shelfThickness,clearWidth,shelfWood,.007);
      panel(tower,'Warm light wash',-.331,base+space/2,0,clearWidth+.005,space,alcove,Math.PI/2);
      box(tower,'Recessed light',.25,h-shelfThickness-.008,0,.032,.015,clearWidth-.09,warmStrip);
      const bounce = new T.PointLight('#ffd399',.47,1.70,1.5);
      bounce.position.set(.235,h-shelfThickness-.21,0);
      bounce.name='Shelf accent';
      tower.add(bounce);
      shelfLights.push(bounce);
    }
  }
  function pottery(z, height, radius, finish, base=levels[2]) {
    const profile = [[0,0],[.58,0],[.67,.04],[.88,.19],[.99,.36],[1,.52],[.94,.64],
      [.76,.75],[.42,.85],[.3,.89],[.3,.97],[.32,1],[.235,1],[.235,.91],[.21,.89],[0,.87]];
    const points=profile.map(([r,h])=>new T.Vector2(radius*r,height*h));
    mesh(backdrop,'Hand-thrown bottle',new T.LatheGeometry(points,48),finish,.055,base,z);
  }
  pottery(left-.19,.74,.32,material('#eadbc3',{roughness:.56}));
  pottery(right+.19,.76,.32,material('#ad6340',{roughness:.82}));

  // Layered mountain print on the left of the webcam frame.
  const print = texture(384,480,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h*.42);
    sky.addColorStop(0,'#bba789'); sky.addColorStop(1,'#f1dcb8');
    g.fillStyle=sky; g.fillRect(0,0,w,h);
    const random=rng(66);
    const ridges=['#a49d8c','#7d8a8b','#577084','#425862','#2d4247','#213334'];
    ridges.forEach((color,i)=>{
      g.fillStyle=color;g.beginPath();g.moveTo(0,h);
      for(let x=0;x<=w;x++){
        const valley=Math.sin(x*.014+i*.75)*25+Math.sin(x*.034+i*2)*9;
        const y=h*(.33+i*.105)+valley-random()*(i<4?2:13)-Math.sin(i*1.42)*x*.08;
        g.lineTo(x,y);
      }
      g.lineTo(w,h);g.closePath();g.fill();
    });
  });
  const artZ=left-.21;
  box(backdrop,'Landscape frame',-.15,levels[1]+.544,artZ,.073,1.088,.93,oak,.01);
  box(backdrop,'Ivory mount',-.11,levels[1]+.544,artZ,.02,1.011,.856,ivory);
  panel(backdrop,'Blue Ridge landscape',-.098,levels[1]+.544,artZ,.686,.816,
        material('#ffffff',{map:print}),Math.PI/2);

  const canvasCover=material('#b29876',{map:fabricMap});
  const pageEdges=material('#e0d5bc');
  function stack(z,base) {
    for (let i=0;i<2;i++) {
      const h=base+i*.116, w=1.02-i*.13, m=i?canvasCover:ivory;
      box(backdrop,'Book pages',.02,h+.058,z,.53,.09,w-.04,pageEdges,.006);
      for(const dy of [.009,.107])box(backdrop,'Book cover',.01,h+dy,z,.57,.018,w,m,.007);
      box(backdrop,'Cloth spine',.29,h+.058,z,.034,.112,w,m,.014);
    }
  }
  stack(left-.165,levels[0]); stack(right+.185,levels[1]);
  const upperDisplay=levels[levels.length-2];
  stack(right+.14,upperDisplay);
  pottery(right+.14,.54,.26,material('#D8C9AF',{roughness:.64}),upperDisplay+.232);
  const bowlProfile=[[0,0],[.20,0],[.25,.035],[.39,.12],[.51,.32],[.52,.38],[.48,.39],[.45,.32],[.34,.15],[.20,.075],[0,.071]];
  mesh(backdrop,'Glazed stoneware bowl',new T.LatheGeometry(bowlProfile.map(([r,h])=>new T.Vector2(r,h)),48),
    material('#9EAF9E',{roughness:.31}),.005,upperDisplay,left);
  const knot = mesh(backdrop,'Ceramic knot',new T.TorusKnotGeometry(.141,.054,128,14,2,3),
                    material('#ecdec4',{roughness:.46}),.05,levels[0]+.478,left-.165);
  knot.rotation.set(.35,Math.PI/2,.3);
  const cameraZ=right+.185, cameraH=levels[1]+.234;
  const chrome=material('#b5ada1',{metalness:.22,roughness:.48});
  box(backdrop,'Camera body',.04,cameraH+.162,cameraZ,.24,.316,.64,black,.036);
  box(backdrop,'Silver top plate',.04,cameraH+.31,cameraZ,.25,.065,.642,chrome,.011);
  box(backdrop,'Viewfinder',.046,cameraH+.36,cameraZ,.194,.10,.181,chrome,.019);
  cylinder(backdrop,'Shutter dial',.045,cameraH+.36,cameraZ+.222,.05,.054,.04,chrome);
  const lensGlass=material('#263640',{metalness:.44,roughness:.12});
  for (const [x,r,len,m] of [[.165,.134,.09,chrome],[.245,.129,.16,black],[.326,.112,.025,chrome],[.34,.104,.022,black],[.353,.079,.012,lensGlass]]) {
    const lens=cylinder(backdrop,'Lens barrel',x,cameraH+.165,cameraZ,r,r,len,m,36);
    lens.rotation.z=Math.PI/2;
  }
  const covers=['#8e8467','#deceac','#b98355','#a0573a','#766d5d'];
  covers.forEach((color,i)=>{
    const h=[.746,.68,.62,.693,.645][i], z=right+.48-i*.135;
    box(backdrop,'Linen hardback',.085,levels[0]+h/2,z,.51,h,.131,material(color,{map:fabricMap}),.008);
    box(backdrop,'Spine foil',.342,levels[0]+.1,z,.006,.012,.095,brass);
  });
  const bookend=cylinder(backdrop,'Bronze bookend',.095,levels[0]+.176,right-.215,.209,.209,.32,steel,36);
  bookend.rotation.z=Math.PI/2;
  const whiteboard=layout.office.whiteboard;
  const boardGroup=group('Office whiteboard');
  boardGroup.position.set(whiteboard.center_x,whiteboard.center_height,layout.room[1]-.07);
  const aluminum=material('#919995',{metalness:.54,roughness:.34});
  const enamel=material('#F4F4ED',{roughness:.29});
  const bw=whiteboard.width,bh=whiteboard.height;
  box(boardGroup,'Anodized whiteboard frame',0,0,0,bw,bh,.072,aluminum,.025);
  box(boardGroup,'Dry-erase writing surface',0,0,-.040,bw-.075,bh-.075,.018,enamel,.012);
  const trayHeight=-bh/2+.02;
  box(boardGroup,'Marker tray',0,trayHeight,-.098,bw*.56,.032,.18,aluminum,.01);
  for(const [x,color] of [[-.38,'#3C5757'],[.13,'#2D3B51']]){
    rod(boardGroup,'Dry-erase marker',[x,trayHeight+.045,-.116],[x+.37,trayHeight+.045,-.116],.028,ivory);
    rod(boardGroup,'Marker cap',[x+.28,trayHeight+.045,-.116],[x+.39,trayHeight+.045,-.116],.032,material(color));
  }
  box(boardGroup,'Felt eraser',.74,trayHeight+.054,-.116,.26,.073,.105,slate,.015);
  for(const [x,y,finish] of [[-.40,.38,sage],[-.34,.37,brass]]){
    const magnet=cylinder(boardGroup,'Round magnet',x*bw,y*bh,-.067,.043,.043,.035,finish,20);
    magnet.rotation.x=Math.PI/2;
  }

  const mirror=group('Panoramic gym mirror');
  const {center_y,center_height,width:mirrorWidth,height:mirrorHeight,panels,seam_inches}=layout.family.gym_mirror;
  mirror.position.set(layout.room[0]-.06,center_height,center_y);
  mirror.rotation.y=Math.PI/2;
  const glassWidth=mirrorWidth-.04,glassHeight=mirrorHeight-.05;
  box(mirror,'Slim perimeter channel',0,0,0,mirrorWidth,mirrorHeight,.095,aluminum,.008);
  const glass=new Reflector(new T.PlaneGeometry(glassWidth,glassHeight),{
    color:'#bcbfbd',textureWidth:1024,textureHeight:1024,clipBias:.001,multisample:0
  });
  glass.name='Silvered mirror glass';glass.position.z=-.061;glass.rotation.y=Math.PI;
  mirror.add(glass);
  // Coplanar panels share one reflection pass. Only the two fine joints interrupt the glass.
  const joint=material('#566361',{roughness:.4});
  for(let i=1;i<panels;i++){
    const u=mirrorWidth*(i/panels-.5);
    const seam=box(mirror,'Panel joint',u,0,glass.position.z-.002,seam_inches/12,glassHeight,.002,joint);
    seam.castShadow=false;
  }
  // The mirror camera also draws the optional scale figure on layer 1.
  glass.camera.layers.enable(1);

  // Local X=-1 is the front of the cabinets and local Z=-6.75 meets the rear wall.
  // Representative tabletop equipment. Its footprint is illustrative pending product selection.
  const printer=group('Open frame filament printer');printer.position.set(.09,3.002,3.36);
  box(printer,'Printer base',0,.17,0,1.23,.33,1.47,slate,.055);
  box(printer,'Build plate',0,.39,-.02,.92,.052,1.04,black,.014);
  for(const z of [-.58,.58]) {
    box(printer,'Gantry rail',.15,1.02,z,.14,1.59,.106,black,.011);
    rod(printer,'Vertical lead screw',[.21,.36,z+.04],[.21,1.72,z+.04],.014,steel);
  }
  box(printer,'Gantry bridge',.15,1.81,0,.14,.134,1.25,black,.012);
  rod(printer,'Carriage rail',[.13,1.14,-.57],[.13,1.14,.57],.038,steel);
  box(printer,'Tool head',.028,1.07,-.01,.2,.25,.26,slate,.021);
  cylinder(printer,'Brass nozzle',.025,.912,-.01,.045,.018,.077,brass);
  cylinder(printer,'Part on build plate',-.06,.56,-.04,.14,.13,.29,clay);
  const reel=cylinder(printer,'Filament spool',.20,2.11,.08,.27,.27,.20,black,26);reel.rotation.z=Math.PI/2;
  const roll=cylinder(printer,'Filament',.20,2.11,.08,.242,.242,.23,clay,24);roll.rotation.z=Math.PI/2;
  const endcap=cylinder(printer,'Spool flange',.076,2.11,.08,.27,.27,.018,slate,26);endcap.rotation.z=Math.PI/2;
  rod(printer,'Spool holder',[.19,1.84,0],[.22,2.11,.08],.042,steel);

  const paper=group('Compact paper printer');paper.position.set(.15,3,-3.02);
  box(paper,'Paper printer',0,.32,0,1.12,.64,1.16,white,.073);
  box(paper,'Scanner lid',0,.67,0,1.12,.083,1.16,slate,.030);
  box(paper,'Output slot',-.564,.32,0,.018,.12,.83,black,.012);
  box(paper,'Paper tray',-.628,.242,0,.24,.031,.77,ivory,.009);
  // Merge repeated static trim pieces per furniture group and material. This preserves
  // movable/editable groups and keeps the detailed scene inexpensive to walk through.
  function batch(g) {
    g.updateWorldMatrix(true,true);
    const toLocal=new T.Matrix4().copy(g.matrixWorld).invert();
    const buckets=new Map();
    g.traverse(m=>{
      if(!m.isMesh || m.material.transparent)return;
      if(!buckets.has(m.material))buckets.set(m.material,[]);
      buckets.get(m.material).push(m);
    });
    buckets.forEach((meshes,mat)=>{
      if(meshes.length<2)return;
      const lengths={position:3,normal:3,uv:2};
      const arrays={position:[],normal:[],uv:[]};
      let vertexCount=0;
      for(const m of meshes){
        const geometry=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
        geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(toLocal,m.matrixWorld));
        for(const key of Object.keys(lengths))arrays[key].push(geometry.attributes[key].array);
        vertexCount+=geometry.attributes.position.count;
        geometry.dispose();
      }
      const merged=new T.BufferGeometry();
      for(const [key,size] of Object.entries(lengths)){
        const buffer=new Float32Array(vertexCount*size);
        let offset=0;for(const part of arrays[key]){buffer.set(part,offset);offset+=part.length;}
        merged.setAttribute(key,new T.BufferAttribute(buffer,size));
      }
      meshes.forEach(m=>m.removeFromParent());
      const m=mesh(g,meshes[0].name+' details',merged,mat,0,0,0);
      m.castShadow=meshes.some(v=>v.castShadow);
    });
  }
  const endBay=layout.family.ender_bay;
  const returnStart=endBay[0]+endBay[2],returnEnd=furniture.corner[0];
  const returnW=returnEnd-returnStart,returnX=(returnEnd+returnStart)/2;
  // A rear ledger supports the span across the open knee space under the whiteboard.
  box(root,'Return wall ledger',returnX,workHeight-cap-.09,layout.room[1]-.095,returnW,.18,.14,oak,.008);
  box(root,'Return worktop',returnX,workHeight-cap/2,layout.room[1]-.75,returnW,cap,1.5,oak,.008);
  box(root,'Oak desk extension',furniture.desk[0]+furniture.desk[2]+.25,2.456,furniture.desk[1]+1.25,.5,.088,2.5,oak,.015);
  colliders.push({id:'desk extension',x:furniture.desk[0]+furniture.desk[2],y:furniture.desk[1],w:.5,d:2.5});
  const hide=texture(256,256,(g,w,h)=>{
    const random=rng(221);g.fillStyle='#F7F1E9';g.fillRect(0,0,w,h);
    for(let i=0;i<9000;i++){
      const x=random()*w,y=random()*h;
      g.strokeStyle=i%3?'rgba(91,65,45,.14)':'rgba(255,255,248,.43)';
      g.lineWidth=.65;g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+.5,y+1.6,x+2.3,y+.5);g.stroke();
    }
  });
  hide.wrapS=hide.wrapT=T.RepeatWrapping;hide.repeat.set(3,3);
  const upholstery=material(palette.sofa,{map:hide,bumpMap:hide,bumpScale:.006,roughness:.69});
  const {setGuest,setCabinets,cabinetSegments}=furnishStudy({T,root,group,box,rod,oval,cylinder,material,oak,slate,ivory,white,black,steel,brass,sage,clay,linen,upholstery,printer,paper,colliders,study:layout.family,palette,fabricMap,texture,rng,panel,shadow,cabinetFinish:layout.office.cabinet_finish});
  for(const child of root.children.slice())if(child.isGroup && !child.userData.keepParts)batch(child);
  setGuest(config.guest);
  return {
    colliders, webcam, setGuest, setCabinets, cabinetSegments,
    setCutaway(on){glass.visible=!on},
    setNight(on) {
      emissiveStrips.forEach(s=>s.emissiveIntensity=on?1.24:.70);
      alcove.emissiveIntensity=on ? .68 : .49;
      shelfLights.forEach(light=>light.intensity=on ? .59 : .42);
      bounceFill.intensity=on ? 5 : 12;
      charcoal.emissiveIntensity=on ? .32 : .52;
    }
  };
}
