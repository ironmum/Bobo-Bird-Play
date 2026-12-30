// Shared gait. Footprints are evaluated from the playhead, including when
// scrubbing backwards. Distances are in model units along the bird's +Z axis.
window.makeWalkStudy=function({T,scene,torso,legs,bird,shadow,redraw}){
  const {sin,cos,PI,sqrt}=Math;
  const {lerp,clamp,smoothstep:ease}=T.MathUtils;
  const get=id=>document.getElementById(id);
  const tools=get('walkTools'), panel=get('walkSettings');
  const sliders=panel?Array.from(panel.querySelectorAll('input')):[];
  const config={cadence:5.2,stride:1,sway:1,height:1,hops:2},clip={label:'走路',duration:0};
  let forward=false, distance=0, events=[];
  function schedule(runs=[6,8,5,7]){
    events=[];
    let time=0,side=0,z=0;
    const tracks=[0,0];
    // Unequal runs, short gathers and two different hop accents by default.
    for(const [k,count] of runs.entries()){
      const start=time, run=[];
      for(let i=0;i<count;i++){
        const nearEnd=i===count-1;
        const beats=1+.077*sin(1.71*i+k*3)+.049*cos(i*2.87+k)+(nearEnd?.11:0);
        const dt=beats/config.cadence;
        const length=.34*config.stride*(1+.066*sin(2.7*i+k*2.13));
        const from=tracks[side],to=nearEnd?z:z+length;
        const step={time,dt,side,from,to,fixed:tracks[1-side],
          a:(from+tracks[1-side])/2,b:(to+tracks[1-side])/2};
        tracks[side]=z=to;
        time+=dt;side=1-side;
        run.push(step);
      }
      // Match the centre's speed across consecutive contacts. The support
      // foot stays at its footprint throughout the opposite leg's swing.
      for(let i=0;i<run.length;i++){
        const s=run[i],prev=run[i-1],next=run[i+1];
        s.inSpeed=prev?(s.b-prev.a)/(s.dt+prev.dt):0;
        s.outSpeed=next?(next.b-s.a)/(next.dt+s.dt):0;
        s.start=start;s.end=time;
        events.push(s);
      }
      if([0,2,1,3][k]<config.hops){
        const flight=.193*sqrt(config.height)*(k===2?.91:1);
        const jump=.66*config.stride*(k===2?.86:1);
        const dt=.16+flight+.175;
        events.push({time,dt,z,jump,flight});
        time+=dt;z+=jump;tracks.fill(z);
      }else{
        const dt=k===3?.32:.15;
        events.push({time,dt,z});time+=dt;
      }
    }
    distance=z;clip.duration=time;
  }
  function configure(){
    for(const s of sliders){
      const numeric=+s.value,percent=!['cadence','hops'].includes(s.name);
      config[s.name]=percent?numeric/100:numeric;
      s.nextElementSibling.textContent=percent?numeric+'%':s.name==='hops'?numeric+' 次/轮':numeric.toFixed(1)+' 步/秒';
    }
    schedule();
  }
  function togglePanel(open){
    panel.hidden=!open;
    get('tuneWalk').setAttribute('aria-expanded',String(open));
  }
  if(tools){
    configure();
    for(const s of sliders)s.oninput=()=>{configure();redraw();};
    get('resetWalk').onclick=()=>{
      for(const s of sliders)s.value=s.defaultValue;
      configure();redraw();
    };
    for(const id of ['forward','inPlace'])get(id).onclick=()=>{
      forward=id==='forward';
      get('forward').setAttribute('aria-pressed',String(forward));
      get('inPlace').setAttribute('aria-pressed',String(!forward));
      redraw();
    };
    function showPanel(open){
      togglePanel(open);redraw();
    }
    get('tuneWalk').onclick=()=>showPanel(panel.hidden);
    document.addEventListener('pointerdown',e=>{
      if(!panel.hidden&&!tools.contains(e.target))showPanel(false);
    });
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)showPanel(false);});
  
  }
  // Fit complete runs to a tabletop route, including a final gathering step.
  function route(length,hop=false){
    config.stride=1;
    config.hops=hop&&length>1.3?1:0;
    const count=Math.max(1,Math.round((length-.66*config.hops)/.34));
    const runs=config.hops&&count>4?[count-1,3]:[count+1];
    schedule(runs);
    config.stride=length/distance;
    schedule(runs);
    return clip.duration;
  }

  function sample(t,p){
    const e=events.find(a=>t<a.time+a.dt)||events[events.length-1];
    const at=t-e.time,u=clamp(at/e.dt,0,1);
    const phase=t*2*PI/clip.duration;
    const feet=[{z:0,y:0,angle:0,curl:0},{z:0,y:0,angle:0,curl:0}];
    let z=e.z,x=0,air=0;
    p.shut=ease(t,.39*clip.duration,.39*clip.duration+.059)
      -ease(t,.39*clip.duration+.077,.39*clip.duration+.149);
    p.turn=.045*sin(phase*2)+.03*sin(phase*5);
    if(e.side!==undefined){
      const dir=e.side?1:-1;
      const run=ease(t,e.start,e.start+.20)*(1-ease(t,e.end-.21,e.end));
      z=lerp(e.a,e.b,ease(u,0,1))+e.dt*u*(1-u)*((1-u)*e.inSpeed-u*e.outSpeed);
      const v=clamp((u-.065)/.85,0,1),swing=sin(PI*v)**2;
      const foot=feet[e.side];
      foot.z=lerp(e.from,e.to,ease(v,0,1))-z;
      feet[1-e.side].z=e.fixed-z;
      foot.y=(.096+.019*run)*swing;
      foot.angle=.155*sin(2*PI*v)*swing;
      foot.curl=.079*swing;
      const transfer=dir*sin(PI*u)*run*config.sway;
      x=-.031*transfer;
      p.roll=.022*transfer;
      p.tilt=-p.roll*.72;
      p.bob=run*(-.046+.032*sin(PI*u)**2);
      p.pitch=run*(.088-.013*sin(2*PI*u));
      // Brief head hold over the planted foot, followed by a quick reach.
      p.retract=.045*run*sin(2*PI*u);
      p.nod=-.83*p.pitch+.022*run*sin(2*PI*u-.6);
      p.drop=.016*run*sin(PI*u)**2;
      p.tail=run*(-.039+.038*sin(2*PI*u-.83));
      p.fan=-.34*transfer;
    }else if(e.jump){
      const v=clamp((at-.16)/e.flight,0,1);
      const lift=4*v*(1-v),land=.16+e.flight;
      const crouch=ease(at,0,.095)-ease(at,.095,.16);
      const cushion=ease(at,land,land+.063)-ease(at,land+.063,e.dt);
      const push=ease(at,.105,.16)-ease(at,land,land+.065);
      const active=ease(at,0,.135)-ease(at,land,e.dt);
      air=lift*5.95*e.flight**2;
      // Match takeoff and landing velocity to the parabolic flight. Feet
      // stay at the original footprints during push and at the new ones
      // during compression, while the body moves through both contacts.
      const launch=clamp((at-.105)/.055,0,1);
      const brake=clamp((land+.065-at)/.065,0,1);
      const velocity=e.jump/(e.flight+.060);
      const offset=velocity*(.0275*launch**2-.060*v+.0325*(1-brake)**2);
      z=e.z+e.jump*v+offset;
      for(const foot of feet){
        foot.z=-offset-.052*sin(2*PI*v)*lift;
        foot.y=air+.076*lift;
        foot.angle=.18*lift*(1-v);
        foot.curl=.103*lift;
      }
      const contactSpeed=4*5.95*e.flight;
      p.bob=air+.042*push-.099*crouch-.087*cushion-contactSpeed*
        (.055*launch**2*(1-launch)+.065*brake**2*(1-brake));
      p.pitch=.098*active+.091*crouch+.052*cushion;
      p.nod=-.72*p.pitch+.064*crouch-.046*lift;
      p.drop=.093*crouch+.048*cushion;
      p.tail=-.097*crouch+.076*lift-.07*cushion;
    }
    return {z,x,air,feet};
  }

  // Two rigid links with the ankle bending back. Solve in bird space so
  // the stance foot remains level through sideways transfer and body pitch.
  const V=T.Vector3,Q=T.Quaternion;
  const upper=new Q(),lower=new Q(),inv=new Q();
  const base=new V(),axis=new V(),knee=new V(),pole=new V(),v=new V();
  const chain=legs.map(leg=>{
    const a=leg.ankle.position,b=leg.palm.position;
    const mark=leg.contact, original=mark.material;
    return {...leg,a:a.length(),b:b.length(),u:a.clone().normalize(),v:b.clone().normalize(),
      floor:-leg.toes.geometry.boundingBox.min.y,original,shade:original.clone()};
  });
  function placeFoot(leg,goal){
    const {hip,ankle,palm,toes,side,standingY,a,b,contact,shade}=leg;
    hip.position.set(side*(goal.hipX??.31),standingY+(goal.hipY||0),.04);
    base.copy(hip.position).applyQuaternion(torso.quaternion).add(torso.position);
    axis.set(side*(goal.x??.476),leg.floor+goal.y,.137+goal.z).sub(base);
    const d=axis.length();
    axis.divideScalar(d);
    const along=(a*a-b*b+d*d)/(2*d);
    // A fixed rearward pole avoids a knee flip at long strides.
    pole.set(side*.02,0,-1);
    pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    knee.copy(axis).multiplyScalar(along).addScaledVector(pole,sqrt(Math.max(0,a*a-along*along)));
    upper.setFromUnitVectors(leg.u,v.copy(knee).normalize());
    lower.setFromUnitVectors(leg.v,v.copy(axis).multiplyScalar(d).sub(knee).normalize());
    hip.quaternion.copy(inv.copy(torso.quaternion).invert()).multiply(upper);
    ankle.quaternion.copy(upper).invert().multiply(lower);
    palm.quaternion.copy(lower).invert();
    if(goal.yaw)palm.rotateY(goal.yaw);
    palm.rotateX(goal.angle);
    toes.morphTargetInfluences[0]=goal.curl;
    contact.position.set(side*(goal.x??.48),0,.16+goal.z);
    contact.material=shade;
    shade.opacity=1-ease(goal.y,0,.19);
  }

  function plant(state){
    torso.position.x+=state.x;
    chain.forEach((leg,i)=>placeFoot(leg,state.feet[i]));
  }
  if(!tools)return {route,sample,plant};

  // A faint pair of ground rulers makes real displacement visible even
  // with a tracking camera. Spacing divides the travelled distance exactly.
  const ticks=[];
  for(const side of [-1,1])for(let i=-48;i<=80;i++){
    ticks.push(side*.93,-.004,i,side*(i%4===0?1.26:1.06),-.004,i);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(ticks,3));
  const track=new T.LineSegments(geometry,new T.LineBasicMaterial({
    color:0x546777,transparent:true,opacity:.31,depthWrite:false
  }));
  track.visible=false;scene.add(track);
  let applied=false;
  function apply(state,bottom){
    applied=true;
    plant(state);
    const z=forward&&!state.stationary?state.z:0;
    bird.position.set(0,0,z).applyQuaternion(bird.quaternion);
    shadow.position.copy(bird.position);shadow.position.y=-.002;
    shadow.material.opacity=1-.6*ease(state.air,0,.35);
    track.visible=forward&&!state.stationary&&!bottom;
    track.quaternion.copy(bird.quaternion);
    track.scale.z=distance/32;
    const lead=.52*sin(PI*z/distance)**2;
    return new V(0,0,z-lead).applyQuaternion(bird.quaternion);
  }
  function reset(){
    if(!applied)return;
    for(const {ankle,palm,contact,original,side} of chain){
      ankle.quaternion.identity();palm.quaternion.identity();
      contact.position.set(side*.48,0,.16);contact.material=original;
    }
    applied=false;track.visible=false;
  }
  function controls(show){
    tools.hidden=!show;
    if(!show)togglePanel(false);
  }
  return {clip,controls,sample,apply,reset};
};