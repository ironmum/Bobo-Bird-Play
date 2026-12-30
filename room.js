window.createBoboRoom = function(T,scene) {
  const V=T.Vector3, PI=Math.PI;
  const targets=[];
  for(const light of scene.children){
    if(light.isHemisphereLight)light.intensity=1.56;
    if(light.isDirectionalLight&&light.position.z<0)light.intensity=1.98;
  }
  const sites={
    table:new V(0,0,0), floor:new V(-1,-3.35,6.8), perch:new V(-3.9,2.27,-2.94),
    food:new V(-1.5,0,1.06), bath:new V(4.58,.09,-.12),
    hand:new V(.44,1.02,1.76)
  };
  function canvasMap(w,h,paint) {
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    paint(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }
  const grain=canvasMap(1024,512,(g,w,h)=>{
    g.fillStyle='#efd6b8';g.fillRect(0,0,w,h);
    for(let i=0;i<1050;i++){
      const y=Math.random()*h;
      g.strokeStyle=i%2?'rgba(157,90,44,.034)':'rgba(255,255,230,.069)';
      g.lineWidth=.25+Math.random()*1.5;
      g.beginPath();g.moveTo(0,y);
      g.bezierCurveTo(360,y+9*Math.sin(y*.04),600,y+12*Math.sin(y*.033),w,y);
      g.stroke();
    }
    const grad=g.createLinearGradient(0,h,w,0);
    grad.addColorStop(0,'#fffce243');grad.addColorStop(.51,'#ffffff00');grad.addColorStop(1,'#87552815');
    g.fillStyle=grad;g.fillRect(0,0,w,h);
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const wood=new T.MeshStandardMaterial({map:grain,roughness:.83});
  const shade=canvasMap(128,128,g=>{
    const f=g.createRadialGradient(64,64,0,64,64,64);
    f.addColorStop(0,'#51281298');f.addColorStop(.58,'#51281248');f.addColorStop(1,'#51281200');
    g.fillStyle=f;g.fillRect(0,0,128,128);
  });
  const box=new T.BoxGeometry(), ball=new T.SphereGeometry(1,24,16);
  const tube=new T.CylinderGeometry(1,1,1,40);
  const plane=new T.PlaneGeometry();
  function part(geo,mat,x,y,z,w=1,h=1,d=1,parent=scene) {
    const o=new T.Mesh(geo,mat.isMaterial?mat:new T.MeshStandardMaterial({color:mat}));
    o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;
  }
  function shadow(x,y,z,w,d,strength=.54,parent=scene) {
    const o=part(plane,new T.MeshBasicMaterial({map:shade,transparent:true,opacity:strength,depthWrite:false}),
      x,y+.008,z,w,d,1,parent);
    o.rotation.x=-PI/2;
    return o;
  }
  function target(obj,kind) {obj.userData.kind=kind;targets.push(obj);return obj;}
  // Maple table, plaster, low skirting, plank floor and woven rug.
  const table=target(part(box,wood,0,-.155,-.32,15.6,.31,8.44),'table');
  part(box,0xc29266,0,-.43,-.32,15.05,.28,7.9);
  for(const x of [-5.86,5.86])for(const z of [-3.55,2.94]){
    part(tube,wood,x,-1.84,z,.23,3.04,.23);
    shadow(x,-3.35,z,1.4,1.4);
  }
  const floorMap=grain.clone();floorMap.repeat.set(3,11);
  const floor=target(part(box,new T.MeshStandardMaterial({color:0xd2b397,map:floorMap}),0,-3.46,3,42,.22,32),'floor');
  part(box,0xe9ddc9,0,4,-9.5,40,16,.2);
  part(box,0xffefd8,0,-3,-9.32,40,.72,.21);
  shadow(0,-3.35,.5,22,13,.73);
  const rug=target(part(tube,0xa6b7ab,0,-3.35,7,5.6,.035,2.82),'floor');
  const border=part(new T.TorusGeometry(1,.009,6,96),0xeee2cc,0,-3.32,7,5.32,2.64,1);
  border.rotation.x=PI/2;

  // Soft garden beyond the window, painted locally once for the distant view.
  const garden=canvasMap(768,512,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#b1d8e4');sky.addColorStop(.58,'#fffde8');sky.addColorStop(1,'#a2b295');
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    for(let i=0;i<700;i++){
      const x=Math.random()*w,y=h*(.65+.41*Math.random())-80*Math.sin(x*.012);
      g.globalAlpha=.1+Math.random()*.26;
      g.fillStyle=['#89ad95','#faf8ca','#b4c97e','#6c998b'][i%4];
      g.beginPath();g.arc(x,y,6+Math.random()*45,0,PI*2);g.fill();
    }
    g.globalAlpha=1;
    g.filter='blur(9px)';g.drawImage(g.canvas,0,0);
  });
  part(plane,new T.MeshBasicMaterial({map:garden}),-3.95,2,-9.29,10.3,7.4);
  for(const x of [-9.12,-5.7,-2.25,1.2])part(box,0xfff9e9,x,2,-9.12,.16,7.6,.28);
  for(const y of [-1.7,2.56,5.7])part(box,0xfffbea,-3.95,y,-9.08,10.6,.16,.37);
  part(box,wood,-3.95,-1.84,-8.82,11,.21,1.28);
  function plant(x,y,z,s) {
    const pot=new T.Group();scene.add(pot);
    pot.position.set(x,y,z);pot.scale.setScalar(s);
    part(new T.CylinderGeometry(.54,.42,.87,36),0xc97651,0,.435,0,1,1,1,pot);
    part(tube,0x68452b,0,.873,0,.5,.02,.5,pot);
    const leaves=new T.InstancedMesh(ball,new T.MeshStandardMaterial(),20);
    const temp=new T.Object3D();
    for(let i=0;i<20;i++) {
      const a=i*2.4, r=.17+.43*(i/20);
      temp.position.set(Math.cos(a)*r,1.88-r*1.15,Math.sin(a)*r);
      temp.rotation.set(0,-a,-r*2,'YXZ');
      temp.scale.set(.204,.83,.096);temp.updateMatrix();
      leaves.setMatrixAt(i,temp.matrix);
      leaves.setColorAt(i,new T.Color([0x64846a,0x91a765,0x537862,0xa6b87e][i%4]));
    }
    pot.add(leaves);shadow(x,y,z,s*2.12,s*1.85);
  }
  plant(-6.47,0,-2.54,1.06);
  plant(-2.7,-1.72,-8.73,.86);
  // Low cabinet and a framed, sunlit landscape.
  part(box,wood,5,-1.78,-7.49,7.45,3.08,2);
  for(let i=0;i<3;i++){
    part(box,0xe8cfaa,2.63+i*2.36,-1.74,-6.44,2.29,2.65,.1);
    part(ball,0xa87a47,2.63+i*2.36,-1,-6.34,.085,.085,.068);
  }
  plant(6.6,-.24,-7.38,1.39);
  for(let i=0;i<3;i++)part(box,[0x758e89,0xfdf3df,0xb77559][i],2.86,-.13+i*.213,-7.1,1.89,.21,1.12).rotation.y=.13*i;
  part(box,0xb2845f,4,2.68,-9.17,3.17,3.94,.18);
  part(box,0xfff5dc,4,2.68,-9.044,2.96,3.74,.09);
  part(new T.CircleGeometry(.74,48),0xe49564,4.27,3.19,-8.984);
  part(ball,0x87a397,3.94,1.99,-8.955,1.22,.46,.018).rotation.z=.16;

  // A rounded dowel with a weighted foot.
  const perch=new T.Group();scene.add(perch);
  perch.position.set(sites.perch.x,0,sites.perch.z);
  const oak=new T.MeshStandardMaterial({map:grain,color:0xceac88,roughness:.71});
  part(tube,wood,0,.092,0,.95,.184,.95,perch);
  part(tube,oak,0,1.12,0,.123,2,.123,perch);
  part(tube,0xd4a054,0,.244,0,.161,.19,.161,perch);
  part(tube,oak,0,2.104,0,.166,3.04,.166,perch).rotation.z=PI/2;
  for(const x of [-1.51,1.51])part(ball,oak,x,2.104,0,.158,.166,.166,perch);
  shadow(perch.position.x,0,perch.position.z,3.35,2.99);
  target(perch,'perch');

  function bowl(x,z,r,h,color,kind) {
    const points=[[0,.018],[.75,.018],[.86,.082],[.97,.68],[1,.89],[.992,.97],
      [.976,1],[.95,.985],[.933,.89],[.88,.46],[.79,.25],[.66,.172],[0,.172]];
    const geo=new T.LatheGeometry(points.map(([u,v])=>new T.Vector2(u*r,v*h)),64);
    const pottery=new T.MeshStandardMaterial({color,roughness:.47,side:T.DoubleSide});
    const dish=target(part(geo,pottery,x,0,z),kind);
    const rim=part(new T.TorusGeometry(r*.965,.026,10,64),0xfff1db,x,h-.011,z);
    rim.rotation.x=PI/2;
    shadow(x,0,z,r*3.21,r*2.98,.69);
    return dish;
  }
  const foodX=-3.36,foodZ=sites.food.z;
  bowl(foodX,foodZ,.92,.34,0xdc997b,'food');
  const seeds=new T.InstancedMesh(new T.SphereGeometry(1,9,6),new T.MeshStandardMaterial(),156);
  const temp=new T.Object3D();
  for(let j=0;j<156;j++){
    const angle=j*2.4, r=.744*Math.sqrt(((j*59)%156)/156);
    temp.position.set(foodX+Math.cos(angle)*r,.162+.117*(1-r)+j*.00052,foodZ+Math.sin(angle)*r);
    temp.rotation.set(Math.random()*.42,angle,.18);
    temp.scale.set(.044+Math.random()*.025,.042,.101);temp.updateMatrix();
    seeds.setMatrixAt(j,temp.matrix);
    seeds.setColorAt(j,new T.Color([0x955325,0xd9a044,0xffdf93,0xc28039,0xf5cd73][j%5]));
  }
  scene.add(seeds);target(seeds,'food');
  const {x:bx,z:bz}=sites.bath;
  // The studio bath, anchored to the table rather than to the walking bird.
  const pool=new T.Group();
  scene.add(pool);
  pool.position.copy(sites.bath);
  const water=window.boboWater(T,pool);
  water('bath',0,false);
  target(pool.children[0],'bath');
  shadow(bx,0,bz+.2,7.3,6.68,.55);


  // Outstretched index, curled fingers and a cuff entering from the right.
  const hand=new T.Group();scene.add(hand);target(hand,'hand');
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.77});
  const nail=new T.MeshStandardMaterial({color:0xf3c2ae,roughness:.51});
  // Parallel transported oval rings. Each section gives centre, radii and crease tint.
  function finger(rows){
    const curve=new T.CatmullRomCurve3(rows.map(([x,y,z])=>new V(x,y,z)));
    const profile=new T.CatmullRomCurve3(rows.map(([,,,a,b=a,c=1])=>new V(a,b,c)),false,'catmullrom',.36);
    const pts=[],colors=[],idx=[],n=16,steps=(rows.length-1)*3;
    const up=new V(0,1,0),color=new T.Color(0xe9af92);
    for(let i=0;i<=steps;i++){
      const t=i/steps,axis=curve.getTangent(t),centre=curve.getPoint(t);
      const side=new V().crossVectors(axis,up).normalize();
      up.crossVectors(side,axis);
      const {x:a,y:b,z:tint}=profile.getPoint(t);
      for(let j=0;j<n;j++){
        const angle=2*PI*j/n,k=i*n+j,l=i*n+(j+1)%n;
        const v=centre.clone().addScaledVector(up,a*Math.cos(angle)).addScaledVector(side,b*Math.sin(angle));
        pts.push(v.x,v.y,v.z);
        colors.push(color.r*tint,color.g*tint*tint,color.b*tint*tint);
        if(i<steps)idx.push(k,l,k+n,l,l+n,k+n);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    return part(geo,skin,0,0,0,1,1,1,hand);
  }
  // Keep the two perching pads at y=0 and the touch point at the fingertip.
  const index=[finger([[2.66,-.45,0,.32,.35],[1.94,-.246,0,.26,.27],[1.27,-.216,0,.212],
    [.91,-.224,0,.226,.225,.98],[.85,-.221,0,.217,.221,.91],[.76,-.22,0,.22],
    [.47,-.209,0,.209],[-.06,-.196,0,.196],[-.46,-.207,0,.207],[-.6,-.21,0,.21,.21,.92],
    [-.71,-.214,0,.203],[-1.03,-.229,.01,.174,.183],[-1.26,-.24,.02,.168,.18,.98],
    [-1.395,-.25,.02,.119,.135,.97],[-1.463,-.25,.02,0]]),
    part(ball,nail,-1.172,-.084,.061,.209,.036,.125,hand)];
  index[1].rotation.set(.25,0,.073);
  finger([[1.7,-.81,0,0],[1.92,-.794,0,.561,.358],[2.22,-.805,0,.762,.51],
    [2.63,-.827,0,.787,.575],[3.02,-.823,0,.69,.538],[3.54,-.8,.02,.61,.476]]);
  for(let i=0;i<3;i++){
    const y=-.605-i*.37,x=1.04+i*.184,r=.204-i*.013;
    finger([[2.42,y,-.09,r*1.22],[x+.42,y,-.133,r],[x+.11,y,-.121,r*1.04],
      [x-.065,y-.018,.036,r],[x-.056,y-.061,.279,r*.94,r,.94],
      [x+.115,y-.089,.444,r*.93],[x+.316,y-.087,.506,r*.84,r*.86,.94],
      [x+.576,y-.042,.49,r*.86],[x+.72,y+.01,.44,0]]);
    part(ball,nail,x+.516,y-.061,.49+r*.8,.152,.106,.029,hand).rotation.y=.09;
  }
  finger([[3.07,-.77,.23,.295],[2.74,-.682,.382,.388],[2.394,-.48,.54,.306],
    [2.166,-.361,.664,.24,.243,.94],[1.962,-.338,.726,.224],
    [1.765,-.402,.745,.218],[1.657,-.47,.736,.155],[1.596,-.49,.721,0]]);
  part(ball,nail,1.874,-.346,.935,.19,.138,.039,hand).rotation.set(-.21,.09,.24);
  const bent=finger([[2.54,-.37,0,.29],[1.78,-.18,-.01,.237],[1.29,-.176,.055,.225],
    [1.13,-.23,.28,.209],[1.24,-.312,.494,.195],[1.462,-.35,.57,.17],[1.626,-.365,.574,0]]);
  part(tube,0x789d98,5.61,-.78,.03,.78,5.11,.78,hand).rotation.z=1.59;
  part(tube,0x99b8ac,3.445,-.805,.036,.82,.454,.82,hand).rotation.z=1.59;
  // Hold a small painted wooden stylus in the same hand.
  const pen=new T.Group();hand.add(pen);
  function shaft(geo,mat,x){
    const o=part(geo,mat,x,-.55,.56,1,1,1,pen);
    o.rotation.z=PI/2;
  }
  shaft(new T.CylinderGeometry(.086,.086,3.82,20),0x448880,.84);
  shaft(new T.CylinderGeometry(.035,.086,.29,20),wood,-1.215);
  shaft(new T.CylinderGeometry(.089,.089,.09,20),0xeeb05b,-.974);
  part(ball,wood,-1.36,-.55,.56,.037,.037,.037,pen);
  const tip=new V(-1.397,-.55,.56);
  function tool(stick){
    for(const part of index)part.visible=!stick;
    bent.visible=pen.visible=stick;
  }
  hand.visible=false;
  return {sites,targets,seeds,water,hand,tool,tip,foodX};
};