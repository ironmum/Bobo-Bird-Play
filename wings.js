// Wing coordinates are span, distance aft of the leading edge and camber.
// A shared fan is mirrored at the sternum. No per-feather draw calls.
window.makeFlightWings = function ({T, torso, profile, surface, plumage}) {
  const {sin,cos,PI,sqrt,abs}=Math;
  const {clamp,lerp,smoothstep:smooth}=T.MathUtils;
  const C=T.Color, V=T.Vector3;
  const canvas=document.createElement('canvas');
  canvas.width=256; canvas.height=768;
  const pen=canvas.getContext('2d');
  const wash=pen.createLinearGradient(0,0,256,0);
  for(const [at,tint] of [[0,'#eeeae2'],[.09,'#d7d6d5'],[.45,'#fdfdfc'],[.5,'#eeeae3'],[.58,'#e8e7e6'],[.96,'#fffdf4'],[1,'#e4e1dc']]) wash.addColorStop(at,tint);
  pen.fillStyle=wash;pen.fillRect(0,0,256,768);
  // The vanes share a tapered shaft, with barbs angled out towards the tip.
  for(let i=0;i<660;i++) {
    const y=i*1.4-132;
    for(const side of [-1,1]) {
      pen.beginPath();pen.moveTo(128,y);
      pen.quadraticCurveTo(128+78*side,y+33,128+130*side,y+112+sin(i*7)*4);
      pen.strokeStyle=i%3?'rgba(63,68,79,.16)':'rgba(255,255,255,.55)';
      pen.stroke();
    }
  }
  // Fine split barbs and the light catch along the rachis.
  for(let i=0;i<147;i++){
    const y=(i*83.77)%809-72;
    const side=sin(i*67)>0?1:-1;
    pen.beginPath();
    pen.moveTo(128+side*28,y+12);
    pen.quadraticCurveTo(128+side*87,y+59,128+side*134,y+111);
    pen.strokeStyle=i%3===0?'rgba(76,78,82,.21)':'rgba(255,255,255,.77)';
    pen.lineWidth=.7+sin(i*4.84)*.42;
    pen.stroke();
  }
  pen.fillStyle='rgba(117,119,119,.39)';
  pen.beginPath();pen.moveTo(122,0);pen.lineTo(137,0);pen.lineTo(128,747);pen.fill();
  pen.fillStyle='rgba(255,253,242,.98)';
  pen.beginPath();pen.moveTo(124,0);pen.lineTo(132,0);pen.lineTo(131,670);pen.lineTo(128,765);pen.lineTo(125,670);pen.fill();
  const vaneMap=new T.CanvasTexture(canvas);
  vaneMap.colorSpace=T.SRGBColorSpace;
  vaneMap.anisotropy=4;

  // Each primary has a different insertion on the hand and its own tip.
  // Coordinates run from the elbow side to the slender outermost pinion.
  const tips=[
    [2.34,1.36],[2.59,1.3],[2.84,1.214],[3.09,1.102],[3.391,.932],
    [3.64,.754],[3.837,.561],[3.997,.339],[4.075,.096],[3.99,-.142]
  ];
  const flights=surface(), mantle=surface(), shoulder=surface();

  const reach=2.73;
  function cushion(s,d) {
    const u=clamp((s-.225)/reach,0,1);
    const r=.382*(1-.985*u**3), b=.128*(1-.99*u**2);
    const q=(d+.049*sin(PI*u))/r;
    return b*sqrt(Math.max(0,q*(2-q)));
  }
  function axis(k) {
    if(k<10) {
      const q=k/10;
      return [.34+1.43*q,.205-.052*q,.51+1.82*q,
        1.27+.07*q+.201*sin(q*PI)+.029*cos(3*k)];
    }
    const q=(k-10)/9;
    return [1.77+.721*q,.153-.145*q,...tips[k-10]];
  }
  // A curved feather, not a flat strip. The margins are asymmetric and the
  // rounded shoulder of the tip narrows later on the shorter secondaries.
  function feather(batch,root,tip,width,sag,level,index,primary,covert,rank=0) {
    const [x,d]=root, dx=tip[0]-x, dd=tip[1]-d;
    const norm=1/Math.hypot(dx,dd);
    const base=new C(covert?0x90a9c0:0x628fbb);
    const end=new C(covert?0xc3d0d8:0xf6f6f3);
    const hue=1+.088*sin(index*6.91+level*39);

    const cols=covert?6:10, rows=covert?10:primary?27:18;

    batch.patch(cols,rows,(u,w)=>{
      // Keep the original stations and subdivide the high-curvature
      // inner half of each primary where the wrist rolls over the ulna.
      const station=primary?Math.max(.75*w,1.5*w-.5):w;
      const v=1-(1-station)**1.68;
      const a=2*u-1, arch=sin(PI*v);
      const taper=sqrt(Math.max(.0002,1-v**(covert?7:primary?3.5:10)));
      const radius=width*taper*(.57+.43*smooth(v,0,.43))*
        (primary?1-.27*smooth(index,14,19)*smooth(v,.6,1):1);
      const cross=radius*a*(1-(primary?.19:.07)*a)+sag*arch;
      const s=x+dx*v+dd*norm*cross;
      const h=d+dd*v-dx*norm*cross*(covert?smooth(v,0,.63):1);
      // Signed height of each overlapping vane relative to the shared
      // chord. The quills slide between the upper and lower coverts.
      let depth;
      if(covert){
        const pad=Math.max(.033,cushion(s,h));
        const inset=smooth(h,.015,.24);
        depth=.028+Math.sign(level)*(pad+(.016+.018*rank+(.008*a+.004*(1-a*a))*taper)*inset);
      } else {
        // At the wrist, quills converge before their vanes can fan out.
        const quill=primary?1-smooth(v,.18,.54):0;
        const seat=primary?Math.max(.001*(index-10),.0048*(index-13)):.001*(index-10);
        depth=.028-lerp(.001*(index-10),seat,quill)
          +(.013*a+.004*(1-a*a))*taper*(1-.64*quill);
      }
      const edge=smooth(abs(a),.74,1);
      const c=base.clone().lerp(end,covert?.29*v:.02+.22*v+.41*edge+.49*smooth(v,.74,1));
      c.multiplyScalar(hue*(.84+.16*smooth(v,.18,.71))*(1+.115*a-.107*a*a));
      if(covert) c.lerp(new C(0xdbe3e7),.10*smooth(v,.77,1));
      else c.multiplyScalar(1+.32*(1-abs(a))**10);
      return [new V(s,h,depth),c,u,v];
    },true);
  }
  for(let k=0;k<20;k++) {
    const [x,d,tx,td]=axis(k);
    feather(flights,[x,d],[tx,td],k<10?.145:.20-.046*smooth(k,15,19),
      k<10?-.029:-.022-.019*smooth(k,10,19),.002*k,k,k>=10,false);
  }
  // Shoulder-to-wrist patagium with a rolled leading edge, and staggered
  // rows of greater, median and lesser coverts on both faces.
  const ribs=54, sections=32;

  shoulder.patch(ribs,sections,(u,v)=>{
    const s=.225+u*reach, a=2*PI*v;
    const r=.382*(1-.985*u**3), b=.128*(1-.99*u**2);
    const h=r*(1-cos(a))-.049*sin(PI*u);
    const depth=.028+b*sin(a);
    return [new V(s,h,depth),new C(0x91a6bb).lerp(new C(0xacbed3),.4+.31*cos(a)),u*.47,v*.32];
  },true);
  for(const side of [1,-1]) {
    for(let row=0;row<3;row++) {
      const n=[19,17,15][row];
      for(let i=0;i<n;i++) {
        const q=(i+.35+.26*(row%2))/n;
        const x=.27+q*2.15, d=.073+.028*(1-q);
        const f=[.92,.677,.426][row]*(1+.071*sin(8.32*i+row*5));
        const reachOut=(.016+.787*q**2)*f;
        const aft=f*(1-.73*q**3);
        const level=side*(.045+.022*row)*(.99-.29*q*q);
        feather(mantle,[x,d],[x+reachOut,aft],.129+.013*row,
          -.022,level,i+row*11,false,true,row);
      }
    }
  }

  // In local coordinates the right shoulder is +x and the tail is -z.
  // Each column is a landmark on the same chain at rest, lift and extension.
  // The ulna returns forward at rest; the hand turns back along the flank.
  const chain=[
    [[.46,1.86,.32],[.58,1.52,-.166],[.653,1.74,.564],[.738,1.29,.096]],
    [[.46,1.86,.32],[.906,1.70,-.06],[1.35,2.10,.42],[1.79,1.674,.177]],
    [[.46,1.86,.32],[1.048,1.95,.218],[1.777,2.196,.385],[2.433,2.274,.318]]
  ].map(row=>row.map(p=>new V(...p)));
  const bones=chain.map(row=>row.slice(1).map((p,i)=>p.clone().sub(row[i])));
  const turns=bones.slice(0,2).map((row,k)=>row.map((b,i)=>
    new T.Quaternion().setFromUnitVectors(b.clone().normalize(),bones[k+1][i].clone().normalize())));
  const rotation=new T.Quaternion();
  const joints=chain[0].map(v=>v.clone()), arc=chain[0].map(()=>new V());
  const scratch=new V();
  function solve(stage,t) {
    for(let i=0;i<3;i++) {
      const bone=bones[stage][i];
      rotation.identity().slerp(turns[stage][i],t);
      joints[i+1].copy(bone).applyQuaternion(rotation).setLength(lerp(bone.length(),bones[stage+1][i].length(),t)).add(joints[i]);
      // Residual from the straight chord between the two calibrated poses.
      arc[i+1].copy(joints[i+1]).sub(scratch.lerpVectors(chain[stage][i+1],chain[stage+1][i+1],t));
    }
  }
  // The two longitudinal boundaries of the folded wing. Each station
  // gives (height, fore/aft) at the leading edge and at chord 1.4.
  // Continue the wrist turn into the hand instead of pivoting the long
  // feathers independently through the trailing edge of the secondaries.
  // The last four columns are lateral Bezier controls for the wrap
  // around the breast. Smooth curvature keeps neighbours in the same
  // order even near the spine where a clipped ellipsoid has a crease.
  const rails=[
    [.12,1.71,-.243,1.285,-.929, .087,.121,.11,.064],
    [.49,1.76,-.125,1.14,-1.003, .183,.239,.155,.08],
    [.88,1.862,.082,1.02,-1.065, .342,.471,.251,.099],
    [1.23,1.962,.339,.91,-1.11, .492,.685,.418,.134],
    [1.465,1.925,.547,.856,-1.07, .554,.846,.529,.168],
    [1.81,1.747,.675,.79,-1.03, .594,.965,.598,.214],
    [2.18,1.536,.702,.72,-1.04, .659,.953,.588,.239],
    [2.54,1.295,.57,.64,-1.105, .718,.853,.589,.196],
    [2.96,1.012,.193,.54,-1.24, .682,.707,.425,.108],
    [3.4,.708,-.46,.43,-1.55, .511,.457,.242,.017],
    [3.84,.47,-1.13,.37,-1.92, .236,.138,.081,.015],
    [4.24,.333,-1.75,.38,-2.34, .087,.046,.021,.01]
  ];
  function nest(s,d) {
    const [y0,z0,y1,z1,x0,x1,x2,x3]=profile(rails,s);
    const t=d/1.4, u=1-t;
    const x=u**3*x0+3*u*t*(u*x1+t*x2)+t**3*x3;
    return [x,lerp(y0,y1,t),lerp(z0,z1,t)];
  }

  const sets=[], parts=[];
  const materials=[];
  for(const batch of [flights,mantle,shoulder]) {
    const geo=batch.geometry();
    const mat=new T.MeshStandardMaterial({map:batch===shoulder?plumage:vaneMap,
      emissive:0x798994,emissiveIntensity:batch===shoulder?.035:batch===flights?.434:.228,vertexColors:true,roughness:.84,side:T.DoubleSide});
    materials.push(mat);
    for(const side of [-1,1]){
      const part=new T.Mesh(geo,mat);
      part.scale.x=side;
      parts.push(part);
      part.frustumCulled=false;
      torso.add(part);
    }
    const {position:pos,normal}=geo.attributes;
    pos.setUsage(T.DynamicDrawUsage);
    normal.setUsage(T.DynamicDrawUsage);
    const nested=new Float32Array(pos.array.length), lifted=new Float32Array(pos.array.length);
    const straight=new Float32Array(pos.array.length), tangent=new Float32Array(pos.array.length);
    const local=pos.array.slice(), bonesAt=new Float32Array(pos.count), layer=new Float32Array(pos.count);
    const fullness=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++) {
      const j=3*i, s=local[j], d=local[j+1], c=local[j+2];
      const a=clamp((s-.28)/3.84,0,1);
      const hand=Math.max(0,s-1.82);
      const bend=smooth(s,1.36,2.41);
      layer[i]=.028-c;
      nested.set(nest(s,d),j);
      // A rounded shoulder cap under the coverts. Its outer tangent
      // fades to zero before reaching the tips of the flight feathers.
      const cap=Math.exp(-(((s-1.69)/.89)**2+((d-.40)/.52)**2));
      fullness[i]=cap*(.076+.16*layer[i])*(1-smooth(s,2.19,2.91));
      lifted[j]=.29+.57*(s-.25)+.007*hand-.207*d*bend;
      lifted[j+1]=1.879+.245*smooth(s,.31,1.53)-.654*hand-.778*d+.51*.028;
      lifted[j+2]=.328-.044*s-.29*hand-.59*d+.82*.028;
      straight[j]=s;
      straight[j+1]=1.887+.312*smooth(s,.47,2.21)+.309*a+.024*sin(5*a);
      straight[j+2]=.34+.113*sin(PI*a)-.19*a;
      // Shared tangent through half span, including the bend of the shaft.
      const flex=smooth(s,1.17,4.04);
      tangent[j]=s-nested[j];
      tangent[j+1]=straight[j+1]-d*cos(.5304)-.028*sin(.5304)-nested[j+1];
      tangent[j+2]=straight[j+2]-d*sin(.5304)+.028*cos(.5304)-.62*flex*flex-nested[j+2];
      const root=s;
      bonesAt[i]=root<1.048?clamp((root-.46)/.588,0,1):
        root<1.777?1+(root-1.048)/.729:2+clamp((root-1.777)/.656,0,1);
    }
    sets.push({geo,pos,nested,lifted,straight,tangent,local,bonesAt,layer,fullness});
  }

  // Rotate all layers together around the same shoulder socket. The
  // elevation axis stays horizontal as the breast moves towards the floor.
  const pivot=new V(),angles=new T.Euler(),tilt=new T.Quaternion();
  function poseShoulder(raise,sweep,incidence,pitch,drawBack) {
    for(const part of parts){
      const sign=part.scale.x;
      pivot.set(sign*.46,1.86,.32);
      part.quaternion.setFromEuler(angles.set(-pitch,sign*sweep,sign*raise,'XYZ'));
      part.quaternion.multiply(tilt.setFromEuler(angles.set(pitch+incidence,0,0)));
      part.position.copy(pivot).applyQuaternion(part.quaternion).negate().add(pivot);
      // The scapula glides along the back as the body settles between
      // the raised wings. The hinge remains inside the shoulder contour.
      part.position.x-=sign*.046*drawBack;
      part.position.z-=.248*drawBack;
    }
  }
  let lastSpan=-1,lastBeat=0,lastPitch=0,lastLag=0,lastRuffle=0,lastWet=0;
  function pose(span,beat=0,pitch=0,lag=0,ruffle=0,wet=0) {
    const f=clamp(span,0,1);
    if(lastSpan===f && lastRuffle===ruffle && lastWet===wet && (!f ||
       (beat===lastBeat && pitch===lastPitch && lag===lastLag))) return;
    lastSpan=f;lastBeat=beat;lastPitch=pitch;lastLag=lag;lastRuffle=ruffle;
    lastWet=wet;
    const flesh=(1-smooth(f,0,.49))*(1-.68*wet);
    const stage=f<.5?0:1;
    const r=f*2-stage, t=smooth(r,0,1);
    const tangentWeight=.42*(stage?r*(1-r)**2:r*r*(r-1));
    solve(stage,t);
    const twist=.561-pitch*.68;
    const st=sin(twist),ct=cos(twist);
    // Rotate the whole feather stack about the same chord, including
    // the underside. The neutral sheet carries all three joint offsets.
    const turn=t*PI*.5;
    const nx=stage?0:.64*cos(turn);
    const ny=stage?.415*(1-t):.415*sin(turn);
    const nz=stage?-.56*(1-t):-.56*sin(turn);
    for(const {geo,pos,nested,lifted,straight,tangent,local,bonesAt,layer,fullness} of sets){
      const from=stage?lifted:nested, to=stage?pos.array:lifted;
      if(stage) for(let j=0;j<local.length;j+=3) {
        const s=local[j],d=local[j+1],c=local[j+2];
        const out=s-.457;
        const flex=smooth(s,1.17,4.04);
        const angle=(beat+lag*flex)*smooth(s,.34,.84);
        const ca=cos(angle), sa=sin(angle);
        // Extend the shoulder pivot along the inner chord. Turning the
        // whole trailing edge around a single point folds the innermost
        // secondaries back through one another on the downstroke.
        const support=d*ct*(1-smooth(s,.56,3.51));
        const dy=straight[j+1]-1.871-d*ct-c*st+support;
        to[j]=.457+out*ca-dy*sa;
        to[j+1]=1.871+out*sa+dy*ca-support;
        to[j+2]=straight[j+2]-d*st+c*ct-.62*flex*flex;
      }
      for(let i=0;i<pos.count;i++){
        const j=i*3, b=bonesAt[i], k=Math.min(2,Math.floor(b));
        const w=b-k, h=layer[i];
        const fluff=ruffle*smooth(nested[j],.17,.61);
        // The wrist leads the tips on opening. Reverse the same constrained
        // path on closing so the primaries tuck first under the coverts.
        const distal=smooth(local[j],1.48,3.92);
        const blend=t-.24*distal*t*(1-t);
        pos.array[j]=lerp(from[j],to[j],blend)+lerp(arc[k].x,arc[k+1].x,w)+nx*h+.054*fluff+tangentWeight*tangent[j]+flesh*fullness[i];
        pos.array[j+1]=lerp(from[j+1],to[j+1],blend)+lerp(arc[k].y,arc[k+1].y,w)+ny*h+.033*fluff+tangentWeight*tangent[j+1];
        pos.array[j+2]=lerp(from[j+2],to[j+2],blend)+lerp(arc[k].z,arc[k+1].z,w)+nz*h+tangentWeight*tangent[j+2];
      }
      pos.needsUpdate=true;
      geo.computeVertexNormals();
      geo.boundingSphere=null;
    }
  }
  pose(0);
  return {pose,shoulder:poseShoulder,materials,parts};
};