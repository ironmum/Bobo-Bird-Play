// Tabletop controller. Only the current action writes the pose. A new
// request replaces the destination, never an airborne landing or a grip.
window.startBoboTable=function({T,scene,camera,renderer,bird,articulate,shadow,canvas,torso,legs,...rig}){
  const {sin,cos,PI,abs,atan2}=Math;
  const {lerp,clamp,smoothstep:ease}=T.MathUtils;
  const V=T.Vector3,random=(a,b)=>lerp(a,b,Math.random());
  const pulse=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d);
  const delta=(a,b)=>atan2(sin(b-a),cos(b-a));
  const room=window.createBoboRoom(T,scene),{sites,hand,seeds}=room;
  const sound=window.BoboSound(), timing=window.BoboTiming;
  const daily=window.makeDailyStudy({T,...rig});
  const walk=window.makeWalkStudy({T,scene,torso,legs,bird,shadow});
  const hint=document.querySelector('p'),buttons=document.querySelectorAll('[data-mode]');
  const start=new V(),position=new V(),home=new V(),gate=new V(.78,0,sites.bath.z);
  const perch=sites.perch.clone();perch.z-=.177;
  const finger=new V(),grip=new V(),petPoint=new V();
  const shades=legs.map(l=>l.contact.material);
  shadow.renderOrder=1;
  for(const l of legs)l.contact.renderOrder=2;
  const display={},displayBase={};
  window.boboStudyPose('display',0,displayBase);
  let quietDisplay=false;
  let time=0,mode='pet',place='table',yaw=-.52,action={key:'idle',t:0,d:4},queue=[];
  let idleUntil=4.2,lastChoice='',blockedUntil=0,blink=1.7,look=2.3,angle=.23;
  let lastCall=-1,voice=-1,voiceEnd=-1,nextCall=random(6,14),reply=-3,reaction=0,direction=1;
  let caress=0,open=0,handAmount=0,holding=false,petUntil=-1;
  let orbit=0,elevation=.30,zoom=1,focus=new V(0,1.34,0),half=3.15;
  let handMode='',fingerReady=false,fingerDelay=0,pointer=null,stickNear=0;
  const grain=new T.Mesh(seeds.geometry,new T.MeshStandardMaterial({color:0xeab355}));
  grain.visible=false;scene.add(grain);
  const grainAt=new V();
  let nextMeal=random(52,100);
  const defaultHint='轻点波波，或在头顶轻轻滑动';
  function call(){
    if(quietDisplay||time<voiceEnd+.45)return;
    const n=window.BoboCalls.length;
    lastCall=(lastCall+1+Math.floor(Math.random()*(lastCall<0?n:n-1)))%n;
    voice=time;voiceEnd=time+window.BoboCalls[lastCall].length/64000;
    sound.sound('call',lastCall);nextCall=time+random(10,28);
  }
  function respond(){
    if(time-reply<.85)return;
    reaction=(reaction+1+Math.floor(Math.random()*6))%7;
    reply=time;direction=Math.random()<.5?-1:1;
    if(reaction<2)blink=time+.16;
    if(reaction===6||Math.random()<.2)call();
  }
  function choose(key){
    mode=key;
    for(const b of buttons)b.setAttribute('aria-pressed',String(key===b.dataset.mode));
  }
  function request(key){
    if(key===mode&&key!=='pet')key='pet';
    choose(key);
    queue=[];blockedUntil=time+3;
    pointer=null;
    if(key!=='finger')fingerReady=false;
    if(key==='feed'&&seeds.count<28)seeds.count=156;
    if(key==='pet')petUntil=-1;
    if(action.key==='sleep')action.wake=true;
    if(action.key==='idle')idleUntil=time;
  }
  for(const b of buttons)b.onclick=()=>request(b.dataset.mode);
  const poses=['breast','backGroom','underwing','stretchLeft','stretchRight','sleep'];
  function begin(key,d,data={}){
    start.copy(position);
    action={key,d,t:0,yaw,...data};
    if(key==='off')finger.copy(hand.position);
    if(key==='walk')action.d=walk.route(start.distanceTo(action.to),action.hop);
    if(key==='feed')action.bites=[.86,1.49,2.32,3.04,4.13];
    if(key==='bath')action.next=0;
  }
  function idle(delay=random(1.8,4.7)){
    begin('idle',Infinity);
    idleUntil=time+delay;
  }
  function add(key,d,data){queue.push([key,d,data]);}
  function turn(from,to){
    const dy=delta(from,to);
    const steps=Math.ceil(abs(dy)/.46)+1;
    if(abs(dy)>.012)add('turn',steps*.154,{dy,steps});
    return from+dy;
  }
  function travel(to,face,hop=false){
    let a=yaw;
    if(position.distanceTo(to)>.025){
      a=turn(a,atan2(to.x-position.x,to.z-position.z));
      add('walk',0,{to,hop});
    }
    if(face!==undefined)turn(a,face);
  }
  function turnSteps(p){
    const {t,d,steps,dy}=action;
    const u=t/d,k=Math.min(steps-1,Math.floor(u*steps)),v=u*steps-k;
    yaw=action.yaw+dy*ease(u,0,1);
    p.turn=.23*sin(PI*u)*Math.sign(dy);
    const lift=sin(PI*v)**2;
    p.bob=.016*lift;
    // Each foot keeps its world heading and position until its own swing.
    const feet=legs.map(({side},j)=>{
      const moving=(k%2)===j;
      const a=action.yaw+dy*ease(k+(moving?2*ease(v,0,1)-1:0),0,steps-1)-yaw;
      return {x:.476*cos(a)+side*.137*sin(a),z:.137*(cos(a)-1)-side*.476*sin(a),
        y:moving?.079*lift:0,angle:0,curl:moving?.074*lift:0,yaw:a};
    });
    return {feet,x:0,air:0};
  }
  function plan(){
    if(place==='finger'){
      if(mode!=='finger')add('off',.87,{to:home,dest:'table'});
      return;
    }
    if(place==='perch'){
      if(mode!=='pet'||time>=idleUntil)queueFlight(false);
      return;
    }
    if(place==='bath'){
      if(mode==='bath')add('bath',window.boboClips.bath.duration);
      else{turn(yaw,-PI/2);add('exit',1.12,{to:gate,dest:'table'});}
      return;
    }
    if(mode==='finger'){
      if(abs(delta(yaw,0))>.012){turn(yaw,0);return;}
      if(!fingerReady){
        home.copy(position);finger.set(clamp(position.x+.25,-1.3,.9),2.22,position.z+1.85);
        fingerReady=true;fingerDelay=time+.98;
      }
      if(time>fingerDelay&&handAmount>.97&&position.distanceTo(grip)<3.55)
        add('on',.95,{to:grip.clone(),dest:'finger'});
      return;
    }
    if(mode==='stick'){
      if(abs(delta(yaw,-.32))>.015)turn(yaw,-.32);
      return;
    }
    if(mode==='feed'||(time>=nextMeal&&seeds.count>=24&&time>Math.max(idleUntil,blockedUntil)&&!holding)){
      nextMeal=time+random(68,123);
      travel(sites.food,-PI/2);add('feed',5.32);return;
    }
    if(mode==='bath'){
      travel(gate,PI/2);add('enter',1.12,{to:sites.bath,dest:'bath'});
      turn(PI/2,0);return;
    }
    if(time<Math.max(idleUntil,blockedUntil)||holding||caress>.01||time<reply+.9)return;
    // Avoid consecutive repeats and reserve the central lane for walking.
    const options=['walk','walk','walk','walk','flight','watch','watch',...poses];
    const available=options.filter(k=>k!==lastChoice);
    const key=available[Math.floor(Math.random()*available.length)];
    lastChoice=key;
    if(key==='walk'){
      let goal;
      do goal=new V(random(-1.43,.7),0,random(-1.75,1.74));
      while(goal.distanceTo(position)<1);
      travel(goal,random(-.8,.58),Math.random()<.43);
    }else if(key==='watch'){
      turn(yaw,random(-1.17,1.17));look=time+.32;
    }else if(key==='flight'){
      queueFlight(true);
    }else{
      // Keep the long side stretch away from the crockery.
      if(key.startsWith('stretch')||key==='sleep')travel(new V(-.34,0,-.43),-.27);
      else turn(yaw,random(-1.14,-.35));
      add(key,key==='sleep'?11.64:daily.clips[key].duration);
    }
  }
  function finish(){
    const {key,to,dest}=action;
    if(to)position.copy(to);
    if(dest)place=dest;
    if(key==='turn')yaw=action.yaw+action.dy;
    if(key==='flight')yaw=dest==='perch'?0:-.52;
    if(key==='off')fingerReady=false;
    if(key==='bath'||key==='feed'){
      if(mode===key)choose('pet');
      if(key==='feed'&&mode==='pet')travel(new V(-.24,0,.05),-.48);
    }
    if(key==='exit'&&mode==='pet')turn(yaw,-.46);
    if(key==='sleep'){begin('wake',4.36);return;}
    idle(place==='perch'?random(3,7):undefined);
  }
  function schedule(dt){
    action.t+=dt;
    if(action.key==='sleep'&&action.wake&&action.t>=4.55)action.t=action.d;
    if(action.key!=='idle'&&action.t>=action.d)finish();
    if(action.key!=='idle'||(open>.002&&mode!=='stick')||caress>.05)return;
    if(!queue.length)plan();
    if(queue.length)begin(...queue.shift());
  }
  const events=[1.54,2.06,2.33,2.60,3.59,3.99,4.26,5.12,5.66,5.93,6.20,6.47,7.86,8.74];
  function bathe(t,p){
    const s=timing.actionTime('bath',t);
    window.boboStudyPose('bath',s,p);
    if(p.rinse)daily.afterBath(p);
    room.water('bath',s,false);
    while(action.next<events.length&&s>=events[action.next]){
      const i=action.next++;
      if(i>=12)sound.sound('shake');
      else if([0,1,4,5,7,8,10].includes(i))sound.sound('splash');
    }
  }
  function eat(t,p){
    const lean=pulse(t,.08,.71,4.57,5.14);
    let dip=0,bite=0,swallow=0;
    for(const [i,at] of action.bites.entries()){
      const u=t-at;
      dip+=pulse(u,-.285,-.015,.05,.347);
      bite+=pulse(u,-.12,-.018,.018,.104)+.49*pulse(u,.18,.23,.25,.315);
      swallow+=pulse(u,.27,.37,.39,.51);
      if(u>=0&&u<.39){
        grain.visible=true;
        grain.scale.set(.061,.033,.039);
        grainAt.set(0,2.472+.065*ease(u,.16,.39),1.269-.13*ease(u,.1,.39));
      }
      if(u>=0&&i===(action.eaten||0)){
        action.eaten=i+1;seeds.count=Math.max(0,seeds.count-4);
        sound.sound('peck');
      }
    }
    p.pitch=.568*lean+.347*dip-.076*swallow;
    p.shift=-.335*lean;p.bob=-.045*dip;
    p.nod=.16*lean+.275*dip-.15*swallow;
    p.drop=.019*dip;p.turn=.058*lean*sin(t*4.1);
    p.open=.39*bite;p.tail=-.19*lean-.088*dip;
    p.shut=.41*dip;p.incidence=-.31*lean;
  }
  function hop(t,p){
    const {d,to,key}=action;
    const u=clamp((t-.15)/(d-.34),0,1),lift=4*u*(1-u);
    const wing=key==='enter'||key==='exit';
    position.lerpVectors(start,to,ease(u,0,1));
    position.y=lerp(start.y,to.y,u)+lift*(wing?1.22:1.18);
    const press=pulse(t,0,.094,.1,.15)+pulse(t,d-.19,d-.132,d-.117,d);
    p.bob=-.107*press;p.pitch=.135*press+.139*lift;
    p.nod=-.86*p.pitch;p.tuck=.46*lift;p.tail=-.08*lift;
    p.span=(wing?.47:.24)*lift;p.stroke=lift*.4*sin(PI*u*3);
    if(!action.beat&&u>0){action.beat=true;sound.sound('wing');}
    return key==='on'?ease(u,.68,1):key==='off'?1-ease(u,0,.21):0;
  }
  // A short hop between table and perch, independent of the review clock.
  function queueFlight(out){
    const landing=out ? .84 : .78;
    if(out){
      home.set(0,0,.48);
      // At the back edge the first downstroke would sweep the crossbar.
      if(position.z<-.04)travel(home.clone(),-.32);
      else if(yaw<-.56||yaw>.45)turn(yaw,-.32);
    }
    add('flight',landing+.235,{landing,to:out?perch:home,dest:out?'perch':'table'});
  }
  function flight(t,p){
    const {landing,to,dest}=action,out=dest==='perch';
    const launch=.16,u=clamp((t-launch)/(landing-launch),0,1);
    const travel=ease(u+.36*u*(1-u),0,1);
    const push=pulse(t,0,.088,.092,launch);
    const settle=pulse(t,landing-.012,landing+.046,landing+.054,landing+.187);
    const bank=pulse(u,.06,.36,.56,.94);
    // On departure from the perch the rear claws must first clear the rod.
    const lift=out?pulse(u,.035,.29,.62,.93):pulse(u,.15,.39,.62,.93);
    position.lerpVectors(start,to,travel);
    position.y+=4*u*(1-u)*(out?1.29:1.31);
    position.z+=.98*sin(PI*travel);
    const heading=out?-1.94:.96;
    yaw=lerp(action.yaw,heading,ease(u,out ? .135 : .05,.42));
    yaw=lerp(yaw,out?0:-.52,ease(u,.53,.97));
    bird.rotation.z=(out?.094:-.092)*bank;

    // Strong first downstroke, quicker beats under power, then a
    // shallower braking beat. The wrist leads the feather tips.
    const cycles=out?5:4;
    const phase=cycles*(u+.18*u*(1-u));
    const beat=2*PI*phase;
    const stroke=pulse(t,.067,launch,landing,landing+.115);
    // Clear the water rim on opening and stay above the bar on the turn.
    const power=.302+.212*ease(u,.27,.46)-.217*ease(u,.61,1);
    p.span=pulse(t,.043,.191,landing+.04,landing+.223);
    p.raise=.39*sin(PI*p.span);
    p.stroke=stroke*(.16+power*cos(beat));
    p.lag=.18*stroke*sin(beat);
    p.bob=-.11*push-.088*settle+.024*lift*cos(beat-.9);
    p.pitch=.135*push+.447*lift+.075*settle;
    p.nod=-.82*p.pitch+.061*push;
    p.tail=-.14*lift+.19*pulse(u,.61,.91,.94,1)-.062*push;
    p.fan=.33*bank;
    p.tuck=.953*lift;
    const down=Math.floor(phase);
    if(u>0&&u<1&&action.beat!==down){
      action.beat=down;sound.sound('wing');
    }
    return out?ease(t,landing-.035,landing+.051):1-ease(t,.113,launch+.025);
  }
  const ndc=new T.Vector2(),ray=new T.Raycaster(),headCentre=new V(),tip=new V(),aim=new V();
  const right=new V(),up=new V(),outward=new V(),temp=new V();
  const picks=new Map(),origin=new T.Vector2();
  let drag='',moved=false,spread=0;
  function point(x,y){
    const b=canvas.getBoundingClientRect();
    ndc.set(2*(x-b.left)/b.width-1,1-2*(y-b.top)/b.height);
    ray.setFromCamera(ndc,camera);
  }
  function project(at,to){
    const d=temp.subVectors(at,ray.ray.origin).dot(ray.ray.direction);
    ray.ray.at(d,to);
  }
  function nearHead(){
    project(headCentre,aim);return aim.distanceTo(headCentre)<.72;
  }
  function picked(){
    if(nearHead())return 'bird';
    const hit=ray.intersectObjects(room.targets.filter(o=>o.visible),true)[0];
    const body=new T.Sphere(temp.set(0,1.29,.13).applyQuaternion(bird.quaternion).add(bird.position),.91);
    if(ray.ray.intersectsSphere(body))return 'bird';
    let obj=hit?.object;
    while(obj&&!obj.userData.kind)obj=obj.parent;
    return obj?.userData.kind;
  }
  const pinch=()=>{const [a,b]=picks.values();return Math.hypot(a.x-b.x,a.y-b.y);};
  function aimTool(e,dx=0,dy=0){
    pointer={x:e.clientX,y:e.clientY};
    if(mode==='finger'&&fingerReady&&place!=='bath'&&!['on','off'].includes(action.key)){
      project(finger,aim);
      const moving=place==='finger';
      const unit=2*half/canvas.clientHeight;
      if(moving){
        finger.x=clamp(finger.x+dx*unit,-2.1,1.74);
        finger.y=clamp(finger.y-dy*unit,2.19,3.35);
      }else{
        finger.x=clamp(aim.x,home.x-1.8,Math.min(1.4,home.x+1.8));
        finger.y=clamp(aim.y,2.19,2.6);
      }
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    e.preventDefault();canvas.setPointerCapture(e.pointerId);
    point(e.clientX,e.clientY);
    picks.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
    if(picks.size>=2){drag='zoom';spread=pinch();holding=false;return;}
    moved=false;origin.set(e.clientX,e.clientY);
    const kind=picked();
    if(e.button!==0||e.shiftKey)drag='orbit';
    else if(mode==='stick'||mode==='finger'){drag='tool';aimTool(e);}
    else if(kind==='bird'){drag='pet';holding=true;blockedUntil=time+2;
      if(action.key==='sleep')action.wake=true;
    }else drag=kind||'orbit';
  });
  canvas.addEventListener('pointermove',e=>{
    point(e.clientX,e.clientY);
    const prev=picks.get(e.pointerId);
    if(!prev){
      if(e.pointerType==='mouse'&&mode==='stick')aimTool(e);
      return;
    }
    const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
    prev.set(e.clientX,e.clientY);
    if(picks.size>=2){
      const d=pinch();zoom=clamp(zoom*d/Math.max(1,spread),.69,1.75);spread=d;return;
    }
    if(prev.distanceTo(origin)>5)moved=true;
    if(drag==='pet'&&moved&&nearHead()&&mode==='pet'){
      petUntil=time+.52;blockedUntil=time+2.4;direction=dx>0?1:-1;
      project(headCentre,petPoint);
    }else if(drag==='tool')aimTool(e,dx,dy);
    else if(moved&&drag!=='pet'&&drag!=='zoom'){
      orbit=clamp(orbit-dx*.008,-1.18,1.18);
      elevation=clamp(elevation+dy*.006,.09,.91);
    }
  });
  function release(e){
    if(!picks.delete(e.pointerId))return;
    holding=false;
    if(picks.size)return;
    if(!moved&&e.type==='pointerup'){
      if(drag==='food'||drag==='bath')request(drag==='food'?'feed':'bath');
      if(drag==='pet'&&action.key==='idle')respond();
      if(drag==='perch'&&mode==='pet'&&action.key==='idle'){
        if(place==='perch')idleUntil=time;
        else if(place==='table'){queueFlight(true);}
      }
    }
    if(mode==='stick'&&e.pointerType==='touch')pointer=null;
    drag='';
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerleave=()=>{if(!picks.size&&mode==='stick')pointer=null;};
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();zoom=clamp(zoom*Math.exp(-.0013*e.deltaY),.69,1.75);
  },{passive:false});
  canvas.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)respond();}
    if(e.key==='Escape')request('pet');
  };
  document.querySelector('#reset').onclick=()=>{zoom=1;orbit=0;elevation=.30;};
  for(const name of ['pointerdown','keydown'])window.addEventListener(name,sound.unlock,{capture:true});
  window.addEventListener('blur',()=>{holding=false;pointer=null;picks.clear();});
  function keepOutside(centre,radius){
    temp.subVectors(tip,centre);
    const depth=temp.dot(outward);
    const inside=radius*radius-temp.lengthSq()+depth*depth;
    if(inside>0&&depth<Math.sqrt(inside))tip.addScaledVector(outward,Math.sqrt(inside)-depth);
  }
  const chestCentre=new V();
  function updateTool(dt){
    const resting=action.key==='idle',on=place==='finger'||action.key==='on'||action.key==='off';
    const active=on?'finger':resting&&place==='table'?
      mode==='finger'&&fingerReady?'finger':mode==='stick'?'stick':
      mode==='pet'&&time<petUntil?'pet':'':'';
    if(!handMode||handAmount<.005)handMode=active;
    handAmount=clamp(handAmount+dt*(active&&active===handMode?3.4:-4.7),0,1);
    const shown=ease(handAmount,0,1);
    hand.visible=shown>0;
    stickNear=0;
    if(hand.visible){
      room.tool(handMode==='stick');
      hand.rotation.set(0,0,0);
      if(handMode==='finger'){
        if(action.key==='on')finger.copy(action.to).z+=.172;
        grip.copy(finger);grip.z-=.172;
        if(place==='finger'&&resting){
          position.lerp(grip,1-Math.exp(-dt*10));
          hand.position.copy(position);hand.position.z+=.172;
        }else hand.position.copy(finger);
        hand.position.x+=7*(1-shown);
      }else{
        hand.rotation.y=orbit-.53;
        if(handMode==='stick'){
          if(pointer){
            point(pointer.x,pointer.y);project(headCentre,aim);
            const r=aim.distanceTo(headCentre);
            aim.addScaledVector(outward,Math.sqrt(Math.max(.59**2,.79**2-r*r)));
          }else aim.copy(headCentre).addScaledVector(right,2.78).addScaledVector(outward,.6);
          if(handAmount<=dt*3.5)tip.copy(aim);
          tip.lerp(aim,1-Math.exp(-15*dt));
          // Keep the nib outside the face, including on fast crosswise swipes.
          tip.y=Math.max(1.37,tip.y);
          chestCentre.set(0,1.36,.27).applyQuaternion(bird.quaternion).add(position);
          keepOutside(chestCentre,1.02);
          keepOutside(headCentre,.79);
          hand.position.copy(tip).sub(temp.copy(room.tip).applyQuaternion(hand.quaternion));
          if(mode==='stick')stickNear=(1-ease(tip.distanceTo(headCentre),.82,2.58))*shown;
        }else{
          aim.copy(petPoint).sub(headCentre);
          const x=clamp(aim.dot(right),-.38,.38);
          aim.copy(headCentre).addScaledVector(right,x).addScaledVector(up,.41)
            .addScaledVector(outward,Math.sqrt(.68**2-.41**2-x*x));
          hand.position.copy(aim).sub(temp.set(-1.26,-.24,.02).applyQuaternion(hand.quaternion));
        }
        hand.position.addScaledVector(right,(1-shown)*4.6);
      }
    }
    open=lerp(open,stickNear,1-Math.exp(-dt*(stickNear>open?9:6.5)));
    if(stickNear>0&&!quietDisplay){
      quietDisplay=true;
      nextCall=Infinity;
      voiceEnd=-1;
      sound.cancelCalls();
    }else if(quietDisplay&&!stickNear&&open<=.002){
      open=0;
      quietDisplay=false;
      nextCall=time+random(10,28);
    }
    caress=lerp(caress,active==='pet'?shown:0,1-Math.exp(-dt*11));
  }
  function relax(p){
    if(time>blink+.19)blink=time+random(1.9,5.6);
    if(time>look+2){look=time+random(1.1,4.6);angle=random(.15,.34)*(Math.random()<.5?1:-1);}
    if(time>nextCall&&mode!=='bath'&&mode!=='feed')call();
    const t=time-reply,k=pulse(t,0,.29,.36,.83);
    const sway=reaction===5?direction*k*sin(2*PI*t/.83):0;
    const watch=pulse(time-look,0,.49,1.21,2),breath=sin(time*2.3);
    const nod=reaction===0?k:0,rise=reaction===3?k:0;
    p.shut=Math.max(pulse(time-blink,0,.078,.09,.19),caress);
    p.tilt=angle*watch+.026*sway+(reaction===2?direction*.158*k:0)+.117*caress*sin(time*6);
    p.turn=.22+.114*nod+.046*sway-.63*angle*watch+.115*caress*direction;
    p.nod=-.105*nod-.008*breath-.04*rise+(reaction===1?.032*k:0)+.178*caress;
    p.bob=.009*breath+.036*rise-.077*caress;
    p.roll=.022*sway+.032*caress*sin(time*6);
    p.ruffle=reaction===4?k:0;
    // Counter-rotate part of the body pitch at the neck. Leave both
    // footholds fixed as the rump rises and the head reaches forward.
    const lean=open*(1.16-.16*open),fan=open*(.77+.23*open);
    p.pitch=.707*lean;
    p.shift=-.554*lean;
    p.bob-=.028*lean;
    p.drop=.223*lean;
    p.retract=.17*lean;
    p.nod-=.493*lean;
    p.turn*=1-.72*lean;
    p.tilt*=1-.8*lean;
    p.tail=.585*fan;
    p.span=open;
    p.raise=.29*fan+.115*sin(PI*open);
    p.sweep=.18*fan;
    p.incidence=-.23*lean;
    p.drawBack=lean*fan;
    // Layer just the study's movement onto the distance-controlled pose.
    if(open>0){
      window.boboStudyPose('display',time,display);
      const amount=ease(open,.08,.9);
      const flutter=(display.tail-displayBase.tail)*amount;
      p.tail+=flutter;
      p.raise+=(display.raise-displayBase.raise)*amount;
      p.bob+=(display.bob-displayBase.bob)*amount+.52*flutter;
      p.roll+=display.roll*amount+.36*flutter;
    }
    if(time<voiceEnd)p.open=.32*sin(PI*(time-voice)/(voiceEnd-voice))**2;
  }
  function cameraPose(dt,p){
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1,aspect=w/h;
    const wide=w>h&&h<=520,air=action.key==='flight',bathing=place==='bath'||['enter','exit'].includes(action.key);
    const target=aim.copy(position);
    if(mode==='feed'||action.key==='feed')target.x-=.69;
    if(place==='finger'){
      target.x=lerp(home.x,position.x,.51);
      target.y=lerp(2.4,position.y,.32);
    }
    if(bathing)target.lerp(sites.bath,.29);
    if(mode==='finger'&&place==='table'&&fingerReady)target.lerp(finger,.21);
    if(action.key==='on'||action.key==='off')target.y=lerp(position.y,1.68,.23);
    // Lead the fast upstroke, then ease the framing back after contact.
    const flying=air?pulse(action.t,0,.14,action.landing-.07,action.d):0;
    target.y+=1.07*flying;
    target.y+=1.21-(p.sleep||0)*.24+(wide?.13:0);
    const extent=Math.max(3.04,(bathing?3.3:mode==='feed'?2.83:2.09)/aspect,
      (2.05+2.86*Math.max(p.span,flying))/aspect,3.04+1.22*flying);
    const targetHalf=extent/zoom*(wide? .89:1);
    half=lerp(half,targetHalf,1-Math.exp(-dt*(air?22:mode==='stick'?12:5.8)));
    focus.lerp(target,1-Math.exp(-dt*(air?16:7.7)));
    outward.set(sin(orbit)*cos(elevation),sin(elevation),cos(orbit)*cos(elevation));
    right.set(cos(orbit),0,-sin(orbit));up.crossVectors(outward,right);
    camera.position.copy(focus).addScaledVector(outward,14);camera.lookAt(focus);
    Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half});
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function resize(){
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1;
    renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2600000/(w*h))));
    renderer.setSize(w,h,false);
    cameraPose(1,{span:0});
  }
  window.addEventListener('resize',resize);resize();
  const messages={walk:'走几步，看看周围',flight:'波波正在飞翔',breast:'梳梳胸前的绒羽',
    backGroom:'正在整理背羽',underwing:'正在梳理翅膀',stretchLeft:'伸个懒腰',stretchRight:'伸个懒腰',
    sleep:'波波睡着了，轻点唤醒',wake:'慢慢醒来',feed:'正在吃小米',bath:'洗个澡，再梳梳毛',
    enter:'跳进水盆',exit:'跳回桌面',on:'跳上手指',off:'跳回桌面'};
  function status(){
    let text=messages[action.key];
    if(!text){
      if(place==='perch')text='歇一会儿，轻点栖木飞回来';
      else if(mode==='stick')text='移动小棍，靠近波波试试';
      else if(mode==='finger')text=place==='finger'?'拖动手指 · 再点手指放下波波':'把手指移近波波';
      else if(mode==='feed')text='去吃点小米';
      else if(mode==='bath')text='去洗个澡';
      else if(caress>.2)text='波波放松地闭上了眼睛';
      else text=time<9?defaultHint:'拖动空白处旋转 · 滚轮或双指缩放';
    }
    if(action.key!=='idle'&&mode!=='pet'&&mode!==action.key&&!['turn','walk','enter','on'].includes(action.key)){
      const name=Array.from(buttons).find(b=>b.dataset.mode===mode).textContent;
      text+=' · 接下来'+name;
    }
    if(hint.textContent!==text)hint.textContent=text;
  }
  const idleFields=['nod','turn','tilt','bob','roll','shut','ruffle','span','raise','pitch','open','shift','drop','retract','tail','sweep','incidence','drawBack'];
  let leaving={},wasIdle=true;
  function update(dt){
    time+=dt;
    schedule(dt);
    const {key,t,d}=action;
    grain.visible=false;
    const resting=key==='idle';
    updateTool(dt);
    const p={roll:0,pitch:0,bob:0,nod:0,turn:0,tilt:0,open:0,tail:0,fan:0,ruffle:0,
      span:0,stroke:0,lag:0,stride:0,tuck:0,rest:0,step:0,shut:0,wet:0};
    let gait,grasp=place==='perch'||place==='finger'?1:0;
    bird.rotation.z=0;
    if(resting){
      relax(p);
      const k=ease(t,0,.32);
      for(const f of idleFields)p[f]=(p[f]||0)*k;
      leaving={...p};
    }else if(key==='turn'){
      gait=turnSteps(p);
    }else if(key==='walk'){
      gait=walk.sample(t,p);
      position.copy(start).add(temp.set(sin(yaw),0,cos(yaw)).multiplyScalar(gait.z));
    }else if(key==='flight')grasp=flight(t,p);
    else if(key==='feed')eat(t,p);
    else if(key==='bath')bathe(t,p);
    else if(daily.clips[key])gait=daily.sample(key,t,p);
    else grasp=hop(t,p);
    if(!resting){
      if(wasIdle)action.residual=leaving;
      if(action.residual&&t<.26){
        for(const f of idleFields)p[f]=(p[f]||0)+(action.residual[f]||0)*(1-ease(t,0,.26));
      }
    }
    wasIdle=resting;
    const routine=daily.clips[key]||p.rinse;
    if(!routine)daily.reset();
    if(key!=='bath'&&room.wet)room.water('bath',0,false);
    room.wet=key==='bath';
    bird.position.copy(position);bird.rotation.y=yaw;
    for(const l of legs){l.ankle.quaternion.identity();l.palm.quaternion.identity();}
    articulate(p);
    if(routine)daily.apply(p);
    if(gait)walk.plant(gait);
    for(const [i,l] of legs.entries()){
      if(grasp>0){
        const curl=place==='perch'||action.dest==='perch' ? .62 : .55;
        l.toes.morphTargetInfluences[0]=lerp(l.toes.morphTargetInfluences[0],curl,grasp);
      }
      l.contact.visible=position.y<.015;
      if(!gait){l.contact.material=shades[i];l.contact.position.set(l.side*.48,0,.16);}
      // The walk solver also resets this plane to the support surface.
      l.contact.position.y=.005;
    }
    shadow.position.set(position.x,.009,position.z);
    shadow.material.opacity=(1-.64*ease(gait?.air||0,0,.35))*(1-.93*ease(position.y,0,1.84));
    if(grain.visible)grain.position.copy(rig.head.localToWorld(grainAt));
    cameraPose(dt,p);
    headCentre.set(0,.3525,.075).applyQuaternion(rig.neck.quaternion).add(rig.neck.position)
      .applyQuaternion(torso.quaternion).add(torso.position).applyQuaternion(bird.quaternion).add(position);
    status();
  }
  let previous;
  function frame(now){
    if(!document.hidden){
      update(previous===undefined?0:Math.min(action.key==='flight' ? .04 : .06,(now-previous)*.001));
      renderer.render(scene,camera);
    }
    previous=now;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
};
