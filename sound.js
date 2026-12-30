// Short recorded calls plus non-tonal contact sounds. No network or mic.
window.BoboSound = function () {
  const button=document.querySelector('#mute'), slider=document.querySelector('#volume');
  let ctx, master, noise, calls, muted=false;
  const voices=new Map();
  function cancelCalls(){
    for(const [voice,level] of voices){
      const now=ctx.currentTime;
      level.gain.setTargetAtTime(0,now,.004);
      voice.stop(now+.024);
    }
    voices.clear();
  }
  function setLevel() {
    if (master) master.gain.setTargetAtTime(muted?0:+slider.value,ctx.currentTime,.014);
    const silent=muted || +slider.value===0;
    button.setAttribute('aria-pressed',String(silent));
    button.setAttribute('aria-label',silent?'打开声音':'静音');
  }
  function unlock() {
    const Audio=window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      ctx=new Audio();
      master=ctx.createGain();
      master.connect(ctx.destination);
      master.gain.value=0;
      calls=window.BoboCalls.map(base64=>{
        const raw=atob(base64), buffer=ctx.createBuffer(1,raw.length/2,24000);
        const samples=buffer.getChannelData(0);
        for (let i=0;i<samples.length;i++) {
          const s=(raw.charCodeAt(2*i) | raw.charCodeAt(2*i+1)<<8)<<16>>16;
          samples[i]=s/32768*Math.min(1,i/240,(samples.length-i)/240);
        }
        return buffer;
      });
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const data=noise.getChannelData(0);
      for (let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      setLevel();
    }
    if (ctx.state!=='running') ctx.resume().catch(()=>{});
  }
  button.onclick=()=>{
    unlock();
    muted=!muted;
    if (+slider.value===0) { slider.value=.55; muted=false; }
    setLevel();
  };
  slider.oninput=()=>{unlock();muted=false;setLevel();};
  setLevel();
  function sound(type,id=0) {
    if (!ctx || ctx.state!=='running' || muted || +slider.value===0) return;
    const t=ctx.currentTime;
    if (type==='call') {
      const voice=ctx.createBufferSource();
      voice.buffer=calls[id];
      const level=ctx.createGain();
      voice.connect(level).connect(master);
      voices.set(voice,level);
      voice.onended=()=>voices.delete(voice);
      voice.start();
      return;
    }
    function tap(delay,duration,from,to,gain,q) {
      const s=ctx.createBufferSource(), band=ctx.createBiquadFilter(), env=ctx.createGain();
      const start=t+delay;
      s.buffer=noise;
      band.type='bandpass';
      band.Q.value=q;
      band.frequency.setValueAtTime(from,start);
      band.frequency.exponentialRampToValueAtTime(to,start+duration);
      env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(gain,start+duration*.16);
      env.gain.exponentialRampToValueAtTime(.0001,start+duration);
      s.connect(band).connect(env).connect(master);
      s.start(start,Math.random()*.4,duration);
    }
    if (type==='wing') {
      tap(0,.16,760,135,.52,.8);
      tap(.022,.14,2400,420,.11,.8);
    } else if (type==='peck') {
      tap(0,.052,3500,870,.54,3);
      tap(.044,.068,4600,1800,.18,1.3);
    } else if (type==='splash') {
      tap(0,.36,2900,440,.26,.55);
      for(let i=0;i<8;i++) {
        const f=500+Math.random()*1900;
        tap(Math.random()*.21,.089,f,f*2.1,.35,14);
      }
    } else if(type==='shake') tap(0,.32,1600,4200,.18,.65);
  }
  return {unlock,sound,cancelCalls};
};
