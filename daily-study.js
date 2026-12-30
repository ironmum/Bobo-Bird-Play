// Preview tracks use the existing bird, its two-link leg solver and the
// original feather fan. All modulation is repeatable when seeking backwards.
window.makeDailyStudy=function({T,wings,neck,head,skinMesh,skin}){
  const {sin,cos,PI}=Math, {lerp,smoothstep:ease}=T.MathUtils;
  const V=T.Vector3;
  const clips={
    sleep:{label:'睡觉',duration:15.4},
    wake:{label:'起身',duration:9},
    stretchLeft:{label:'左侧伸懒腰',duration:5.8,width:5.36},
    stretchRight:{label:'右侧伸懒腰',duration:5.8,width:5.36},
    breast:{label:'理胸毛',duration:6.4},
    backGroom:{label:'理翅膀及背毛',duration:7.6},
    underwing:{label:'理翼下羽毛',duration:8.54,width:4.72}
  };
  const pulse=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d);
  const blink=(t,s)=>pulse(t,s,s+.072,s+.11,s+.21);
  const standing=()=>({y:0,z:0,angle:0,curl:0});
  const rest=()=>({stationary:true,x:0,air:0,feet:[standing(),standing()]});

  // Both sides normally share the dynamic position and normal arrays.
  // Freeze only those two channels for the resting side of one-sided poses.
  const neutral=new Map();
  for(const part of wings.parts){
    const g=part.geometry;
    if(!neutral.has(g)){
      const still=new T.BufferGeometry();
      still.setIndex(g.index);
      for(const [id,a] of Object.entries(g.attributes))
        still.setAttribute(id,id==='position'||id==='normal'?a.clone():a);
      neutral.set(g,still);
    }
  }
  const common=wings.parts.map(part=>part.geometry);
  // The eye, jaw and crown move rigidly around the skull, not the low
  // neck socket. The existing bone still carries all the facial meshes.
  const bind=neck.position.clone(),skull=new V(0,2.55,.725);
  const tip=new V(0,2.429,1.267).add(head.position).add(bind).sub(skull);
  const target=new V(),centre=new V(),offset=new V(),vertex=new V();
  const {normal,skinWeight,position:body,uv}=skinMesh.geometry.attributes;
  // Sample both ends on the original skin. Store positions and meridian
  // tangents in bind space, independent of the playhead and the camera.
  const count=96, tau=2*PI, lo=1.66, hi=2.45; // same grid and skin heights as main.js
  function ring(y){
    let l=y,r=y+.18;
    for(let i=0;i<18;i++){
      const h=(l+r)*.5;
      if(skin(0,h)[0].y<y)l=h;else r=h;
    }
    return Array.from({length:count},(_,i)=>{
      const a=i*tau/count;
      const p=skin(a,l)[0];
      const d=skin(a,l+.005)[0].sub(skin(a,l-.005)[0]);
      d.divideScalar(d.y);
      return {p,d};
    });
  }
  const lower=ring(lo),upper=ring(hi);
  const band=[],down=[];
  const rows=skinMesh.geometry.userData.fringeStart/(count+1);
  for(let i=0;i<body.count;i++){
    const x=body.getX(i),y=body.getY(i),z=body.getZ(i);
    if(y>lo&&y<hi){
      const old=new V(x,y,z),oldN=new V().fromBufferAttribute(normal,i);
      const t=(y-lo)/(hi-lo),w=t*t*(3-2*t);
      const theta=(uv.getX(i)-.5)*tau;
      const fringe=i>=skinMesh.geometry.userData.fringeStart;
      const relief=fringe?old.clone().sub(skin(theta,.29+2.91*uv.getY(i))[0]).dot(oldN):0;
      const row=Math.round((rows-1)*Math.acos(1-2*uv.getY(i))/PI);
      band.push({i,old,oldN,t,w,u:theta*count/tau,relief,row:3*row*(count+1),
        a:skinWeight.getX(i),b:skinWeight.getY(i)});
    }
    const k=ease(y,.3,.74)*(1-ease(y,1.4,1.66));
    if(!k)continue;
    const puff=k*(i<skinMesh.geometry.userData.fringeStart ? .049 : .065);
    down.push([i,x,y,z,normal.getX(i)*puff,normal.getY(i)*puff,normal.getZ(i)*puff]);
  }
  // Find the lowest displaced feather along the belly, including the
  // fringe. Breathing moves the chest while the support stays planted.
  const belly=down.filter(([,x,y,z])=>y<.86&&Math.abs(x)<.29&&z>0);
  function restingHeight(p){
    const c=cos(p.pitch),s=sin(p.pitch);
    let low=Infinity;
    for(const [,,y,z,,dy,dz] of belly){
      low=Math.min(low,.38+(y-.38+p.puff*dy)*c-(z+p.puff*dz)*s);
    }
    return -low;
  }
  // Sweep the existing, connected rings between the shoulders and the
  // skull. Match azimuths before bending so a half-turn never pairs the
  // breast with the nape. Evaluate the tangents on that untwisted surface.
  const base=new V(),top=new V(),d0=new V(),d1=new V(),axis=new V();
  const along=new V(),across=new V(),sidePoint=new V();
  function section(src,u,p,d){
    const j=Math.floor(u),k=(j+count*2)%count;
    const a=src[k],b=src[(k+1)%count];
    p.lerpVectors(a.p,b.p,u-j);
    d.lerpVectors(a.d,b.d,u-j);
  }
  function curve(u,twist,t,w,out,derivative){
    section(lower,u,base,d0);
    section(upper,u-twist,top,d1);
    top.sub(skull).applyQuaternion(neck.quaternion).add(centre);
    d1.applyQuaternion(neck.quaternion);
    const length=axis.subVectors(top,base).length();
    const a=Math.min(hi-lo,length*1.28),b=Math.min(hi-lo,length*.94);
    const h=t*(1-t);
    out.lerpVectors(base,top,w).addScaledVector(d0,a*h*(1-t)).addScaledVector(d1,-b*h*t);
    if(derivative)along.copy(axis).multiplyScalar(6*h)
      .addScaledVector(d0,a*(1-t)*(1-3*t)).addScaledVector(d1,b*t*(3*t-2));
  }
  // Feather shafts should flow down the neck even when the grid twists.
  // Read the same plumage in shoulder and skull coordinates, with the
  // change of direction spread over the curved strip. Keep the wet shader.
  const twistU={value:0},plumage=skinMesh.material;
  const wetShader=plumage.onBeforeCompile;
  plumage.onBeforeCompile=function(shader,renderer){
    wetShader.call(this,shader,renderer);
    shader.uniforms.neckTurns=twistU;
    shader.fragmentShader='uniform float neckTurns;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>', `
      float h=.29+2.91*vMapUv.y;
      float y=h-.165*smoothstep(1.83,2.55,h);
      float blend=smoothstep(${lo},${hi},y);
      if(blend>0. && blend<1. && neckTurns!=0.){
        vec2 shoulderUV=vec2(fract(vMapUv.x+neckTurns*blend),vMapUv.y);
        vec2 headUV=vec2(fract(shoulderUV.x-neckTurns),vMapUv.y);
        diffuseColor*=mix(texture2D(map,shoulderUV),texture2D(map,headUV),blend);
      }else{
        #include <map_fragment>
      }`);
  };
  // Resample the baked mantle colour at the shoulder's azimuth. Preserve
  // the face shading, and refresh the source when wet plumage changes.
  const colour=skinMesh.geometry.attributes.color;
  const source=new Float32Array(colour.array.length);
  let colourWet=0;
  function mantleColour(i,row,u,amount){
    const index=Math.floor(u),j=(index+count*2)%count;
    const l=row+j*3,r=row+((j+1)%count)*3;
    for(let c=0;c<3;c++){
      const value=lerp(source[l+c],source[r+c],u-index);
      colour.array[3*i+c]=lerp(source[3*i+c],value,amount);
    }
  }
  let bending=false;
  // The bath uses absolute wet morph targets. Rebase their deltas onto
  // posed vertices so the shader cannot pull the neck back to bind space.
  const wetDelta=new V();
  function rebaseWet(v,rest,attr,i,q,weight,wet){
    wetDelta.fromBufferAttribute(attr,i).sub(rest);
    target.copy(wetDelta).applyQuaternion(q).sub(wetDelta);
    target.multiplyScalar(weight).add(v).sub(rest);
    v.addScaledVector(target,wet/(1-wet));
  }
  function collar(amount,wet=0){
    if(!amount&&!bending)return;
    const q=neck.quaternion;
    const twist=2*Math.atan2(q.y,q.w)*count/tau;
    twistU.value=amount*twist/count;
    if(!bending||skinMesh.morphTargetInfluences[0]!==colourWet){
      source.set(colour.array);
      colourWet=skinMesh.morphTargetInfluences[0];
    }
    for(const {i,old,oldN,t,w,u,relief,row,a,b} of band){
      mantleColour(i,row,u+count/2+twist*w,amount*(1-ease(t,.46,.79)));
      if(amount){
        const az=u+twist*w;
        curve(az,twist,t,w,vertex,true);
        curve(az+.5,twist,t,w,sidePoint,false);
        curve(az-.5,twist,t,w,across,false);
        across.subVectors(sidePoint,across);
        offset.crossVectors(across,along).normalize();
        vertex.addScaledVector(offset,relief);
        if(amount<1){
          target.copy(old).sub(skull).applyQuaternion(q).add(centre).lerp(old,a);
          vertex.lerp(target,1-amount);
          target.copy(oldN).applyQuaternion(q).lerp(oldN,a);
          offset.lerp(target,1-amount).normalize();
        }
        if(wet>0){
          const morph=skinMesh.geometry.morphAttributes;
          const weight=lerp(b,w,amount);
          rebaseWet(vertex,old,morph.position[0],i,q,weight,wet);
          rebaseWet(offset,oldN,morph.normal[0],i,q,weight,wet);
        }
        body.setXYZ(i,vertex.x,vertex.y,vertex.z);
        normal.setXYZ(i,offset.x,offset.y,offset.z);
        if(!bending)skinWeight.setXY(i,1,0);
      }else{
        body.setXYZ(i,old.x,old.y,old.z);
        normal.setXYZ(i,oldN.x,oldN.y,oldN.z);
        skinWeight.setXY(i,a,b);
      }
    }
    if(bending!==!!amount)skinWeight.needsUpdate=true;
    bending=!!amount;
    colour.needsUpdate=true;
    body.needsUpdate=normal.needsUpdate=true;
  }
  let lastPuff=0;
  function fluff(amount){
    if(lastPuff===amount)return;
    lastPuff=amount;
    for(const [i,x,y,z,dx,dy,dz] of down)body.setXYZ(i,x+amount*dx,y+amount*dy,z+amount*dz);
    body.needsUpdate=true;
  }
  // Skew shifts the velocity peak without a velocity jump at either end.
  function ramp(t,a,b,skew=0){
    const u=T.MathUtils.clamp((t-a)/(b-a),0,1);
    const v=u+skew*u*(1-u);
    return v*v*(3-2*v);
  }
  function envelope(t,a,b,c,d,up,down){
    return ramp(t,a,b,up)-ramp(t,c,d,down);
  }
  function settle(key,t,p){
    const wake=key==='wake';
    const k=wake?1-envelope(t,.47,2.72,5.12,8.55,.31,-.22)
      :envelope(t,.3,4.4,11.64,14.94,-.27,.28);
    const phase=2*PI*t*(wake?3:5)/clips[key].duration;
    const breath=k*(.86*sin(phase+.19*sin(phase))+.14*sin(phase*2));
    const sink=ramp(k,0,.59,.14),turn=ramp(k,.31,.94,.24);
    const state=rest();
    p.pitch=.486*sink;
    p.shift=-.18*sink-.10*ease(k,.63,1);
    p.tail=-.382*sink+.009*breath;
    p.incidence=-.214*sink;
    p.puff=.94*sink+.055*breath;
    p.bob=lerp(-.21*sink,restingHeight(p),ease(sink,.8,1));
    p.ruffle=.4*sink;
    p.turn=2.775*turn;
    p.nod=-.07*sin(PI*turn)+.61*ramp(k,.63,1,-.25);
    p.tilt=-.13*turn;
    p.shut=Math.max(ramp(k,.56,.92,.29),wake?blink(t,2.86):0);
    p.sleep=k;
    p.round=ramp(k,.22,.56,.12);
    p.breath=breath;
    for(let i=0;i<2;i++){
      // Keep at least one pad down until the belly carries the weight.
      const fold=ease(k,.165+i*.423,.59+i*.375);
      const lift=sin(PI*fold);
      state.feet[i]={
        hipX:.31-.166*fold,hipY:.084*fold+.125*sink*(1-fold),
        x:.476-.382*fold,y:.249*fold+.054*lift,z:-.305*fold,
        angle:.043*fold,curl:.24*fold
      };
    }
    return state;
  }
  function stretch(t,side,p){
    const state=rest();
    const balance=envelope(t,.16,1.07,4.72,5.61,.28,-.12);
    const reach=envelope(t,.82,2.81,3.66,4.96,-.18,.29);
    const leg=envelope(t,.99,2.54,3.6,4.81,-.29,.21);
    const lift=envelope(t,.73,1.39,4.56,5.13,.18,-.32);
    const relax=(.64*sin(PI*(t-2.1))+.36*sin(4.9*t))*reach;
    state.x=-side*.215*balance;
    p.roll=side*(.102*balance+.018*reach);
    p.pitch=.124*balance+.145*reach;
    p.bob=-.035*balance-.023*reach+.008*relax;
    p.shift=-.065*balance;
    p.turn=-side*(.105*balance-.038*reach);
    p.tilt=-p.roll*.72;
    p.nod=-.56*p.pitch+.025*relax;
    p.shut=Math.max(blink(t,.41),blink(t,4.92),.29*reach);
    p.tail=-.065*reach+.018*relax;
    p.fan=-side*.37*reach;
    p.side=side;
    p.span=.59*reach;
    p.raise=-.309*reach+.012*relax;
    p.sweep=.457*reach;
    p.incidence=.06*reach;
    state.feet[side>0?1:0]={
      x:.476-.125*balance+.202*leg,y:.156*lift+.057*leg,z:-.539*leg,
      hipX:.31+.062*leg,angle:.157*leg,yaw:side*2.23*leg,
      curl:.131*lift*(1-leg)
    };
    return state;
  }
  // Short bites in groups. The gaps are for withdrawing the beak and
  // choosing a nearby feather. Sampling never depends on the previous frame.
  const bouts={
    breast:[[.98,[0,.21,.46],-.83],[2.21,[0,.18,.43,.71],.53],[3.88,[0,.28,.48],-.14]],
    backGroom:[[1.12,[0,.25,.46],-.64],[2.56,[0,.18,.41,.61],.79],[4.19,[0,.31],-.19],[5.34,[0,.22,.47],.45]],
    underwing:[[1.88,[0,.19,.45],.21],[3.16,[0,.27,.46,.7],-.64],[4.76,[0,.24,.52],.84]]
  };
  function strokes(groups,t,p){
    let nip=0,draw=0,scan=groups[0][2],release=0;
    for(let i=0;i<groups.length;i++){
      const [begin,beats]=groups[i];
      for(let j=0;j<beats.length;j++){
        const dt=t-begin-beats[j],len=.134+.014*((i+2*j)%4);
        nip+=envelope(dt,0,.42*len,.44*len,len,.48,-.32)*(1-.095*((i+j)%3));
        draw+=envelope(dt,.018,len*.8,len*.81,len+.043,-.15,.47);
      }
      const end=begin+beats[beats.length-1]+.19;
      if(i+1<groups.length){
        const next=groups[i+1][0];
        release+=envelope(t,end,end+.11,next-.16,next-.04,.44,-.29);
        scan=lerp(scan,groups[i+1][2],ramp(t,end+.05,next-.12,.22));
      }
    }
    p.open=.287*nip;
    p.nibble=nip;p.scan=scan;p.draw=draw;p.release=release;
  }
  function groom(key,t,p){
    const chest=key==='breast',under=key==='underwing';
    const end=clips[key].duration;
    // Establish the wing corridor first. Withdraw the head fully before
    // the hand and the long primaries begin folding back towards the flank.
    const start=under?1.02:.16;
    const away=under?5.57:chest?4.74:6.04;
    const reach=envelope(t,start,start+(chest?.57:.66),away,away+.82,.37,-.14);
    const touch=envelope(t,start+.42,start+(chest?.73:.81),away,away+.36,-.19,.29);
    const flick=envelope(t,end-.64,end-.48,end-.35,end-.12,-.25,.45);
    strokes(bouts[key],t,p);
    const change=p.release,draw=p.draw;
    p.round=envelope(t,start-.08,start+.3,away+.45,away+.93,.13,-.13);
    p.shut=Math.max(.27*touch+.12*draw,blink(t,start+1.64),blink(t,away+.42));
    p.pitch=(chest?.135:.081)*reach;
    p.bob=-.045*reach;
    p.roll=(chest?-.024*p.scan:.037)*reach+.031*flick*sin(39*t);
    p.tail=.02*reach*(draw-change);
    p.ruffle=flick*(.59+.24*sin(39*t));
    p.puff=flick*.48;
    p.touch=touch;
    p.groom=key;
    if(chest){
      p.turn=(.27*p.scan+.035*draw)*reach;
      p.tilt=.13*reach*p.scan;
      p.nod=reach*(1.02+.029*draw-.092*change);
    }else{
      p.turn=(under?2.36:2.56)*reach+((under?-.04:.10)*p.scan-.025*draw)*touch;
      p.nod=(under?-.355*reach**2:.47*touch)-.069*sin(PI*reach)+.028*draw-.052*change;
      p.tilt=under?.72*reach**2:-.18*reach;
      if(under){
        const lift=envelope(t,.08,.94,6.56,7.83,.29,-.36);
        p.side=1;p.span=.318*lift;
        p.raise=(.998+.013*draw)*lift;
        p.sweep=.25*lift;p.incidence=.061*lift;
      }
    }
  }
  function afterBath(p){
    const {beat:t,side}=p.rinse;
    const look=envelope(t,.06,.69,1.46,2.05,.33,-.22);
    p.groom='backGroom';
    p.round=envelope(t,0,.38,1.78,2.11,.11,-.16);
    p.touch=envelope(t,.5,.78,1.46,1.77,-.14,.3);
    strokes(side>0?[[.82,[0,.17,.43],-.42]]:[[.85,[0,.24,.39],.57]],t,p);
    p.turn=lerp(p.turn,side*(2.56+.10*p.scan-.025*p.draw),look);
    p.nod=.47*p.touch-.069*sin(PI*look)+.028*p.draw;
    p.tilt=lerp(p.tilt,-.18*side,look);
    p.roll-=side*.05*look;
    p.ruffle+=.46*p.touch;
    p.shut=Math.max(p.shut,.76*p.touch);
  }
  function sample(key,t,p){
    if(key==='sleep'||key==='wake')return settle(key,t,p);
    // Facing the viewer, the bird's anatomical left lies at positive X.
    if(key==='stretchLeft'||key==='stretchRight')return stretch(t,key==='stretchLeft'?1:-1,p);
    groom(key,t,p);
  }
  // Interpolate along the shaft on the live inner covert surface. Each
  // patch has 7 vertices per row and 11 rows, in the wing generator's order.
  const shaft=new V();
  function strokeOnWing(pin,along){
    const mantle=wings.parts[3],pos=mantle.geometry.attributes.position;
    const row=Math.floor(along),i=77*pin+7*row+3;
    mantle.updateMatrix();
    target.fromBufferAttribute(pos,i).lerp(shaft.fromBufferAttribute(pos,i+7),along-row)
      .applyMatrix4(mantle.matrix);
  }
  function apply(p){
    wings.parts.forEach((part,i)=>{
      const still=p.side&&part.scale.x!==p.side;
      part.geometry=still?neutral.get(common[i]):common[i];
      if(still){part.position.set(0,0,0);part.quaternion.identity();}
    });
    fluff(p.puff||0);
    const q=neck.quaternion;
    centre.copy(skull);
    if(p.sleep){
      const k=p.sleep;
      centre.x=.105*ramp(k,.22,.83,.33);
      centre.y-=.401*ramp(k,.24,1,-.05)-.009*p.breath;
      centre.z-=.408*ramp(k,.38,.97,.11);
    }else if(p.groom){
      const under=p.groom==='underwing',chest=p.groom==='breast';
      const s=p.scan,d=p.draw,r=p.release;
      // Small approach arc about the shoulders, then a short contact stroke.
      const reach=p.round;
      const side=p.rinse?.side||1;
      centre.x=(chest?.05*s:under?.038:.142)*reach*side;
      centre.y-=(chest?.165:under?.135:.13)*reach;
      centre.z+=(chest?.149:under?.237:-.074)*reach;
      if(chest){
        target.copy(skin(.228*s,1.626-.044*d+.014*s)[0]);
        target.z+=.06*r-.009-.009*p.nibble;
      }else if(under){
        // Meet the near lip of the raised patagium. A point on a deeper
        // shaft would pull the hook through the leading edge to reach it.
        const wing=wings.parts[5],pos=wing.geometry.attributes.position;
        const pin=27.3+2.85*s+1.15*d,i=Math.floor(pin);
        wing.updateMatrix();
        target.fromBufferAttribute(pos,i).lerp(shaft.fromBufferAttribute(pos,i+1),pin-i)
          .applyMatrix4(wing.matrix);
        target.z+=.077*r+.014-.006*p.nibble;
      }else{
        strokeOnWing(8,1.02+.72*s+.83*d);
        target.x*=side;
        target.y+=.069*r+.004-.009*p.nibble;
      }
      target.sub(offset.copy(tip).applyQuaternion(q));
      centre.lerp(target,p.touch);
    }
    if(p.rinse)centre.lerp(offset.copy(skull).sub(bind).applyQuaternion(q).add(neck.position),1-p.round);
    if(p.sleep||p.groom){
      neck.position.copy(bind).sub(skull).applyQuaternion(q).add(centre);
    }
    collar(p.round||0,p.wet);
  }
  function reset(){
    wings.parts.forEach((part,i)=>part.geometry=common[i]);
    fluff(0);
    collar(0);
  }
  return {clips,sample,afterBath,apply,reset};
};