(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const hint = document.querySelector('p');
  const T = window.THREE;
  if (!T) {
    hint.textContent = 'Three.js 加载失败，请检查网络后刷新。';
    return;
  }
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    hint.textContent = '无法启动 3D 显示，请启用 WebGL 后刷新。';
    return;
  }
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 30);
  camera.position.set(0, 1.02, 9);
  camera.lookAt(0, .12, 0);
  scene.add(new T.HemisphereLight(0xfffbf5, 0xffeddf, 1.68));
  function light(color, power, x, y, z) {
    const lamp = new T.DirectionalLight(color, power);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  light(0xfff9f2, 1.54, -4, 6, 4);
  light(0xe2f0ff, 2.25, 3, 3, -4);

  function group(parent, x = 0, y = 0, z = 0) {
    const part = new T.Group();
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }
  const sphere = new T.SphereGeometry(1, 24, 16);
  function oval(parent, color, x, y, z, w, h, d, geometry = sphere) {
    const material = color.isMaterial ? color : new T.MeshStandardMaterial({ color });
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  const V = T.Vector3, C = T.Color;
  const { sin, cos, PI, sqrt } = Math;
  const { smoothstep: smooth, lerp, clamp } = T.MathUtils;
  let seed = 14027;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // A batch of parametric patches shares one material and one draw call.
  function surface() {
    const xyz = [], rgb = [], uv = [], indices = [];
    function patch(cols, rows, sample, flip = false) {
      for (let j = 0; j <= rows; j++) {
        for (let i = 0; i <= cols; i++) {
          const u = i/cols, v = j/rows;
          const [p, color, s = u, t = v] = sample(u, v);
          const k = xyz.length/3;
          xyz.push(p.x,p.y,p.z);
          rgb.push(color.r,color.g,color.b);
          uv.push(s,t);
          if (!i || !j) continue;
          const a = k-cols-2, b = a+1, d = k-1;
          if (flip) indices.push(a,d,b, b,d,k);
          else indices.push(a,b,d, b,k,d);
        }
      }
    }
    function geometry() {
      const geo = new T.BufferGeometry();
      for (const [name, data, n] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]]) {
        geo.setAttribute(name, new T.Float32BufferAttribute(data,n));
      }
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }
    return {patch,geometry};
  }
  function mesh(parent, batch, options = {}) {
    const material = new T.MeshStandardMaterial({vertexColors:true,roughness:.86,...options});
    const part = new T.Mesh(batch.geometry(), material);
    parent.add(part);
    return part;
  }
  // Cubic sections with non-uniform spacing along the vertical axis.
  function profile(rows, y) {
    let i = 0;
    while (i < rows.length-2 && rows[i+1][0] < y) i++;
    const a = rows[Math.max(0,i-1)], b = rows[i], c = rows[i+1];
    const d = rows[Math.min(rows.length-1,i+2)];
    const span = c[0]-b[0], t = clamp((y-b[0])/span,0,1);
    return b.slice(1).map((x,j) => {
      const k = j+1;
      return lerp(x,c[k],t*t*(3-2*t)) + t*(1-t)*span*(
        (1-t)*(c[k]-a[k])/(c[0]-a[0]) - t*(d[k]-x)/(d[0]-b[0]));
    });
  }

  const bird = group(scene,-.115,-1.43,0);
  bird.rotation.y = -.86;
  const torso = group(bird);
  const trunk = new T.Bone();
  const neck = new T.Bone();
  // Take height out of the neck only. Facial details keep their proportions.
  const tuck = .165;
  neck.position.set(0,2.28-tuck*.5,.65);
  trunk.add(neck);
  const head = group(neck,0,-2.28-tuck*.5,-.65);

  // Baked fine feather vanes. The paired strokes diverge along each shaft,
  // sweeping back from the face, then down the breast and flanks.
  function featherMap() {
    const pad = document.createElement('canvas');
    pad.width = 2048;
    pad.height = 1536;
    const g = pad.getContext('2d');
    g.fillStyle = '#f8f8f8';
    g.fillRect(0,0,pad.width,pad.height);
    for (let row = -1; row < 84; row++) {
      for (let col = 0; col < 98; col++) {
        const x = (col + (row&1)*.5 + random()*.5)*2048/98;
        const y = (row+random()*.7)*19;
        const delta = (x-1024)/320;
        const sweep = sin(delta)*(.25+1.25*Math.exp(-Math.pow((y-155)/130,2)));
        const length = 26+random()*21;
        g.save();
        g.translate(x,y);
        g.rotate(-sweep + random()*.22-.11);
        const shade = random()*.044;
        for (let j = -7; j <= 7; j++) {
          const tip = length*(1-.043*Math.abs(j)) + random()*6;
          g.strokeStyle = random()<.35 ? 'rgba(255,255,255,.72)' :
            'rgba(75,65,60,'+(.033+shade*.5+random()*.048)+')';
          g.lineWidth = .55+random()*.6;
          g.beginPath();
          g.moveTo(j*.55,0);
          g.quadraticCurveTo(j*1.93,tip*.57,j*1.18,tip);
          g.stroke();
        }
        g.restore();
      }
    }
    const map = new T.CanvasTexture(pad);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  const plumage = featherMap();
  // Height, half width, front and back. One skin from rump to crown.
  const contours = [
    [.29,.005,-.21,-.22],[.315,.19,.04,-.56],[.38,.33,.28,-.83],
    [.52,.477,.53,-1.03],[.74,.593,.76,-.993],[1.05,.692,.962,-.79],
    [1.34,.745,1.095,-.56],[1.59,.718,1.17,-.362],
    [1.82,.65,1.18,-.153],[2.04,.592,1.171,.012],
    [2.31,.542,1.17,.128],[2.52,.503,1.193,.205],
    [2.74,.477,1.224,.277],[2.89,.451,1.24,.342],
    [3.015,.39,1.184,.43],[3.12,.284,1.075,.54],
    [3.18,.152,.956,.656],[3.2,.001,.81,.808]
  ];
  const body = surface();
  function skin(a,y) {
    const [width,front,back] = profile(contours,y);
    const f = cos(a), side = sin(a);
    const cheek = Math.exp(-(((y-2.62)/.2)**2 + ((f-.64)/.29)**2));
    const socket = Math.exp(-(((y-2.845)/.119)**2 + ((f-.555)/.275)**2));
    const relief = .027*cheek-.024*socket;
    const p = new V((width+relief)*side,y-tuck*smooth(y,1.83,2.55),(front+back)*.5+((front-back)*.5+relief)*f);
    const warm = smooth(y+.33*f,1.06,1.94);
    const color = new C(0xa2b8d1).lerp(new C(0xfffaf1),warm)
      .lerp(new C(0xffedc1),.64*smooth(y,2.86,3.2))
      .lerp(new C(0x899fba),smooth(-f,.15,.94)*(1-smooth(y,1.72,2.36)))
      .lerp(new C(0xbfae9e),socket*.79);
    // Soft ambient occlusion in the hollows at the chin and wing root.
    const edge = .76 - .8*(y-1.54)**2 - .54*Math.max(0,1.26-y);
    const fold = Math.exp(-(((p.z-edge)/.102)**2)) *
      smooth(Math.abs(side),.4,.7)*smooth(y,.6,1.19)*(1-smooth(y,1.78,2.04));
    color.multiplyScalar(1-.145*fold);
    const chin = Math.exp(-(((y-2.507)/.14)**2+((f-1)/.07)**2));
    color.multiplyScalar((1-.33*chin)*(.69+.31*smooth(y,.28,.81)));
    return [p,color,a/(2*PI)+.5,(y-.29)/2.91];
  }
  const sides=96,rings=100;
  body.patch(sides,rings,(u,v) => skin((2*u-1)*PI,.29+2.91*(.5-.5*cos(PI*v))));
  // A light fringe of short tapered tips softens the outer contours.
  for (let i = 0; i < 2150; i++) {
    const a = (random()*2-1)*PI, y = .42+random()*2.71;
    if (y>2.42 && cos(a)>.4) continue;
    const len = (.047+random()*.069)*(y>2.5?.52:1);
    const width = .005+random()*.018;
    const sweep = sin(a)*len*(y>2.56?2.5:.56);
    body.patch(1,2,(u,v) => {
      const theta = a + sweep*v + (u-.5)*width*(1-.95*v);
      const data = skin(theta,y-len*v);
      const r = -.005+.014*v;
      data[0].x += sin(theta)*r;
      data[0].z += cos(theta)*r;
      return data;
    },true);
  }
  const skinGeo = body.geometry();
  skinGeo.userData.fringeStart=(sides+1)*(rings+1);
  const pos = skinGeo.attributes.position;
  const weights = [], joints = [];
  for (let i=0; i<pos.count; i++) {
    const w = smooth(pos.getY(i),1.82,2.45);
    weights.push(1-w,w,0,0);
    joints.push(0,1,0,0);
  }
  skinGeo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  skinGeo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const skinMesh = new T.SkinnedMesh(skinGeo,new T.MeshStandardMaterial({
    map:plumage, vertexColors:true, roughness:.95
  }));
  // Bind in local space so breathing and the overall pose remain independent.
  skinMesh.add(trunk);
  skinMesh.bind(new T.Skeleton([trunk,neck]));
  torso.add(skinMesh);
  // Horizontal sections: height, half-width, outer arc and cutting edge.
  // The rounded culmen and the short, recurved tip have separate tangents.
  const bill = [
    [2.429,0,1.267,1.267],[2.44,.012,1.287,1.269],
    [2.47,.031,1.319,1.273],[2.505,.05,1.344,1.275],
    [2.536,.075,1.359,1.267],[2.552,.097,1.365,1.237],
    [2.59,.14,1.373,1.196],[2.652,.179,1.375,1.12],
    [2.72,.182,1.364,1.08],[2.783,.15,1.334,1.072],
    [2.834,.096,1.287,1.091],[2.859,.056,1.25,1.125],
    [2.874,0,1.175,1.175]
  ];
  const mandibles=surface();
  mandibles.patch(64,72,(u,v)=>{
    const a=(2*u-1)*PI,f=cos(a);
    const y=lerp(bill[0][0],bill[bill.length-1][0],.5-.5*cos(PI*v));
    const [width,outer,inner]=profile(bill,y);
    // Ease the back corners into the cheek, keeping the front width fixed.
    const seat=smooth(y,2.555,2.69)*(1-smooth(y,2.72,2.856));
    const z=lerp(inner,outer,(1+f)*.5)-.038*seat*(1-f*f);
    const rim=(1-smooth(f,-.97,-.61))*smooth(y,2.53,2.563)*(1-smooth(y,2.61,2.68));
    const c=new C(0xcba671).lerp(new C(0xf6dabc),smooth(y,2.458,2.532))
      .lerp(new C(0xf3b4ad),smooth(y,2.513,2.659))
      .lerp(new C(0xffddd1),smooth(y,2.717,2.884));
    c.multiplyScalar(.8+.2*smooth(f,-.5,.84)).lerp(new C(0x843f37),.83*rim);
    return [new V(width*sin(a),y,z),c];
  });
  mesh(head,mandibles,{roughness:.43});
  // A shallow lower cup tucks behind the upper cutting edge. Keep the
  // original hinge in head space so existing pecks open along the same arc.
  const jaw=group(head,0,2.606,1.137);
  const lower=surface();
  const cup=[
    [2.474,0,1.122],[2.486,.046,1.205],[2.507,.073,1.25],
    [2.532,.09,1.272],[2.55,.102,1.246],[2.594,.118,1.194],
    [2.642,.09,1.135],[2.669,0,1.12]
  ];
  lower.patch(48,42,(u,v)=>{
    const y=lerp(2.474,2.669,.5-.5*cos(PI*v)),a=(2*u-1)*PI;
    const [w,edge]=profile(cup,y);
    const z=lerp(1.12-.68*w,edge,.5+.5*cos(a));
    const line=smooth(y,2.532,2.55)*smooth(cos(a),.47,.94);
    const c=new C(0xedc7aa).lerp(new C(0x773d34),.93*line);
    return [new V(w*sin(a),y,z).sub(jaw.position),c];
  });
  mesh(jaw,lower,{roughness:.49});
  const eyes = [];
  const glass = new T.MeshStandardMaterial({color:0x0b080a,roughness:.24});
  const gleam = new T.MeshBasicMaterial({color:0xffffff});
  for (const side of [-1,1]) {
    const socket = group(head,side*.343,2.845,1.022);
    socket.scale.set(1.105,1.08,1);
    socket.rotation.y = side*.951;
    socket.rotation.x = -.055;
    oval(socket,0xbfae9d,0,0,-.005,.086,.092,.024);
    oval(socket,0x73635b,0,0,.006,.073,.08,.03);
    const pupil = group(socket,0,0,.023);
    oval(pupil,glass,0,0,0,.064,.071,.034);
    oval(pupil,gleam,-.02,.032,.029,.009,.008,.003);
    // Eyelids slide over the cornea, retaining a curved lash line.
    const lids = surface();
    for (const sign of [-1,1]) {
      lids.patch(24,8,(u,v) => {
        const a = PI*(u-.5), h = cos(a);
        return [new V(.084*sin(a),sign*h*.092*v,0),
          new C(0x897468).lerp(new C(0xe0ceba),smooth(v,0,.25))];
      }, sign<0);
    }
    const cover = mesh(socket,lids);
    const lid = cover.geometry.attributes.position;
    cover.frustumCulled = false;
    let last = -1;
    eyes.push(shut => {
      if (shut === last) return;
      last = shut;
      for (let i=0; i<lid.count; i++) {
        const sign = i < lid.count/2 ? -1 : 1;
        const u = (i%25)/24, v = (Math.floor(i/25)%9)/8;
        const h = sin(PI*u);
        const y = lerp(sign*.077, -.009*h, shut)*(1-v)+sign*.092*v;
        // Recess the outer lid into the socket as the eye opens.
        const z = .005+.059*h*sqrt(Math.max(0,1-(y/.094)**2))
          - .019*v**3 - .014*(1-shut)*(1-v);
        lid.setY(i,y*h);
        lid.setZ(i,z);
      }
      lid.needsUpdate = true;
      cover.geometry.computeVertexNormals();
    });
  }

  // Eight rectrices keep the original spread, length, pivot and tip colours.
  // Their vanes taper independently, with a shallow ridge along each shaft.
  const flight=surface();
  for(const side of [-1,1]) for(let j=0;j<4;j++){
    flight.patch(12,26,(s,t)=>{
      const a=2*s-1, v=1-(1-t)**1.35;
      const breadth=Math.pow(Math.max(.00001,1-v**5),.64);
      const width=(.099-.007*j)*breadth;
      const x=(.035+.068*j)*(1-.61*v)+a*width;
      const y=.632-(.55-.036*j)*v+.014*(1-a*a)*breadth-.006*a*breadth;
      const z=-.574-(1.12-.048*j)*v;
      const c=new C(0x7896af).lerp(new C(0x9bb8bf),smooth(v,.36,.75))
        .lerp(new C(0xe1dfd6),smooth(v,.67,.985));
      c.multiplyScalar(.825+.18*(1-a*a)+.052*Math.exp(-a*a*120)+.022*sin(j*7));
      return [new V(side*x,y,z),c,.485+.042*s+j*.071,.65-.41*v];
    },side<0);
  }
  const wings=window.makeFlightWings({T,torso,profile,surface,plumage});
  const tail=group(torso,0,.56,-.62);
  mesh(tail,flight,{map:plumage,roughness:skinMesh.material.roughness,side:T.DoubleSide})
    .position.copy(tail.position).negate();

  // Blend the rump into the moving tail with cubic sections. The first
  // two controls follow the torso and its tangent, the last two follow
  // the rectrices. Store the two contributions once, in their local spaces.
  function rump() {
    const coat=surface(), fixed=[], moving=[], rootNormals=[], weights=[], flex=[];
    const sections=new Map();
    function section(a){
      if(sections.has(a))return sections.get(a);
      const x=sin(a), y=cos(a), theta=PI-.84*x, h=.677+.349*y;
      const [p,colour,u,v]=skin(theta,h);
      const da=skin(theta+.001,h)[0].sub(skin(theta-.001,h)[0]).multiplyScalar(500);
      const dh=skin(theta,h+.001)[0].sub(skin(theta,h-.001)[0]).multiplyScalar(500);
      const normal=new V().crossVectors(da,dh).normalize();
      const ring=da.multiplyScalar(-.84*y).addScaledVector(dh,-.349*x);
      const tangent=new V().crossVectors(normal,ring).normalize();
      const first=p.clone().addScaledVector(normal,-.009);
      const second=p.clone().addScaledVector(tangent,.21).addScaledVector(normal,.026);
      // Close the underside along the sloping vanes, beneath the pale tips.
      const last=new V(.168*x,.258+.006*y+.033*x*x,-1.349+.027*x*x).sub(tail.position);
      const third=last.clone().add(new V(.073*x,.085+.051*y,.177));
      const data={first,second,third,last,normal,colour,u,v,x,y};
      sections.set(a,data);
      return data;
    }
    function sample(a,t,relief,shade){
      const r=section(a),q=1-t;
      // Paired soft feather tracts either side of the vent. They settle
      // against the belly as the tail rises, with no exposed inner surface.
      const under=smooth(-r.y,.43,.98);
      const down=under*smooth(t,.05,.32)*(1-smooth(t,.42,.78));
      const centre=Math.exp(-r.x*r.x*25);
      // Limit the space between feather sheets when viewed edge-on.
      relief+=down*(.016-.019*centre);
      flex.push(down*(.015+.006*centre));
      const b0=q*q*q,b1=3*q*q*t,b2=3*q*t*t,b3=t*t*t;
      const tip=b2+b3;
      const base=r.first.clone().multiplyScalar(b0).addScaledVector(r.second,b1)
        .addScaledVector(tail.position,tip).addScaledVector(r.normal,relief*(1-tip));
      const point=r.third.clone().multiplyScalar(b2).addScaledVector(r.last,b3)
        .addScaledVector(new V(r.x,r.y,-.47*r.y),relief*tip);
      fixed.push(base.x,base.y,base.z);
      moving.push(point.x,point.y,point.z);
      rootNormals.push(r.normal.x,r.normal.y,r.normal.z);
      weights.push(1-smooth(t,.07,.50));
      const c=r.colour.clone().lerp(new C(0x8ca7b6),smooth(t,.06,.82))
        .lerp(new C(0xb1c5c6),(.74-.43*under)*smooth(t,.65,1))
        .multiplyScalar(shade*(1+down*(.07-.12*centre)));
      return [base.add(point),c,r.u,r.v-.236*t];
    }
    coat.patch(80,32,(u,v)=>{
      const t=.972*v;
      return sample(2*PI*u,t,.012*smooth(t,.1,.45)*(1-smooth(t,.54,.87)),1);
    });
    // Overlapping upper, side and under-tail coverts. Each tip narrows
    // to a rounded point and lifts slightly clear of the next row.
    for(let row=0;row<3;row++){
      const count=23+4*row;
      for(let j=0;j<count;j++){
        const centre=2*PI*(j+.46*row)/count;
        const start=.445-.171*row;
        const length=.53+.068*sin(j*4.32+row*2.7);
        coat.patch(6,11,(u,v)=>{
          const w=2*u-1, a=centre+(.035*sin(centre*3)*v)
            +w*4.18/count*sqrt(Math.max(.0003,1-v**4));
          const t=start+v*length;
          const lift=lerp(-.008,.009+.005*row,smooth(v,0,.76))*(1-.84*smooth(t,.82,1))+
            .006*(1-w*w)*sin(PI*v)+.002*w*sin(PI*v);
          return sample(a,t,lift,1+(.038*sin(13.4*j+row)-.044*w*w+.04*v)*smooth(v,0,.6));
        });
      }
    }
    // Short overlapping down curves inward across the midline. Root and
    // tip share the same deforming surface as the longer undertail coverts.
    for(const side of [-1,1])for(let j=0;j<12;j++){
      const row=j%2, angle=.079+.108*Math.floor(j/2)+.048*row;
      coat.patch(6,9,(u,v)=>{
        const w=2*u-1;
        const a=PI+side*angle*(1-.33*v)+w*.092*sqrt(1-v**3);
        const t=.087+.112*row+v*(.298+.037*sin(j*5+side));
        const lift=lerp(-.005,.021-.004*row,smooth(v,0,.83))+.004*(1-w*w)*sin(PI*v);
        return sample(a,t,lift,1+.056*v-.04*w*w);
      });
    }
    const fan=mesh(torso,coat,{map:plumage,roughness:skinMesh.material.roughness});
    const geo=fan.geometry,{position,normal}=geo.attributes;
    const anchor=new Float32Array(fixed), free=new Float32Array(moving);
    const n=new V(),v=new V(),last=new T.Quaternion(0,0,0,0);
    function follow(){
      if(last.equals(tail.quaternion))return;
      last.copy(tail.quaternion);
      const raised=smooth(tail.rotation.x,.02,.78);
      for(let i=0;i<position.count;i++){
        v.fromArray(free,3*i).applyQuaternion(last).add(n.fromArray(anchor,3*i));
        if(flex[i])v.addScaledVector(n.fromArray(rootNormals,3*i),-raised*flex[i]);
        position.setXYZ(i,v.x,v.y,v.z);
      }
      position.needsUpdate=true;
      geo.computeVertexNormals();
      for(let i=0;i<normal.count;i++)if(weights[i]){
        v.fromBufferAttribute(normal,i).lerp(n.fromArray(rootNormals,3*i),weights[i]).normalize();
        normal.setXYZ(i,v.x,v.y,v.z);
      }
      geo.boundingSphere=null;
    }
    follow();
    return {followTail:follow,coverts:fan};
  }
  const {followTail,coverts}=rump();
  // Feathered hocks, tapered tarsi, two forward and two rear toes.
  const pelvis=group(torso), legs=[];
  let feet;
  function digit(points, radius, color, scales = 0) {
    const curve = new T.CatmullRomCurve3(points);
    const steps = scales ? 32 : 12;
    const frames = curve.computeFrenetFrames(steps,false);
    feet.patch(10,steps,(u,t) => {
      const i = Math.round(t*steps), a = u*PI*2;
      const ridge = sin(t*scales*PI*2);
      const r = radius(t)*(1+.057*ridge);
      const p = curve.getPointAt(t).addScaledVector(frames.normals[i],r*cos(a))
        .addScaledVector(frames.binormals[i],r*sin(a));
      return [p,new C(color).multiplyScalar(.97+.068*ridge)];
    });
  }
  for (const side of [-1,1]) {
    const hip=group(pelvis,side*.31,.60,.04);
    const ankle=group(hip,side*.106,-.356,-.13);
    const palm=group(ankle,side*.060,-.197,.227);
    const feathers=surface();
    feathers.patch(28,24,(u,v) => {
      const a = 2*PI*u;
      const r = .046+.113*sin(v*PI*.82);
      const c = new C(0x98aec3).lerp(new C(0xa2b8d1).multiplyScalar(.75),v);
      return [new V(side*(.429-.204*v)+r*sin(a),.181+.523*v,-.079+.206*v+r*1.12*cos(a)),
        c, u*.2,v*.21];
    });
    feet = surface();
    const base = new V(side*.476,.047,.137);
    digit([base,new V(side*.455,.12,.034),new V(side*.416,.269,-.102)],
      t=>.038+.012*t,0xe6ad9d,8);
    mesh(ankle,feet).position.set(-side*.416,-.244,.09);
    feet=surface();
    for (const [x,z] of [[.241,.335],[-.087,.399],[.202,-.216],[-.097,-.176]]) {
      const at = (t,h) => new V(base.x+side*x*t,h,base.z+z*t);
      digit([base,at(.33,.03),at(.68,.037),at(.89,.052),at(1,.049)],
        t=>.035-.009*t+.005*sin(t*PI*3),0xe7ae9e,10);
      digit([at(.98,.05),at(1.12,.055),at(1.23,.039),at(1.29,.002)],
        t=>.021*(1-t**1.48)+.0004,0xd3b499);
    }
    const toes=mesh(palm,feet);
    toes.geometry.translate(-base.x,-base.y,-base.z);
    // Use the underside of the toe pads, not their centreline, for contact.
    toes.geometry.computeBoundingBox();
    const standingY=.60-base.y-toes.geometry.boundingBox.min.y;
    hip.position.y=standingY;
    // Bend along the digit, carrying the keratin tip on the last phalanx.
    const shapes=[-2.25,-.35].map(curvature=>{
      const bent=toes.geometry.clone(), xyz=bent.attributes.position;
      for(let i=0;i<xyz.count;i++){
        const x=xyz.getX(i),y=xyz.getY(i),z=xyz.getZ(i);
        const bend=z<0 && curvature> -1 ? 1.28 : curvature;
        const reach=z>0?.39:.20, u=clamp(Math.abs(z)/reach,0,1);
        const a=bend*u, excess=Math.abs(z)-reach*u;
        xyz.setXYZ(i,x*(1-.55*u),y*cos(a)+reach*(1-cos(a))/bend+excess*sin(a),
          Math.sign(z)*(reach*sin(a)/bend+excess*cos(a)-y*sin(a)));
      }
      bent.computeVertexNormals();
      return bent.attributes;
    });
    for(const attr of ['position','normal']) toes.geometry.morphAttributes[attr]=shapes.map(a=>a[attr]);
    toes.updateMorphTargets();
    const hocks=mesh(hip,feathers,{map:plumage});
    hocks.position.set(-side*.31,-.60,-.04);
    const {normal:normals,position:legPos}=hocks.geometry.attributes;
    for (let i=0; i<normals.count; i++) {
      const n = new V().fromBufferAttribute(normals,i);
      const p = new V().fromBufferAttribute(legPos,i);
      n.lerp(new V(p.x*2.17,-1.02,p.z+.21).normalize(),smooth(p.y,.28,.435));
      normals.setXYZ(i,n.x,n.y,n.z);
    }
    legs.push({hip,ankle,palm,toes,hocks,side,standingY,fold:new V(side*.258,.513,.04)});
  }
  const planted=new V(),inverse=new T.Quaternion(),identity=new T.Quaternion();
  function poseLegs(p) {
    inverse.copy(torso.quaternion).invert();
    for(const {hip,ankle,palm,toes,side,standingY,fold} of legs) {
      const step=p.stride*side, rest=side<0?p.rest:0;
      const lift=clamp(p.tuck/.953,0,1);
      const thigh=smooth(lift,0,.93), heel=smooth(lift,.10,.96);
      // Counter the body's pitch while planted. Release this constraint
      // before the thigh swings back, then flex ankle and toes in sequence.
      planted.set(side*(.31+.109*(p.brace||0)),standingY+.137*Math.max(0,step),.04+.156*side*p.step)
        .sub(torso.position).applyQuaternion(inverse);
      hip.position.copy(planted).lerp(fold,thigh);
      hip.position.y+=.14*rest;
      hip.position.x-=side*.13*rest;
      hip.position.z-=.05*rest;
      hip.quaternion.copy(inverse).slerp(identity,thigh);
      hip.rotateX(.61*thigh);
      ankle.rotation.x=.41*step+2.44*rest+1.46*heel;
      palm.rotation.x=.91*smooth(lift,.24,1);
      const curl=smooth(lift,.03,.43),settle=smooth(lift,.56,.94);
      toes.morphTargetInfluences[0]=curl*(1-settle);
      toes.morphTargetInfluences[1]=settle;
    }
  }

  const neckBind=neck.position.clone(), offset=new V();
  let damp;
  // All action channels are additive. Neck displacement is in gravity
  // coordinates so a raised head still follows the breast as it lowers.
  function articulate(p) {
    const roll=p.roll, pitch=p.pitch;
    torso.rotation.set(pitch,0,roll);
    torso.position.set(0,.38,0).applyEuler(torso.rotation).negate();
    torso.position.y += .38+p.bob;
    torso.position.z += p.shift||0;
    neck.position.copy(neckBind).add(offset.set(0,-(p.drop||0),-(p.retract||0))
      .applyQuaternion(inverse.copy(torso.quaternion).invert()));
    neck.rotation.set(p.nod,p.turn,p.tilt,'YXZ');
    jaw.rotation.x = p.open*.86;
    tail.rotation.set(p.tail,p.fan*.13,0);
    followTail();
    wings.pose(p.span,p.stroke,p.pitch,p.lag,p.ruffle,p.wet);
    wings.shoulder(p.raise||0,p.sweep||0,p.incidence||0,p.pitch,p.drawBack||0);
    poseLegs(p);
    for (const close of eyes) close(p.shut);
    if(damp)damp(p.wet);
  }

  // Soft contact shadow, generated entirely in memory.
  const pad = document.createElement('canvas');
  pad.width = pad.height = 128;
  const ctx = pad.getContext('2d');
  const fade = ctx.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0, 'rgba(84,54,31,.32)');
  fade.addColorStop(1, 'rgba(84,54,31,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,128,128);
  const shadow = new T.Mesh(new T.PlaneGeometry(3.1, 2.4),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(pad), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.set(bird.position.x,-1.432,0);
  for (const side of [-1,1]) {
    const contact = shadow.clone();
    contact.scale.set(.29,.48,1);
    contact.raycast = () => {};
    contact.position.set(side*.48,0,.16);
    bird.add(contact);
    legs.find(leg=>leg.side===side).contact=contact;
  }
  scene.add(shadow);

  damp=window.boboWetPlumage({T,skinMesh,wings,legs,tail,coverts,contours,profile});
  const start=canvas.dataset.study==='wings'?window.startWingStudy:window.startBoboTable;
  start({T,scene,camera,renderer,bird,articulate,shadow,canvas,torso,legs,
    wings,neck,head,skinMesh,skin});
})();