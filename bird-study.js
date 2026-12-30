// Preview-only pose tracks and wet feather response. All samples are functions
// of the playhead, so scrubbing in either direction gives the same pose.
(() => {
  const {sin,cos,PI,abs}=Math, tau=2*PI;
  const {smoothstep:ease,lerp}=THREE.MathUtils;
  const pulse=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d);
  const shake=(t)=>pulse(t,.24,.37,.69,.94)+.52*pulse(t,1.12,1.25,1.38,1.55);
  const dips=[1.56,3.61,5.14];
  const beats=[2.06,2.33,2.60,3.99,4.26,5.66,5.93,6.20,6.47];
  function rattle(p,t) {
    const k=shake(t), wave=tau*(7.65*t+.6*t*t);
    p.turn+=.37*k*sin(wave);
    p.roll+=k*.089*sin(wave-1.2);
    p.tilt+=k*.096*sin(wave+.8);
    p.nod-=.095*k*(1+.36*cos(wave));
    p.bob+=.04*k*(1+.58*sin(wave-2));
    p.ruffle+=k*(.77+.32*sin(wave-1.4));
    p.span+=k*(.127+.033*cos(wave));
    p.tail+=.081*k*sin(wave-2.1);
    p.shut=Math.max(p.shut,.94*k);
  }
  window.boboClips={
    bath:{label:'洗澡',duration:16},
    wet:{label:'湿羽',duration:5},
    shake:{label:'抖水',duration:2.55},
    display:{label:'发情姿势',duration:4},
    court:{label:'发情动作',duration:8}
  };
  window.boboStudyPose=function(key,t,p){
    const pose=key==='display';
    if(key==='court'||pose){
      // Muse lower-right pose: breast down, feet planted wide, head level,
      // tail cocked and both hands pointing upwards and slightly back.
      const hold=pose?1:pulse(t,1.75,2.50,5.59,6.42);
      const breath=pose?sin(t*PI):hold*sin(tau*(t-1.7)/2.21);
      const quiver=pose?.67*sin(tau*8*t):hold*(.4+.6*sin(PI*t)**2)*sin(8.35*tau*t);
      const settle=pose?1:pulse(t,.24,1.93,5.98,7.76);
      const reach=pose?1:pulse(t,.42,2.18,5.74,7.44);
      const sway=pose?sin(t*PI/2):hold*sin(2.86*t);
      p.pitch=.866*settle+.007*breath;
      p.shift=-.77*settle;
      p.bob=-.021*settle+.009*breath;
      p.roll=.018*sway;
      p.drop=.403*settle-.014*breath;
      p.retract=.32*settle;
      p.nod=-p.pitch-.073*settle+.013*breath;
      p.turn=.042*sway; p.tilt=.018*sway;
      p.span=.96*reach;
      p.raise=.374*reach+.012*quiver+.01*breath;
      p.sweep=.215*reach;
      p.incidence=-.29*settle;
      p.drawBack=settle*reach;
      p.tail=.776*settle+.028*quiver+.017*breath;
      p.fan=.18*sway;
      p.brace=settle;
      p.shut=pose?0:pulse(t,3.63,3.71,3.75,3.89);
      return;
    }
    const wet=key==='wet', bath=key==='bath';
    const duration=window.boboClips[key].duration;
    const phase=tau*t/duration;
    p.pitch=.021*(1-cos(phase*2));
    p.turn=.086*sin(phase);
    p.tilt=.035*sin(phase*2);
    p.bob=.009*(1-cos(phase*(bath?7:2)));
    p.shut=pulse(t,.66,.745,.8,.919);
    p.wet=1;
    if(wet)return;
    if(!bath){rattle(p,t);return;}
    const crouch=pulse(t,.32,1.18,6.68,7.55);
    const dip=dips.reduce((v,d)=>v+pulse(t,d-.48,d,d+.105,d+.44),0);
    const flap=pulse(t,1.60,1.96,2.68,3.05)+pulse(t,3.54,3.91,4.32,4.74)
      +pulse(t,5.08,5.56,6.51,7.1);
    const cycle=tau*(t-(t<3.3?2.06:t<4.86?3.99:5.66))/.27;
    const sway=sin(t*5.1)*crouch;
    p.pitch=lerp(p.pitch,.575,crouch)+.292*dip+.019*flap*sin(cycle);
    p.bob+=-.059*crouch+.072*dip+.029*dip*ease(t,4.6,5.0)-.025*flap*cos(cycle);
    p.shift=-.44*crouch;
    p.brace=.62*crouch;
    p.drop=.11*crouch+.071*dip;
    p.nod=.49*dip-.19*(crouch-dip);
    p.turn+=.19*sway;
    p.tilt+=.092*sway;
    p.roll=.067*sway+.023*flap*sin(cycle+.6);
    p.tail=.12*crouch+.081*flap*sin(cycle-1.4);
    p.span=.19*crouch+(.31+.024*sin(cycle-.35))*flap;
    p.raise=flap*(.004-.261*cos(cycle));
    p.shut=Math.max(p.shut,dip,.63*flap*(.5+.5*cos(cycle)));
    p.wet=(.46*ease(t,1.43,1.87)+.31*ease(t,2,3)+.23*ease(t,3.5,4.22))
      *(1-.31*ease(t,7.94,8.93)-.69*ease(t,9.18,15.73));
    rattle(p,t-7.55);
    // Use the same neck and bill contact solver as dry grooming.
    if(t>=9.48&&t<=11.59)p.rinse={beat:t-9.48,side:1};
    if(t>=11.89&&t<=14)p.rinse={beat:t-11.89,side:-1};
  };

  window.boboWetPlumage=function({T,skinMesh,wings,legs,tail,coverts,contours,profile}){
    const skin=skinMesh.geometry, {position,uv}=skin.attributes;
    const target=position.clone(), tint=new Float32Array(position.count);
    // The fine tips belong to the same skinned surface. Draw them together
    // in small directional locks and expose darker channels between locks.
    const fringe=skin.userData.fringeStart;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      const a=(uv.getX(i)-.5)*tau, h=uv.getY(i)*2.91+.29;
      const [,front,back]=profile(contours,h);
      const crown=ease(y,2.18,2.77);
      const face=ease(cos(a),.34,.87)*ease(y,2.22,2.54);
      const lock=17*a+1.62*sin(3*h+4*a)+.4*sin(21*a+h*5);
      const strand=.5+.5*cos(lock);
      const down=ease(y,.52,1.07)*(1-.82*face);
      const edge=i>=fringe ? Math.floor(((i-fringe)%6)/2)*.5 : 0;
      const groove=(strand**4)*down;
      const gather=.063*down+.009*groove;
      const tuft=sin(29.16*Math.floor((i-fringe)/6));
      const r=down*(.003*sin(lock)+edge*(.047*strand+.037*tuft+.026));
      const lockWidth=i<fringe?0:down*(1-edge*edge)*(.007+.010*strand)*((i-fringe)%2?1:-1);
      target.setXYZ(i,x*(1-gather)+r*sin(a)+lockWidth*cos(a),
        y-(.044+.03*tuft)*edge*down-.012*crown*down,
        z-(z-(front+back)*.5)*gather+r*cos(a)-lockWidth*sin(a));
      tint[i]=(.141+.071*groove-.061*edge)*(1-.55*face);
    }
    const bent=skin.clone();bent.setAttribute('position',target);bent.computeVertexNormals();
    skin.morphAttributes.position=[target];skin.morphAttributes.normal=[bent.attributes.normal];
    skinMesh.updateMorphTargets();
    // Short, tapered groups of wet barbs follow the same UVs as the dry
    // plumage. Baking this once avoids painting to a canvas during playback.
    const pad=document.createElement('canvas');
    pad.width=1536;pad.height=1024;
    const g=pad.getContext('2d');
    g.fillStyle='#b9b9b9';g.fillRect(0,0,1536,1024);
    let seed=135;
    const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let row=0;row<39;row++)for(let i=0;i<91;i++){
      const x=(i+noise())*1536/91,y=(row+noise())*28-62;
      const len=33+noise()*60, wide=6+noise()*12;
      const a=(x-768)/244;
      g.save();g.translate(x,y);
      g.rotate(-sin(a)*(.24+1.43*Math.exp(-(((y-93)/122)**2)))+.36*(noise()-.5));
      const dx=(noise()-.5)*wide*1.33;
      for(let j=-10;j<=10;j++){
        const u=j/10;
        const shade=j===-10||j===9;
        g.strokeStyle=shade?'rgba(33,33,33,.43)':noise()<.51?'rgba(255,255,255,.38)':'rgba(80,80,80,.22)';
        g.lineWidth=shade?1.86:.5+noise();
        g.beginPath();g.moveTo(wide*u*.55,0);
        g.quadraticCurveTo(wide*u,len*.66,dx+wide*u*.12,len*(1-.32*abs(u))*(.87+.18*noise()));
        g.stroke();
      }
      g.restore();
    }
    const moisture={value:0}, strands=new T.CanvasTexture(pad);
    strands.wrapS=T.RepeatWrapping;
    skinMesh.material.onBeforeCompile=shader=>{
      shader.uniforms.wetAmount=moisture;
      shader.uniforms.wetMap={value:strands};
      shader.fragmentShader='uniform float wetAmount; uniform sampler2D wetMap;\n'+
        shader.fragmentShader.replace('#include <map_fragment>',
          '#include <map_fragment>\n diffuseColor.rgb*=1.0+wetAmount*(texture2D(wetMap,vMapUv).r-.74)*1.55;');
    };
    const paints=[];
    function bind(mesh,pattern,gloss) {
      const mat=mesh.material, color=mesh.geometry.attributes.color;
      const dry=color.array.slice(), damp=dry.slice();
      const {uv}=mesh.geometry.attributes;
      for(let i=0;i<color.count;i++){
        const k=pattern(i,uv.getX(i),uv.getY(i));
        for(let j=0;j<3;j++)damp[3*i+j]*=1-k*[1.05,1,.966][j];
      }
      paints.push({mat,color,dry,damp,rough:mat.roughness,gloss,emission:mat.emissiveIntensity});
    }
    bind(skinMesh,i=>tint[i],.72);
    wings.parts.forEach((part,i)=>{
      if(i%2)return;
      bind(part,(_,u,v)=>.42+.19*abs(2*u-1)+.055*sin(5*v+u*3),.54);
    });
    bind(tail.children[0],()=>.26,.72);
    tail.children[0].material.onBeforeCompile=skinMesh.material.onBeforeCompile;
    coverts.material.onBeforeCompile=skinMesh.material.onBeforeCompile;
    bind(coverts,()=>.18,.72);
    for(const leg of legs)bind(leg.hocks,()=>.29,.56);
    // Water beads follow actual covert vertices, including the mirrored
    // shoulder transform and any flex in the wing under them.
    const beads=[];
    const shine=new T.MeshPhongMaterial({color:0xc6e4eb,specular:0xffffff,
      shininess:74,transparent:true,opacity:.68,depthWrite:false});
    const seedDrop=new T.SphereGeometry(1,7,5), spot=new T.Object3D();
    for(const wing of wings.parts.filter(o=>o.material===wings.materials[1])){
      const surface=wing.geometry.attributes.position;
      const group=new T.InstancedMesh(seedDrop,shine,92);
      group.frustumCulled=false;
      wing.add(group);
      const samples=Array.from({length:92},()=>{
        const i=Math.floor(surface.count*(.5+.5*noise()));
        return [i,.005+.009*noise()];
      });
      beads.push(wet=>{
        group.visible=wet>0;
        if(!group.visible)return;
        for(let i=0;i<samples.length;i++){
          const [index,size]=samples[i];
          spot.position.fromBufferAttribute(surface,index);
          spot.scale.set(size,size*1.44,size).multiplyScalar(wet);
          spot.updateMatrix();
          group.setMatrixAt(i,spot.matrix);
        }
        group.instanceMatrix.needsUpdate=true;
      });
    }
    let last=-1;
    return wet=>{
      for(const place of beads)place(wet);
      moisture.value=wet;skinMesh.morphTargetInfluences[0]=wet;
      if(wet===last)return;
      last=wet;
      for(const {mat,color,dry,damp,rough,gloss,emission} of paints){
        for(let i=0;i<dry.length;i++)color.array[i]=lerp(dry[i],damp[i],wet);
        color.needsUpdate=true;
        mat.roughness=lerp(rough,gloss,wet);
        mat.emissiveIntensity=emission*(1-.77*wet);
      }
    };
  };
  // A shallow glazed dish. The waves, travelling crests and ballistic drops
  // use the same contact times as the bill and the wing beats above.
  window.boboWater=function(T,bird){
    const tub=new T.Group();
    tub.position.z=.20;
    bird.add(tub);
    function pottery(path,color,roughness=.3){
      const g=new T.LatheGeometry(path.map(([r,y])=>new T.Vector2(r,y)),96);
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness,side:T.DoubleSide}));
      tub.add(m);
    }
    pottery([[.001,-.085],[2.48,-.085],[2.63,-.055],[2.71,.032],[2.79,.302],
      [2.785,.371],[2.748,.406],[2.703,.41],[2.662,.382],[2.651,.326],[2.61,.155],
      [2.55,.06],[2.43,-.004],[.001,-.004]],0xe3eee6);
    pottery([[2.779,.245],[2.792,.304],[2.791,.334]],0x69a7a7);
    pottery([[2.767,.203],[2.771,.217]],0xa1c4bd);
    const R=2.64,H=.264;
    const pool=new T.RingGeometry(.0001,R,112,32);
    pool.rotateX(-PI/2);
    const xyz=pool.attributes.position;
    const tint=new T.Float32BufferAttribute(new Float32Array(xyz.count*3),3);
    pool.setAttribute('color',tint);
    const lake=new T.Mesh(pool,new T.MeshPhongMaterial({vertexColors:true,transparent:true,
      opacity:.63,specular:0xc4faff,shininess:52,depthWrite:false}));
    lake.renderOrder=1;
    tub.add(lake);
    const arc=new T.Object3D();
    const drops=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
      new T.MeshPhongMaterial({color:0x91c6d9,transparent:true,opacity:.83,
        shininess:90,specular:0xffffff,depthWrite:false}),280);
    drops.renderOrder=3;drops.frustumCulled=false;bird.add(drops);
    const events=[];
    for(const time of dips)events.push([time-.02,0,1.56,1]);
    for(const time of beats)for(const side of [-1,1])events.push([time,side*2.14,-.15,.84]);
    const waves=events.concat([[.92,.15,.38,.48],[7.49,-.17,.08,.46]]);
    const specks=[];
    const rand=i=>{const q=sin(i*422.73+7.8)*4127.89;return q-Math.floor(q);};
    for(const [t,x,z,k] of events){
      for(let i=0;i<17;i++){
        const a=i*2.4+t*5, r=rand(i+z*17);
        specks.push([t+.08*r,x,z,.93*cos(a),k*(1.42+2.39*r),1.31*sin(a),.021+.018*rand(i+t)]);
      }
    }
    const shakeSpray=[];
    for(let i=0;i<122;i++){
      const a=2.4*i, r=rand(i+1);
      shakeSpray.push([i<90?.3+.41*r:1.14+.23*r,.51*cos(a),.51*sin(a),
        (1.3+1.57*r)*cos(a),1.7*rand(i+9),2.45*sin(a),.014+.019*rand(i+12),.95+1.51*rand(i+4)]);
    }
    function spray(list,t,water){
      for(const [birth,x,z,dx,dy,dz,size,y] of list){
        const u=t-birth;
        if(u<0||u>.94)continue;
        const height=(y||H)+u*(dy-5.6*u);
        if(height<(water?H:0))continue;
        const length=Math.min(2.42,1+.35*abs(dy-11.2*u));
        arc.position.set(x+dx*u,height,z+dz*u);
        arc.scale.set(size,size*length,size);
        arc.rotation.set(dz*.24,0,-dx*.24);
        arc.updateMatrix();
        drops.setMatrixAt(drops.count++,arc.matrix);
      }
    }
    return (key,t,bottom)=>{
      const bath=key==='bath';
      tub.visible=bath&&!bottom;
      drops.count=0;
      if(bath)spray(specks,t,true);
      if(bath||key==='shake')spray(shakeSpray,t-(bath?7.55:0),bath);
      drops.visible=drops.count>0;
      if(drops.visible)drops.instanceMatrix.needsUpdate=true;
      if(!tub.visible)return;
      const active=waves.filter(e=>t>=e[0]&&t<e[0]+1.51);
      for(let i=0;i<xyz.count;i++){
        const x=xyz.getX(i),z=xyz.getZ(i);
        let y=.004*sin(4*x+tau*t/4)*sin(3*z-tau*t/8),foam=0;
        for(const [time,cx,cz,k] of active){
          const u=t-time,r=Math.sqrt((x-cx)**2+(z+.20-cz)**2);
          const a=(r-2.32*u)*13.4;
          const b=k*ease(u,0,.09)*(1-ease(u,.12,1.51))*Math.exp(-a*a*.021);
          const crest=cos(a)*b;
          y+=.027*crest;
          foam+=Math.max(0,crest)**3;
        }
        const shade=.94-.37*Math.exp(-1.8*(x*x+z*z));
        xyz.setY(i,H+y);
        tint.setXYZ(i,.168*shade+.54*foam,.431*shade+.35*foam,.54*shade+.23*foam);
      }
      xyz.needsUpdate=tint.needsUpdate=true;
      pool.computeVertexNormals();
    };
  };
})();