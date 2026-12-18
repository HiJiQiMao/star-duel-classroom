// The source design clocks are in ms. Only the arena clock advances an animation.
// Button previews run in real time. Classroom attacks keep the quiz rhythm.
const repertoire=@SKILLS@;
const dance=(()=>{
 const profiles=[
  'jab sweep hunt stomp fox', 'ram anchor jelly vortex abyss', 'boomerang bind ward tree garden', 'blade rain blink guard prism',
  'jab heat stomp ram furnace', 'pulse snare blink rain orbit','volley rush slice guard phoenix','seed drones web heal grove',
  'jab spears armor stomp frost','dart umbrellas blink dome parade','combo pounce drum ward lions','blade sweep blink wall fans',
  'dart parry clone armor kiln','bass slide drones equalizer rave','wave anchor sail wall ocean','rush parry volley heat comet',
  'dart sweep flock dome cranes','claw coil stomp gate dragon','dart parasol blink dome blossom','snare blink gears freeze clock',
  'slice rush ward spears firebird','blade koi heal dome falls','ram wall stomp seal titan','blink rays bind guard swarm',
  'arrow bind slide arrows archer','rush sweep flags guard rider','rush cross clone eclipse eclipseBlades','lantern sweep dome flock festival',
  'claw coil wave armor leviathan','note tremolo bind staff nocturne'
 ].map(s=>s.split(' '));
 const sat=x=>Math.max(0,Math.min(1,x));
 const ease=(v,a,b)=>{const x=sat((v-a)/(b-a));return x*x*(3-2*x)};
 const melee=new Set(['jab','pounce','ram','rush','combo','slice','claw','cross']);
 const guard=new Set(['heal','dome','guard','heat','ward','armor','parry','wall','freeze','staff','equalizer','gate']);
 function plan(s,a,m){
  const book=repertoire[a.hero.id];if(!book||a.hero.img)return;
  const slot=m.ult?4:m.skill??((a.attacks-1)%4),skill=book.skills[slot];
  if(!skill)return;
  m.skill=slot;m.spec=skill;m.motion=profiles[a.d.id][slot];
  if(s.demo)m.life=skill.ms;
  const marks=skill.markers;
  m.release=Math.min(.38,marks[0][0]/skill.ms);
  m.impact=s.demo?Math.min(.81,Math.max(.4,marks[m.ult?2:1][0]/skill.ms)):m.ult?.647:.49;
  m.melee=melee.has(m.motion);m.protect=guard.has(m.motion);
 }
 function link(a,b,at){
  // Shared contact plane and clock allow casts of different lengths to meet.
  const duration=Math.max(a.life,b.life);for(const m of [a,b]){m.life=duration;m.at=at;m.impact=.647;m.linked=true}
 }
 function travel(s,a){
  const m=a.move;if(!m?.spec)return;
  const id=a.d.id,p=a.p,h=m.impact,v=m.motion,early=ease(p,.11,h-.02),fall=ease(p,h+.045,.99),f=early-fall;
  if(m.ult){
   if(id!==0&&id!==8&&id!==25){a.y=Math.max(a.y,s.floor-s.body*(s.demo?.115:.073));if(![6,10,15,20,26].includes(id))a.drive*=.58}
   if(id===25)a.y=Math.max(a.y,s.floor-s.body*.134);
   return;
  }
  const hover=['blink','slide','clone'].includes(v),leap=v==='pounce'||v==='slice'||v==='rush'||v==='stomp';
  const span=Math.max(s.body,s.w-2*s.base),limit=s.body/span;
  a.drive=m.melee?(v==='claw'?.73:.91)*f:hover?.45*f:(m.protect?.038:.18)*limit*f;
  const spring=Math.sin(Math.PI*sat((p-.12)/(h+(v==='stomp'?-.12:.14))));
  a.y=s.floor-s.body*spring*(leap?(v==='stomp'?.095:.13):hover?.079:m.protect?.008:.022);
 }
 return {plan,link,travel,ease,profiles};
})();
