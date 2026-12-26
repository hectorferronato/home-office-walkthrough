import * as T from './vendor/three.module.js';

function epoxy() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#888a8c';ctx.fillRect(0,0,512,512);
  let seed=147;
  const random=()=>(seed=(1664525*seed+1013904223)>>>0)/4294967296;
  const colors=['#494b4e','#6c6d71','#c3c4c2','#aaabad','#ecebe7'];
  for(let i=0;i<9400;i++){
    const x=random()*512,y=random()*512,size=.4+random()*2.4;
    ctx.fillStyle=colors[Math.floor(random()*colors.length)];
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+size,y-.45*size);
    ctx.lineTo(x+1.45*size,y+.38*size);ctx.lineTo(x+.25*size,y+size);ctx.fill();
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  return map;
}

// Each section gives distance along the car, half-width, shoulder height and crown height.
function crossover(spec) {
  const car=new T.Group();car.name='White electric crossover';
  const paint=new T.MeshPhysicalMaterial({color:'#f9f8f4',metalness:.34,roughness:.22,clearcoat:1,side:T.DoubleSide});
  const glass=new T.MeshPhysicalMaterial({color:'#28363d',metalness:.47,roughness:.16,clearcoat:1,side:T.DoubleSide});
  const rubber=new T.MeshStandardMaterial({color:'#161719',roughness:.9});
  const trim=new T.MeshStandardMaterial({color:'#272a2e',metalness:.45,roughness:.38,side:T.DoubleSide});
  const alloy=new T.MeshStandardMaterial({color:'#b2b6b7',metalness:.78,roughness:.27});
  const lamp=color=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.46,roughness:.18});
  function part(name,geo,material,x=0,y=0,z=0){
    const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.position.set(x,y,z);
    mesh.castShadow=true;mesh.receiveShadow=true;car.add(mesh);return mesh;
  }
  function stroke(points,r,material){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return part('Exterior detailing',new T.TubeGeometry(curve,Math.max(8,points.length*3),r,6,false),material);
  }
  function skin(name,rings,material){
    const pos=rings.flat(2),edges=rings[0].length,index=[];
    for(let j=1;j<rings.length;j++)for(let k=0;k<edges;k++){
      const a=(j-1)*edges+k,b=(j-1)*edges+(k+1)%edges;
      index.push(a,b,b+edges,a,b+edges,a+edges);
    }
    for(let i=1;i<edges-1;i++){const end=(rings.length-1)*edges;index.push(0,i+1,i,end,end+i,end+i+1);}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setIndex(index);geo.computeVertexNormals();part(name,geo,material);
  }
  const body=[[-7.87,2.18,1.77,2.18],[-7.53,2.79,2.20,2.52],[-6.5,3.04,2.65,2.79],[-4.8,3.16,2.85,3.07],[-2.6,3.14,3.04,3.28],[.7,3.15,3.18,3.35],[4.8,3.17,3.35,3.50],[6.85,3.03,3.30,3.49],[7.62,2.84,2.96,3.22],[7.87,2.45,2.65,2.96]];
  function section(z){
    const i=body.findIndex(row=>row[0]>=z);
    if(i<=0)return (i===0?body[0]:body.at(-1)).slice(1);
    const a=body[i-1],b=body[i],t=(z-a[0])/(b[0]-a[0]);
    return a.slice(1).map((v,k)=>T.MathUtils.lerp(v,b[k+1],t));
  }
  const wheels=[-4.91,4.53];
  function arch(z){
    const distance=Math.min(...wheels.map(w=>Math.abs(z-w)));
    return distance<1.22?1.12+Math.sqrt(1.22**2-distance**2):.76;
  }
  const sections=new Set(body.map(p=>p[0]));
  for(const w of wheels)for(let i=-16;i<=16;i++) sections.add(w+1.23*i/16);
  const rings=[...sections].sort((a,b)=>a-b).map(z=>{
    const [w,h,top]=section(z),bottom=arch(z);
    return [[-w*.91,bottom,z],[-w,bottom+.11,z],[-w,h,z],[-w*.84,top-.05,z],[0,top,z],[w*.84,top-.05,z],[w,h,z],[w,bottom+.11,z],[w*.91,bottom,z]];
  });
  skin('Pearl white bodywork',rings,paint);
  const cabin=[[-4.08,2.76,3.04,2.65,3.12],[-2.65,2.86,3.13,2.45,4.1],[-1.35,2.89,3.18,2.26,4.92],[.03,2.92,3.21,2.20,5.24],[1.75,2.91,3.26,2.17,5.27],[3.6,2.87,3.33,2.04,5.00],[5.15,2.78,3.38,2.03,4.48],[6.78,2.57,3.39,2.29,3.55]];
  skin('Tinted panoramic glazing',cabin.map(([z,w,h,topW,top])=>[[-w,h,z],[-topW,top-.12,z],[0,top+.055,z],[topW,top-.12,z],[w,h,z]]),glass);
  function headlamp(side){
    // Inset a tapered lens along the hood shoulder, following its local elevation.
    const outline=[[1.39,-7.84],[2.15,-7.72],[2.63,-7.43],[2.69,-7.22],[2.38,-7.43],[1.53,-7.71]];
    const edge=outline.map(([x,z])=>{
      const [w,h,top]=section(z),u=x/w;
      const y=u<.84?top-.05*u/.84:T.MathUtils.lerp(top-.05,h,(u-.84)/.16);
      return [side*x,y+.025,z];
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(edge.flat(),3));
    geo.setIndex([0,1,5,1,4,5,1,2,4,2,3,4]);geo.computeVertexNormals();
    part('Smoked headlamp lens',geo,trim);
    stroke(edge.slice(0,4).map(([x,y,z])=>[x,y+.017,z]),.025,lamp('#ecf7ff'));
  }
  for(const side of [-1,1]){
    stroke(cabin.map(([z,,h,w,t])=>[side*w,t-.12,z]),.052,paint);
    stroke(cabin.map(([z,w,h])=>[side*w,h+.025,z]),.045,trim);
    for(const i of [3,5]){
      const [z,w,h,tw,t]=cabin[i];stroke([[side*w,h,z],[side*(w+tw)/2,(h+t)/2,z-.05],[side*tw,t-.12,z-.12]],.087,trim);
    }
    for(const z of [-.15,3.48]){
      stroke([[side*3.14,3.01,z],[side*3.15,3.01,z+.36]],.033,trim);
      stroke([[side*3.145,3,z+.44],[side*3.15,2.15,z+.48],[side*3.00,1.02,z+.32]],.014,trim);
    }
    const mirror=part('Folded-shell side mirror',new T.SphereGeometry(1,16,10),paint,side*3.22,3.58,-2.65);mirror.scale.set(.28,.14,.37);
    for(const z of wheels){
      const wheel=(name,radius,width,x,mat)=>{
        const mesh=part(name,new T.CylinderGeometry(radius,radius,width,48),mat,side*x,1.12,z);mesh.rotation.z=Math.PI/2;return mesh;
      };
      wheel('Tire',1.12,.60,2.79,rubber);wheel('Alloy rim',.80,.055,3.10,alloy);wheel('Wheel recess',.72,.06,3.14,trim);
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,spoke=part('Turbine spoke',new T.BoxGeometry(.045,.54,.093),alloy,side*3.18,1.12+.43*Math.cos(a),z+.43*Math.sin(a));spoke.rotation.x=a+.2;
      }
      wheel('Wheel center',.19,.055,3.18,alloy);
    }
    headlamp(side);
    stroke([[side*1.27,2.94,7.78],[side*2.50,2.99,7.67],[side*2.88,3.17,7.45]],.080,lamp('#ac1926'));
  }
  part('Front plate recess',new T.BoxGeometry(1.62,.49,.05),trim,0,1.63,-7.89);
  part('Blank front plate',new T.BoxGeometry(1.46,.38,.025),alloy,0,1.63,-7.923);
  stroke([[-2.20,1.22,-7.72],[-1.58,1.12,-7.88],[0,1.09,-7.91],[1.58,1.12,-7.88],[2.20,1.22,-7.72]],.105,trim);
  car.scale.set(spec.width/6.35,spec.height/5.33,spec.length/15.75);car.position.set(spec.centerX,0,spec.centerY);
  return car;
}

