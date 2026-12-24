// A low-cost foreground layer for still illustrations. Keep faces and controls clear.
const traces=['M1 17C9 12 4 6 14 0Q11 5 14 9C16 15 9 18 1 17Z','M8 1C6 6 1 9 2 13a6 6 0 0 0 12-1C14 9 11 6 8 1Z','M3 17 7 4 14 0 12 11Z','M1 17C0 6 6 4 15 1 14 12 10 16 1 17Z','M0 18Q7 4 16 0L13 9 9 10 11 11Q8 16 0 18Z','M13 0 2 10 7 10 3 18 15 6 10 6Z'];
function atmosphere(h,density=8){
 if(lowFX()||h.img)return '';
 const j=Number(h.id.slice(-2)),kind=[18,29].includes(j)?3:h.kit;
 const bits=idxList(density).map(n=>{
  const near=n%2===0,dist=4+(j*5+n*13)%26;
  return `<em style="--dx:${near?1:-1};--x:${near?dist:99-dist}%;--y:${21+(n*31+j*7)%77}%;--sz:${1.6+(j+n*5)%4}%;--tm:${3.6+(n*7+j)%5*.62}s;--lag:-${((n*17+j*13)%50)/10}s"><svg viewBox="0 0 16 18"><path fill="currentColor" d="${traces[kind]}"/><path d="M3 16 12 5" stroke="#fff" opacity=".75"/></svg></em>`;
 }).join('');
 return `<span class="glimmers element${kind}" style="--spark:${h.light};--halo:${h.color}" aria-hidden="true">${bits}</span>`;
}
function foilFrame(h){
 const id=h.id.slice(-2),num=String(+id+1).padStart(2,'0');
 return `<span class="foilFrame"><span class="folioNo"><em>${icon('star')}</em> ${num}</span><span class="heroStamp">${h.alias||"NOVA "+num} <em>◆</em> ${h.role}</span></span>`;
}
// The final 420 ms belong to FIGHT! and never consume question time.
const introLength=2550,beatLength=710;
function introBeat(g,n){
 const digit=$('#count'),box=digit.closest('.launch');
 digit.textContent=n||'FIGHT!';
 box.dataset.beat=n;
 if(!n)g.fightCue=true;
 rally.call(n?16-n:0,!n&&g.chaos?.opening&&g.chaos.pool.length>1?'选取技能':undefined);
 if(n&&n<3)play('tick');
 if(lowFX())return;
 move(digit,[{transform:'scale(1.67)',opacity:.18},{transform:'scale(.92)',opacity:1,offset:.32},{transform:'scale(1.04)',offset:.58},{transform:'scale(1)'}],365);
 move(box.querySelector('.beatWave'),[{transform:'scale(.68)',opacity:1},{transform:'scale(1.36)',opacity:0}],n?610:408);
 if(!n)move(box.querySelector(box.classList.contains('stationLaunch')?'.launchClock':'.launchLine'),[{transform:'scale(1.036)'},{transform:'scale(.99)',offset:.31},{transform:'scale(1)'}],320);
}
function openingScene(g){
 const total=g.sides.length;
 // Use the exact seat numbers and order of the upcoming whiteboard lanes.
 // The second heat of a fixed party might use 5P through 8P, for example.
 const standing=total<=4&&(g.mode==='multi'||g.mode==='pairs'&&total>=3);
 const versus=total===2&&!standing;
 const art=g.sides.map((p,i)=>{
  const seat=p.seat??i,h=heroOf(sideData(i),seat),k=spellOf(h);
  if(standing){
   const name=matchLabel(i);
   return `<span class="introFighter c${seat}" data-seat="${seat}" style="--order:${i}">
    <span class="introPortrait">${portrait(h)}</span><em>${seat+1}P</em>
    ${h.img?'':chronicle.emblem(h,'stationCrest')}
    <span class="introStudent${name.length>7?' longName':''}"><small>${esc(h.name)}</small><b>${esc(name)}</b></span>
   </span>`;
  }
  const [x,y,span]=h.focus||[50,50,70];
  if(versus)return `<div class="arrivalWing player${i}" style="--hue:${k.color};--ink:${k.light};--faceX:${x/100};--faceY:${(y/100)*1012/602};--artSpan:${Math.max(109,Math.min(178,8060/span))}cqw">
   <div class="wingArt ${h.img?'ownArt':h.id}">${h.img?portrait(h):''}</div>
   <div class="wingCaption"><strong>${esc(matchLabel(i))}</strong><span>${esc(h.name)}　·　${esc(skillTitle(h,4))}</span></div>
  </div>`;
  return `<span class="introFighter" style="--ink:${k.light};--order:${i}"><span class="introPortrait">${portrait(h)}</span><b>${esc(matchLabel(i))}</b></span>`;
 });
 const clock=`<div class="launchClock">${celestialDial()}<span class="beatWave"></span>${versus?'<i class="versus">VS</i>':''}<b id="count" role="timer">3</b></div>`;
 return `<div class="countdown launch ${versus?'duoLaunch':standing?'groupLaunch stationLaunch':'groupLaunch'}" style="--players:${total}"><div class="readyLabel">${activeMode().name}</div><div class="readyHint">${modeHint()}</div><div class="launchLine">${versus?art[0]+clock+art[1]:clock+`<div class="introSet" style="--cols:${total>6?Math.ceil(total/2):total}">${art.join('')}</div>`}</div>${btn('startNow','跳过倒计时 '+icon('next'),'readyGo')}</div>`;
}
function laurel(){
 let leaves='';
 for(let j=0;j<8;j++)leaves+=`<g transform="rotate(${j*11.3+4} 60 47)"><path d="M60 94q-9 -3 -13 -14q11 4 13 14M60 94q-11 9 -19 2q10 -4 19 -2"/></g>`;
 return `<svg class="laurel" viewBox="-3 15 74 91" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M68 94A47 47 0 0 1 13 43"/><g fill="currentColor">${leaves}</g><path fill="currentColor" d="M23 19Q23 30 34 30Q23 30 23 41Q23 30 12 30Q23 30 23 19"/></svg>`;
}
function victoryShower(count){
 if(!document.body.animate)return;
 const colors=['#ffe19d','#ffecca','#71dcf9','#caa1ff','#ed9049'];
 for(let n=0;n<count;n++){
  const dot=document.createElement('b'),flip=n%2?-1:1,w=2+Math.random()*4;
  dot.className='fx celebration';dot.style.cssText=`${flip>0?'left':'right'}:${Math.random()*6}vw;top:${22+Math.random()*52}vh;background:${colors[n%5]};width:${w}px;height:${w*1.8}px;`;
  document.body.append(dot);
  const x=flip*(1+Math.random()*7),y=9+Math.random()*32;
  const a=dot.animate([{transform:'translate(0,0)',opacity:0},{transform:`translate(${x*.7}vw,${-y*.88}vh) rotate(135deg)`,opacity:.98,offset:.21},{transform:`translate(${x}vw,${-y}vh) rotate(230deg)`,opacity:.85,offset:.37},{transform:`translate(${x*.45}vw,48vh) rotate(610deg)`,opacity:0}],{duration:1400+Math.random()*1400,delay:Math.random()*180,fill:'both'});
  a.onfinish=()=>dot.remove();
 }
}

// A team never earns points from this ornament. It reflects only the existing charge.
function battleCrest(i){
 const h=heroOf(sideData(i),i);
 return `<span class="wreath" aria-hidden="true"><svg viewBox="0 0 200 200" fill="none">
 <circle cx="100" cy="100" r="87" stroke="currentColor" stroke-dasharray="2 6" stroke-width="2"/>
 <path d="M5 100 27 70 17 100 27 130ZM195 100 173 70 183 100 173 130Z" fill="currentColor"/>
 <path d="M100 6 164 22 192 100 164 178 100 194 36 178 8 100 36 22Z" stroke="currentColor" stroke-width=".8"/>
 <path d="M21 91Q25 28 95 18M105 18Q175 28 179 91M179 109Q175 172 105 182M95 182Q25 172 21 109" stroke="currentColor" stroke-width="1.5"/>
 </svg></span><span class="armedName" aria-hidden="true">${icon(kits[h.kit].ico)}${esc(spellOf(h).name)}</span>`;
}
