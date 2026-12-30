// Shared motion timing. Neither player advances the other player's clock.
window.BoboTiming=(()=>{
  const {sin,cos,PI}=Math,{smoothstep:smooth}=THREE.MathUtils;
  // Local accents in seconds. Each rejoins the original track at unit
  // velocity. Keep the water, legs and feathers on the same action clock.
  const accents={
    review:[[.2,3.1,.16],[3.15,4.9,.047],[5,6.85,-.054],[6.9,9.8,-.21]],
    motion:[[.2,3.1,.32],[3.15,4.55,.064],[4.6,5.85,-.033],[5.87,6.85,-.049],[6.9,9.8,-.27]],
    bath:[[.32,1.7,.084],[1.76,3.08,-.044],[3.1,4.8,.062],[4.84,6.82,-.077],[6.87,7.55,.05],[7.8,9.08,.026]],
    wet:[[0,2.28,-.17],[2.28,5,.25]],
    shake:[[.22,.95,.017],[1.1,1.66,-.021],[1.66,2.55,.093]],
    display:[[0,1.88,.039],[1.88,4,-.074]],
    court:[[.24,2.5,-.18],[2.5,4.1,.042],[4.1,5.59,-.038],[5.59,7.76,.21]]
  };
  function actionTime(key,t){
    // Walk already uses individual footfall durations and ballistic jumps.
    if(!accents[key])return t;
    for(const [a,b,shift] of accents[key]){
      if(t<=a||t>=b)continue;
      const u=(t-a)/(b-a);
      return t+shift*16*u*u*(1-u)*(1-u);
    }
    return t;
  }
  function flight(s){
    let span,flying,lift,stroke,lag;
    span=smooth(s,.2,3.1)-smooth(s,6.9,9.8);
    flying=smooth(s,3.15,4.13)-smooth(s,5.87,6.85);
    lift=smooth(s,3.43,4.28)-smooth(s,5.72,6.57);
    const beat=2*PI*(s-3.35);
    stroke=(.04+.62*sin(beat))*flying;
    lag=-.22*cos(beat)*flying;
    return {span,flying,lift,stroke,lag};
  }
  return {actionTime,flight};
})();