export function buildGarage({root,shell,lower,ceiling,config,D,H,wallT,entry,box,colliders}){
  const g=config.garage,W=g.width,back=D+wallT,front=g.frontWallY,depth=front-back;
  const material=(color,extra={})=>new T.MeshStandardMaterial({color,...extra});
  const black=material('#202124',{roughness:.9}), dark=material('#2a2c30'), rail=material('#898e92',{metalness:.58});
  const tile=epoxy();tile.repeat.set(W/4,depth/4);
  const floor=material('#ffffff',{map:tile,roughness:.36,metalness:.15});
  const slab=new T.Mesh(new T.PlaneGeometry(W,depth),floor);
  slab.name='Gray flake epoxy floor';slab.rotation.x=-Math.PI/2;slab.position.set(W/2,.002,back+depth/2);slab.receiveShadow=true;root.add(slab);
  function wall(name,x,z,w,d){
    box(shell,name,x,0,z,w,H,d,black);
    box(lower,name+' section',x,0,z,w,.73,d,dark);
    colliders.push({name,x,y:z,w,d});
  }
  wall('Left garage wall',-wallT,back,wallT,depth);
  wall('Service-side garage wall',W,back,wallT,depth);
  const [dw,dh]=g.overheadOpening,doorX=(W-dw)/2;
  wall('Driveway left jamb',-wallT,front,doorX+wallT,wallT);
  wall('Driveway right jamb',doorX+dw,front,W-doorX-dw+wallT,wallT);
  box(shell,'Driveway header',doorX,dh,front,dw,H-dh,wallT,black);
  const apron=material('#adb0ac',{roughness:.95});
  box(root,'Driveway apron',0,-.15,front,W,.15,g.drivewayDepth,apron);
  for(const z of [front+wallT,front+g.drivewayDepth/2]){
    box(root,'Concrete joint',0,.001,z,W,.002,.018,dark,false);
  }
  box(ceiling,'Black garage ceiling',0,H,back,W,.16,depth,black);
  for(const [x,w] of [[0,entry.start],[entry.end,W-entry.end]]){
    box(shell,'Black partition finish',x,0,back,w,H,.012,black);
  }
  box(shell,'Black header',entry.start,entry.height,back,entry.end-entry.start,H-entry.height,.012,black);
  // Roll the section joints up the vertical track, around its radius and under the ceiling.
  const trackZ=front-.095,radius=Math.min(1.15,H-dh-.25),bend=radius*Math.PI/2;
  function joint(distance){
    const rise=distance-dh;
    if(rise<=0)return new T.Vector3(0,distance,trackZ);
    const angle=Math.min(rise/radius,Math.PI/2);
    return new T.Vector3(0,dh+radius*Math.sin(angle),
      trackZ-radius*(1-Math.cos(angle))-Math.max(0,rise-bend));
  }
  const doorPaint=material(config.materials.door,{roughness:.62});
  const recessPaint=material('#dadbd6',{roughness:.7});
  const panelHeight=dh/4,panels=[];
  for(let i=0;i<4;i++){
    const panel=new T.Group();panel.name='Overhead section '+(i+1);shell.add(panel);
    box(panel,'Steel section',-dw/2,-.493,-.055,dw,.986,.11,doorPaint);
    for(let j=0;j<4;j++){
      const width=dw/4;
      box(panel,'Pressed panel face',-dw/2+j*width+.10,-.36,.052,width-.20,.72,.029,recessPaint);
      box(panel,'Inset field',-dw/2+j*width+.14,-.33,.080,width-.28,.66,.015,doorPaint);
    }
    panels.push(panel);
  }
  const travel=dh+bend;
  for(const x of [doorX-.055,doorX+dw+.055]){
    const path=[joint(0),joint(dh)];
    for(let i=1;i<=12;i++)path.push(joint(dh+bend*i/12));
    path.push(joint(travel+dh+.25));
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],length=a.distanceTo(b);
      const piece=new T.Mesh(new T.BoxGeometry(.065,length+.012,.07),rail);
      piece.position.lerpVectors(a,b,.5);piece.position.x=x;
      piece.rotation.x=Math.atan2(b.z-a.z,b.y-a.y);shell.add(piece);
    }
  }
  const sectionMarker=box(lower,'Overhead door at threshold',doorX,0,trackZ-.05,dw,.65,.10,doorPaint);
  const headClearance=config.navigation.standingEye+.65;
  function blockingSegment(f){
    if(f*travel>=headClearance)return null;
    return {a:[doorX,trackZ],b:[doorX+dw,trackZ]};
  }
  function set(f){
    const offset=f*travel;
    panels.forEach((panel,i)=>{
      const a=joint(offset+i*panelHeight),b=joint(offset+(i+1)*panelHeight);
      panel.position.lerpVectors(a,b,.5);panel.position.x=W/2;
      panel.rotation.x=Math.atan2(b.z-a.z,b.y-a.y);
      panel.scale.y=a.distanceTo(b);
    });
    sectionMarker.visible=Boolean(blockingSegment(f));
  }
  set(0);
  function sideOpening(name,center,width,leafCount){
    const start=center-width/2,leafWidth=width/leafCount;
    box(shell,name+' casing',W-.05,0,start-.12,.05,6.84,width+.24,doorPaint);
    box(shell,name+' reveal',W-.058,.016,start-.015,.014,6.67,width+.03,dark);
    for(let i=0;i<leafCount;i++){
      const z=start+i*leafWidth;
      box(shell,name+' leaf '+(i+1),W-.085,.035,z+.010,.034,6.62,leafWidth-.020,doorPaint);
      for(const [base,height] of [[.62,1.95],[3.18,2.92]]){
        box(shell,'Panel bevel',W-.098,base,z+.21,.016,height,leafWidth-.42,recessPaint);
        box(shell,'Painted raised panel',W-.11,base+.045,z+.255,.015,height-.09,leafWidth-.51,doorPaint);
      }
      const latchZ=leafCount===2 && i===0?z+leafWidth-.23:z+.23;
      box(shell,name+' pull',W-.22,3.04,latchZ-.06,.12,.07,.16,rail);
    }
  }
  sideOpening('Mechanical room',back+3.6,g.mechanicalDoorWidth,2);
  sideOpening('Foyer',back+10.23,2.66,1);
  const emit=material('#f5f2e7',{emissive:'#fff4dc',emissiveIntensity:2});
  for(const z of [back+4.3,front-4.2]){
    box(ceiling,'Garage strip housing',W/2-.17,H-.16,z-2,.34,.16,4,dark);
    box(ceiling,'Garage strip diffuser',W/2-.12,H-.18,z-1.94,.24,.035,3.88,emit,false);
    const light=new T.PointLight('#f9f4e8',45,14,2);light.position.set(W/2,H-.38,z);root.add(light);
  }
  const v=g.vehicle;root.add(crossover(v));
  colliders.push({name:'Parked crossover',x:v.centerX-v.width/2,y:v.centerY-v.length/2,w:v.width,d:v.length});
  colliders.push({name:'Crossover mirrors',x:v.centerX-v.mirrorWidth/2,y:v.centerY-v.length*.19,w:v.mirrorWidth,d:.72});
  return {segment:blockingSegment,set};
}
