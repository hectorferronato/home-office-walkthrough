// Three.js uses (plan X, height, plan Y). All dimensions here are in feet.
export function furnishStudy({T,root,group,box,rod,oval,cylinder,material,oak,slate,ivory,white,black,steel,brass,sage,clay,linen,upholstery,printer,paper,colliders,study,palette,fabricMap,texture,rng,panel,shadow,cabinetFinish}) {
  const obstacle=(id,[x,y,w,d])=>colliders.push({id,x,y,w,d});
  const block=(parent,name,[x,z,w,d],height,thick,mat,r=0)=>box(parent,name,x+w/2,height,z+d/2,w,thick,d,mat,r);
  const sofa=group('Sleeper sofa frame'), cushions=group('Everyday cushions'), bed=group('Pull-out mechanism and mattress');
  const [sx,back]=study.sleeper.back_center;
  const {width:w,depth_closed:d,depth_open:open,height:h,mattress_width:mw,mattress_length:ml,mattress_top:top}=
    Object.fromEntries(Object.entries(study.sleeper.inches).map(([key,value])=>[key,value/12]));
  for(const part of [sofa,cushions,bed])part.position.set(sx,0,back);
  // The back rail stays at z=0 in both states. The foot deploys toward the yard (-Z).
  const arm=(w-mw)/2-.045;
  const inside=w-2*arm;
  const welt=material('#946948',{roughness:.94});
  for(const x of [-1,1]){
    for(const z of [-d+.25,-.25])box(sofa,'Recessed oak foot',x*(w/2-.24),.14,z,.22,.28,.26,oak,.035);
    box(sofa,'Upholstered arm',x*(w-arm)/2,1.13,-d/2,arm,1.87,d,upholstery,.15);
    box(sofa,'Arm top seam',x*(w-arm)/2,2.01,-d/2,arm-.13,.075,d-.20,upholstery,.035);
  }
  box(sofa,'Upholstered low back',0,(h+.24)/2,-.20,w-.13,h-.24,.40,upholstery,.14);
  box(sofa,'Rear panel piping',0,h-.115,-.037,w-.38,.022,.019,welt,.006);
  box(sofa,'Rear center seam',0,(h+.35)/2,-.003,.017,h-.52,.009,welt);
  box(sofa,'Seat platform',0,.52,-d*.53,inside,.63,d*.87,upholstery,.09);
  for(const sign of [-1,1]){
    const x=sign*inside/4;
    box(cushions,'Box seat cushion',x,1.14,-d*.61,inside/2-.026,.57,d*.68,upholstery,.14);
    const backPad=box(cushions,'Loose caramel back cushion',x,h-.51,-.55,inside/2-.018,.99,.42,upholstery,.13);
    backPad.rotation.x=-.115;
  }
  const throwPillow=box(cushions,'Linen throw pillow',-inside*.33,1.77,-.95,.85,.84,.22,linen,.10);
  throwPillow.rotation.set(-.24,.12,-.15);
  const end=-open,head=end+ml,center=(end+head)/2;
  box(bed,'Pull-out steel frame',0,top-.56,center,mw+.06,.16,ml+.02,steel,.055);
  for(const sign of [-1,1]){
    const x=sign*(mw/2-.18);
    for(const z of [end+.4,center]){
      rod(bed,'Folding support',[x,.11,z+.18],[x,top-.57,z-.04],.045,steel);
      box(bed,'Support foot',x,.085,z+.17,.18,.09,.31,black,.035);
    }
  }
  box(bed,'Mattress and fitted sheet',0,top-.23,center,mw,.46,ml,ivory,.135);
  box(bed,'Ivory guest duvet',0,top+.048,end+ml*.39,mw+.035,.16,ml*.78,ivory,.075);
  const stitch=material('#DBD7C8',{roughness:.99});
  for(const fraction of [.24,.41,.58,.74])box(bed,'Quilt stitching',0,top+.13,end+ml*fraction,mw-.13,.01,.016,stitch,.004);
  box(bed,'Folded sage throw at foot',0,top+.145,end+ml*.11,mw+.045,.12,ml*.20,sage,.05);
  for(const sign of [-1,1])box(bed,'Guest pillow',sign*mw*.235,top+.13,head-.56,mw*.44,.25,.94,linen,.12);
  obstacle('sofa',[sx-w/2,back-d,w,d]);
  const extension={id:'sleeper extension',x:sx-mw/2,y:back-1,w:mw,d:.5};
  colliders.push(extension);

  const cross=study.crossover,[cx,cz,cd,cw]=cross.footprint,ch=cross.height;
  const tower=group('Freestanding dual-stack cable crossover');
  tower.position.set(cx+cd,0,cz+cw/2);
  tower.rotation.y=-Math.PI/2;
  const chrome=material('#b5bbba',{metalness:.46,roughness:.40});
  const cableLine=material('#929795',{metalness:.27,roughness:.45});
  for(const sign of [-1,1]){
    const x=sign*(cw/2-.28), zFront=cd*.56;
    box(tower,'Floor sled',x,.09,cd/2,.43,.18,cd,steel,.046);
    for(const z of [.18,cd-.17])box(tower,'Rubber foot cap',x,.105,z,.47,.20,.27,black,.036);
    box(tower,'Rear frame upright',x,ch/2,.30,.18,ch-.25,.20,steel,.024);
    box(tower,'Front adjustable upright',x,ch/2,zFront,.155,ch-.22,.15,chrome,.021);
    for(const off of [-.16,.16])rod(tower,'Weight-stack guide',[x+off,.23,.63],[x+off,ch-.40,.63],.028,chrome);
    for(let i=0;i<13;i++)box(tower,'Weight plate',x,.34+i*.105,.66,.55,.087,.61,slate,.024);
    for(let i=0;i<15;i++)cylinder(tower,'Selector pin hole',x,1.87+i*.275,zFront+.081,.022,.022,.014,black,12).rotation.x=Math.PI/2;
    box(tower,'Pulley carriage',x,4.88,zFront+.03,.31,.39,.31,steel,.036);
    for(const [y,z] of [[ch-.29,.66],[ch-.29,zFront],[4.89,zFront+.18]]){
      const wheel=cylinder(tower,'Sheave',x,y,z,.138,.138,.09,black,25);wheel.rotation.z=Math.PI/2;
      const hub=cylinder(tower,'Axle',x,y,z,.046,.046,.13,chrome,16);hub.rotation.z=Math.PI/2;
    }
    for(const [a,b] of [[[x,1.71,.54],[x,ch-.23,.54]],[[x,ch-.16,.66],[x,ch-.16,zFront]],[[x,ch-.29,zFront+.13],[x,4.88,zFront+.28]],[[x,4.88,zFront+.28],[x,4.10,zFront+.32]]])rod(tower,'Tension cable',a,b,.018,cableLine);
    for(const off of [-.17,.17])rod(tower,'Handle link',[x,4.10,zFront+.32],[x+off,3.76,zFront+.34],.027,chrome);
    rod(tower,'D-handle grip',[x-.17,3.76,zFront+.34],[x+.17,3.76,zFront+.34],.043,black);
    rod(tower,'Upper side brace',[x,ch-.22,.30],[x,ch-.22,zFront],.073,steel);
    // Feet and towers have independent collision footprints, leaving the bay accessible.
    obstacle('crossover side '+sign,[cx,cz+cw/2+x-.29,cd,.58]);
  }
  box(tower,'Overhead bridge',0,ch-.14,cd*.55,cw-.26,.23,.19,steel,.055);
  box(tower,'Rear stabilizer',0,.15,.24,cw-.25,.20,.20,steel,.033);
  obstacle('crossover base rail',[cx+cd-.36,cz,.23,cw]);

  const {center:[tx,tz],width:tw,length:tl,yaw_degrees}=study.treadmill;
  const angle=T.MathUtils.degToRad(yaw_degrees);
  const treadmill=group('Upright treadmill');
  treadmill.rotation.y=angle;
  treadmill.position.set(tx-Math.sin(angle)*tl/2,0,tz-Math.cos(angle)*tl/2);
  const deck=material('#323634'),belt=material('#222624',{roughness:.98});
  box(treadmill,'Deck',0,.31,tl/2,tw,.42,tl,deck,.10);
  box(treadmill,'Running belt',0,.533,tl*.55,tw-.32,.035,tl*.80,belt,.012);
  box(treadmill,'Motor cover',0,.57,tl*.115,tw-.06,.32,tl*.22,slate,.10);
  const consoleH=study.treadmill.console_height;
  for(const sign of [-1,1]){
    const x=sign*(tw/2-.14);
    box(treadmill,'Textured foot rail',x,.54,tl*.58,.12,.07,tl*.78,slate,.03);
    rod(treadmill,'Console upright',[x,.45,tl*.24],[x,consoleH-.66,tl*.10],.077,steel);
    rod(treadmill,'Side handrail',[x,consoleH-.66,tl*.10],[x,consoleH-.78,tl*.28],.071,black);
  }
  const dash=box(treadmill,'Raised console',0,consoleH-.35,tl*.10,tw-.22,.66,.17,slate,.07);dash.rotation.x=-.21;
  const display=box(treadmill,'Inset display',0,consoleH-.32,tl*.10+.095,.86,.35,.025,black,.02);display.rotation.x=-.21;
  rod(treadmill,'Cross grip',[-tw*.42,consoleH-.65,tl*.13],[tw*.42,consoleH-.65,tl*.13],.064,black);
  colliders.push({id:'treadmill',x:tx-tw/2,y:tz-tl/2,w:tw,d:tl,angle});
  block(root,'Crossover mat',cross.footprint,.022,.037,belt,.014);
  const [mx,mz,mwYoga,mdYoga]=study.yoga_mat;
  const yoga=material(palette.yoga,{roughness:.98,map:fabricMap});
  block(root,'Sage yoga mat',study.yoga_mat,.014,.026,yoga,.012);
  const yogaEdge=material('#647C6D',{roughness:.98});
  for(const offset of [.10,mdYoga-.13])
    block(root,'Yoga mat end rib',[mx+.06,mz+offset,mwYoga-.12,.026],.029,.004,yogaEdge);

  const weave=texture(256,256,(g,w,h)=>{
    const random=rng(127);
    g.fillStyle='#E4E1DB';g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=4){
      g.fillStyle=y%12?'#CCA': '#F4F0E9';g.globalAlpha=.27;g.fillRect(0,y,w,1.5);
      for(let x=0;x<w;x+=4){
        g.globalAlpha=.16+random()*.22;g.fillStyle=random()<.4?'#7F817D':'#FFFAEB';
        g.fillRect(x+(y%8)/4,y+random(),1.1,2.4);
      }
    }
    g.globalAlpha=1;
  });
  weave.wrapS=weave.wrapT=T.RepeatWrapping;
  weave.repeat.set(study.mat[2]/1.4,study.mat[3]/1.4);
  const rug=material(palette.rug,{map:weave,bumpMap:weave,bumpScale:.008,roughness:.97});
  block(root,'Slate-blue woven play rug',study.mat,.031,.058,rug,.025);
  const [rx,rz,rw,rd]=study.mat;
  const binding=material('#98AAB1',{map:fabricMap,roughness:1});
  for(const inset of [.12,.19]){
    for(const x of [rx+inset,rx+rw-inset])block(root,'Woven rug border',[x,rz+inset,.018,rd-2*inset],.062,.003,binding);
    for(const z of [rz+inset,rz+rd-inset])block(root,'Woven rug border',[rx+inset,z,rw-2*inset,.018],.062,.003,binding);
  }

  const fridge=group('Compact refrigerator');
  const {footprint:[fx,fz,fwFridge,fd],height:fridgeH}=study.mini_fridge;
  fridge.position.set(fx+fwFridge/2,0,fz+fd/2);
  const brushed=material('#a3a8a6',{metalness:.52,roughness:.39});
  box(fridge,'Dark cabinet',0,fridgeH/2,.04,fwFridge,fridgeH-.06,fd-.08,slate,.045);
  box(fridge,'Magnetic gasket',0,fridgeH/2+.06,-fd/2+.07,fwFridge-.035,fridgeH-.19,.08,black,.025);
  box(fridge,'Stainless refrigerator door',0,fridgeH/2+.065,-fd/2+.025,fwFridge-.02,fridgeH-.19,.12,brushed,.036);
  box(fridge,'Recessed finger pull',-fwFridge*.24,fridgeH-.21,-fd/2-.038,.59,.11,.025,black,.02);
  for(let i=0;i<4;i++)box(fridge,'Toe grille',0,.06+.032*i,-fd/2+.045,fwFridge-.24,.012,.035,black);
  obstacle('mini fridge',study.mini_fridge.footprint);

  const plant=group('Rubber plant between sofa and shelving');
  const {center:[plantX,plantZ],pot_diameter:diameter,height:plantH}=study.plant;
  plant.position.set(plantX,0,plantZ);
  const potH=diameter*1.17;
  cylinder(plant,'Stoneware planter',0,potH/2,0,diameter/2,diameter*.38,potH,ivory,40);
  cylinder(plant,'Planter rim',0,potH-.014,0,diameter*.515,diameter*.515,.065,linen,40);
  cylinder(plant,'Potting soil',0,potH+.013,0,diameter*.46,diameter*.46,.025,material('#44362a'),36);
  const stalk=material('#605b3d');
  const leaves=['#385c41','#4c7050','#597853','#66825b'].map(color=>material(color,{side:T.DoubleSide,roughness:.54}));
  const leafGeometry=new T.BufferGeometry();
  // An arched blade with a raised midrib and tapered tip.
  const points=[],uv=[],triangles=[];
  for(let i=0;i<=12;i++){
    const t=i/12,width=.21*Math.pow(Math.sin(Math.PI*t),.82),rise=.27*Math.sin(Math.PI*t)+.12*t;
    for(const side of [-1,0,1]){
      points.push(side*width,rise-(side?width*.35:0),t);uv.push((side+1)/2,t);
    }
    if(i){const k=i*3;triangles.push(k-3,k,k-2,k,k+1,k-2,k-2,k+1,k-1,k+1,k+2,k-1);}
  }
  leafGeometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  leafGeometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));leafGeometry.setIndex(triangles);leafGeometry.computeVertexNormals();
  const sprout=rng(61);
  for(let b=0;b<3;b++){
    const angle=b*2.1,tipX=.22*Math.sin(angle),tipZ=.22*Math.cos(angle);
    const base=[.08*Math.sin(angle),potH,.08*Math.cos(angle)],tip=[tipX,plantH-.26-b*.31,tipZ];
    rod(plant,'Lignified stem',base,tip,.018,stalk);
    for(let i=0;i<7;i++){
      const t=.25+i*.118,y=base[1]+(tip[1]-base[1])*t;
      const leaf=new T.Mesh(leafGeometry,leaves[(i+b)%leaves.length]);
      leaf.name='Rubber plant leaf';leaf.position.set(base[0]+(tipX-base[0])*t,y,base[2]+(tipZ-base[2])*t);
      leaf.rotation.y=angle+i*2.4;leaf.rotation.x=-.18-sprout()*.32;
      leaf.scale.setScalar(.51+.21*(1-t)+.10*sprout());leaf.castShadow=true;plant.add(leaf);
    }
  }
  obstacle('plant pot',[plantX-diameter/2,plantZ-diameter/2,diameter,diameter]);

  const gallery=group('Play area photo gallery');
  const frames=study.photo_frames,[fw,fh]=frames.outer_size;
  const loader=new T.TextureLoader();
  frames.centers_y.forEach((z,i)=>{
    const y=frames.center_height;
    box(gallery,'Oak picture frame',.046,y,z,.086,fh,fw,oak,.014);
    box(gallery,'Ivory photo mount',.093,y,z,.022,fh-.105,fw-.105,ivory);
    const photo=loader.load(new URL('./assets/'+frames.photos[i],import.meta.url).href);
    photo.colorSpace=T.SRGBColorSpace;photo.anisotropy=4;
    const print=new T.Mesh(new T.PlaneGeometry(fw-.34,fw-.34),material('#ffffff',{map:photo,roughness:.95}));
    print.name=frames.photos[i];print.position.set(.108,y+.06,z);print.rotation.y=Math.PI/2;gallery.add(print);
  });
  const sofaShadow=group('Shadow below sofa');sofaShadow.position.set(sx,0,back-d/2);
  shadow(sofaShadow,w+.5,d+.34,.066);
  const [px,pz,pd]=study.pouf;
  oval(root,'Knitted pouf',px,.62,pz,pd/2,.61,pd/2,linen);
  obstacle('pouf',[px-pd/2,pz-pd/2,pd,pd]);
  const [bx,bz,bw,bd]=study.toy;
  for(const y of [.10,1.35])block(root,'Oak toy cubby',study.toy,y,.10,oak);
  for(const x of [bx+.045,bx+bw/2,bx+bw-.045])box(root,'Cubby side',x,.72,bz+bd/2,.09,1.33,bd,oak);
  for(const [i,fraction] of [.25,.75].entries())box(root,'Toy storage bin',bx+bw*fraction,.49,bz+bd/2,bw*.43,.65,bd*.91,i?sage:linen,.05);
  obstacle('toy cubby',study.toy);
  const play=group('Loose toys on rug');
  play.position.set(study.train_center[0],0,study.train_center[1]);
  for(const radius of [.83,.95]){
    const track=new T.Mesh(new T.TorusGeometry(radius,.025,6,48),oak);
    track.name='Wooden train track';track.rotation.x=-Math.PI/2;track.scale.y=.70;track.position.y=.10;play.add(track);
  }
  for(const [i,angle] of [.36,.83,1.3].entries()){
    const car=box(play,'Toy train car',.89*Math.cos(angle),.18,.62*Math.sin(angle),.28,.16,.18,[clay,oak,sage][i],.025);
    car.rotation.y=-angle-Math.PI/2;
  }
  function setGuest(opened){
    bed.visible=opened;play.visible=!opened;cushions.visible=!opened;
    extension.y=opened?back-open:back-1;
    extension.d=opened?open-d:.5;
  }
  // Recess the Ender at the return-side junction. Keep the original display niches above.
  const enderBay=study.ender_bay, paperBay=study.paper_bay;
  obstacle('Ender return',enderBay);obstacle('paper printer base',paperBay);
  block(root,'Return counter above Ender',enderBay,2.438,.125,oak);
  for(const xx of [.065,enderBay[2]-.05])box(root,'Return end',xx,1.19,enderBay[1]+enderBay[3]/2,.085,2.36,enderBay[3],slate);
  block(root,'Printer plinth',enderBay,.11,.18,slate);
  // The displayed printer body follows the product-support envelope. Spool feeds from the side.
  for(const child of [...printer.children])if(/spool|filament$|flange/i.test(child.name))child.removeFromParent();
  function fit(g,name,center,size,rotation=0){
    root.add(g);g.name=name;g.position.set(0,0,0);g.rotation.set(0,rotation,0);g.scale.set(1,1,1);
    const bounds=new T.Box3().setFromObject(g),old=bounds.getSize(new T.Vector3());
    const ratio=new T.Vector3(...size).divide(old);
    g.scale.set(...(Math.abs(Math.sin(rotation))>.5?[ratio.z,ratio.y,ratio.x]:ratio.toArray()));
    const b=new T.Box3().setFromObject(g),mid=b.getCenter(new T.Vector3());
    g.position.set(center[0]-mid.x,center[1]-b.min.y,center[2]-mid.z);g.userData.keepParts=true;
  }
  fit(printer,'Creality Ender-3 V3 SE',[1.32,.21,17.40],[420/304.8,490/304.8,366/304.8],-Math.PI/2);
  const spool=cylinder(root,'Side-fed spool',.32,.60,17.52,.36,.36,.28,slate,32);spool.rotation.z=Math.PI/2;
  const [printerX,printerZ,pw,printerDepth]=paperBay;
  for(const zz of [printerZ+.04,printerZ+printerDepth-.04])box(root,'Printer bay side',pw/2,1.22,zz,pw,2.42,.08,slate);
  for(const h of [.11,1.08,2.419])block(root,'Paper printer shelf',[printerX,printerZ,pw-.10,printerDepth],h,.09,oak);
  const second=paper.clone();
  for(const [i,g] of [paper,second].entries())fit(g,'Paper printer '+(i+1),[.90,[.155,1.125][i],printerZ+printerDepth/2],[14/12,8.5/12,16/12],Math.PI);
  const front=material(cabinetFinish,{roughness:.55});
  block(root,'Paper cabinet toe kick',[printerX,printerZ,pw-.10,printerDepth],.103,.202,front);
  block(root,'Ender cabinet toe kick',[enderBay[0],enderBay[1]+.095,enderBay[2],enderBay[3]-.095],.102,.20,front);
  const doors=[];
  function cabinetDoor(name,x,z,width,closedYaw){
    const hinge=group(name);hinge.position.set(x,0,z);
    box(hinge,'Charcoal inset door',width/2,1.29,0,width,2.15,.058,front,.014);
    box(hinge,'Aged brass edge pull',width-.17,2.32,-.045,.22,.035,.042,brass,.008);
    hinge.rotation.y=closedYaw;doors.push({hinge,width,closedYaw});
  }
  cabinetDoor('Ender cabinet door',enderBay[0]+.12,enderBay[1]+.036,enderBay[2]-.24,0);
  cabinetDoor('Paper printer cabinet door',printerX+pw-.033,printerZ+.10,printerDepth-.20,-Math.PI/2);
  function cabinetSegments(fraction){
    return doors.map(({hinge,width,closedYaw})=>{
      const {x,z}=hinge.position,angle=closedYaw+fraction*Math.PI/2;
      return {a:[x,z],b:[x+width*Math.cos(angle),z-width*Math.sin(angle)]};
    });
  }
  function setCabinets(fraction){
    for(const {hinge,closedYaw} of doors)hinge.rotation.y=closedYaw+fraction*Math.PI/2;
  }
  return {setGuest,setCabinets,cabinetSegments};
}
