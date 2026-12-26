// Life-size artist's mannequin, in feet. Only the reflection camera sees layer 1.
export function buildMirrorFigure(T,eye,standingEye) {
  const figure=new T.Group();
  figure.name='Yoga mat scale figure';
  figure.rotation.y=Math.PI/2;
  const scale=(standingEye-.027)/(5.42-.027);
  figure.scale.setScalar(scale);
  figure.position.set(eye[0]-.17*scale,.027,eye[2]);
  const wood=new T.MeshStandardMaterial({color:'#BD9470',roughness:.49});
  const joint=new T.MeshStandardMaterial({color:'#80624D',roughness:.57});
  function body(name,geometry,finish){
    const m=new T.Mesh(geometry,finish);
    m.name=name;m.layers.set(1);figure.add(m);return m;
  }
  const sphere=new T.SphereGeometry(1,32,20);
  function ellipsoid(name,point,radii,finish=wood){
    const m=body(name,sphere,finish);
    m.position.set(...point);m.scale.set(...radii);return m;
  }
  // Turn a wood profile, then flatten its depth for head, pelvis and rib cage.
  function turned(name,sections,depth,forward=0){
    const profile=sections.map(([y,r])=>new T.Vector2(r,y));
    const m=body(name,new T.LatheGeometry(profile,48),wood);
    m.scale.z=depth;m.position.z=forward;
  }
  function limb(name,from,to,sections){
    const a=new T.Vector3(...from),b=new T.Vector3(...to);
    const axis=b.sub(a),length=axis.length();
    const profile=sections.map(([t,r])=>new T.Vector2(r,t*length));
    const m=body(name,new T.LatheGeometry(profile,28),wood);
    m.position.copy(a);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  }
  turned('Head',[[5.08,.02],[5.11,.14],[5.18,.20],[5.32,.27],[5.46,.30],[5.61,.29],[5.72,.24],[5.79,.13],[5.806,.015]],1.11,.025);
  ellipsoid('Neck swivel',[0,5.02,0],[.15,.19,.15],joint);
  turned('Rib cage',[[3.64,.28],[3.73,.36],[3.96,.42],[4.23,.52],[4.52,.60],[4.66,.63],[4.75,.57],[4.84,.39],[4.91,.18]],.59);
  ellipsoid('Waist swivel',[0,3.58,0],[.32,.22,.23],joint);
  turned('Pelvis',[[2.97,.22],[3.05,.40],[3.22,.45],[3.39,.42],[3.49,.32]],.73);
  for(const sign of [-1,1]){
    const hip=[sign*.30,3.02,0],knee=[sign*.40,1.61,.05],ankle=[sign*.45,.26,-.015];
    ellipsoid('Hip swivel',hip,[.19,.21,.19],joint);
    limb('Thigh',knee,hip,[[.03,.10],[.12,.145],[.42,.19],[.73,.235],[.89,.22],[.97,.15]]);
    ellipsoid('Knee swivel',knee,[.134,.14,.126],joint);
    limb('Calf',ankle,knee,[[.04,.08],[.16,.095],[.44,.125],[.70,.173],[.85,.152],[.97,.095]]);
    ellipsoid('Ankle swivel',ankle,[.093,.115,.095],joint);
    ellipsoid('Foot',[sign*.45,.136,.13],[.135,.134,.34]);
    const shoulder=[sign*.638,4.63,0],elbow=[sign*.81,3.79,.09],wrist=[sign*.83,3.14,.23];
    ellipsoid('Shoulder swivel',shoulder,[.18,.178,.17],joint);
    limb('Upper arm',elbow,shoulder,[[.04,.088],[.16,.105],[.54,.145],[.77,.155],[.95,.115]]);
    ellipsoid('Elbow swivel',elbow,[.106,.112,.108],joint);
    limb('Forearm',wrist,elbow,[[.04,.069],[.20,.077],[.64,.117],[.84,.12],[.98,.078]]);
    ellipsoid('Wrist swivel',wrist,[.074,.08,.072],joint);
    const hand=ellipsoid('Hand',[sign*.835,2.961,.25],[.083,.174,.107]);
    hand.rotation.x=-.13;
  }
  const swatch=document.createElement('canvas');swatch.width=swatch.height=96;
  const g=swatch.getContext('2d'),fade=g.createRadialGradient(48,48,0,48,48,47);
  fade.addColorStop(0,'rgba(32,29,23,.40)');fade.addColorStop(.43,'rgba(32,29,23,.20)');fade.addColorStop(1,'rgba(32,29,23,0)');
  g.fillStyle=fade;g.fillRect(0,0,96,96);
  const contact=new T.MeshBasicMaterial({map:new T.CanvasTexture(swatch),transparent:true,depthWrite:false});
  for(const sign of [-1,1]){
    const patch=body('Foot contact shadow',new T.PlaneGeometry(.42,.85),contact);
    patch.rotation.x=-Math.PI/2;patch.position.set(sign*.45,.004,.13);
  }
  figure.visible=false;
  return figure;
}
