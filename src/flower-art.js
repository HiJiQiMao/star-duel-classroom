// Shared SVG paint and shapes live once in the current view. All art is offline.
function flowerPaint(){
 const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
 const gradient=(id,colors,horizontal=false)=>`<linearGradient id="petal-${id}" x2="${horizontal?1:0}" y2="${horizontal?0:1}">${colors.map((color,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${color}"/>`).join('')}</linearGradient>`;
 const wreath=(n,step,scale,colour)=>repeat(n,i=>`<use href="#silk-petal" transform="rotate(${i*360/n+step}) scale(${scale})" fill="url(#petal-${colour})"/>`);
 return `<svg class="flowerPaint" aria-hidden="true" width="0" height="0"><defs>
 ${gradient('gold',['fff5bc','ffbd5f','b8551d','ffcb6b','fff3af'])}
 ${gradient('shell',['5a0e28','bb2033','fa4834','cf182e','99112a','5c102a','300c22'],true)}
 ${gradient('hide',['ef994d','ffdd94','fff1be','ffce74'])}
 ${gradient('rubies',['ffc37b','ee3829','b30932','6b0728'])}
 ${gradient('leaf',['bde4ac','2ca88d','17536a','152545'])}
 ${gradient('coral',['ffe1bc','ff4e57','c6113d','900b37','690d39'])}
 ${gradient('pink',['ffe9b3','ff6657','f52b48','b30639'])}
 ${gradient('light',['fffee0','ffd785','ff772e','be1731'])}
 <radialGradient id="petal-rivet" cx=".32" cy=".22" r=".78"><stop stop-color="#fffdeb"/><stop offset=".4" stop-color="#ffe37e"/><stop offset=".85" stop-color="#db741d"/><stop offset="1" stop-color="#8e3617"/></radialGradient>
 <g id="silk-petal"><path d="M0 2C-13-1-37-16-27-31Q-24-41-14-41Q-10-52 0-47Q10-51 13-44C30-48 35-28 26-17Q22-8 0 2Z" stroke="#ffab75" stroke-width=".65"/>
 <path d="M-24-29Q-14-46-5-34Q8-44 20-37Q4-38-3-23Q-16-38-24-29M-18-26Q-4-21 0-6Q-9-21-18-26" fill="#fff2cc" opacity=".38"/></g>
 <g id="flower-leaf"><path d="M0 0Q-3-30 19-43L20-39L39-52Q37-42 40-39L34-36L39-36Q42-7 0 0" fill="url(#petal-leaf)" stroke="#fcd579" stroke-width=".8"/>
 <path d="M2-2L35-44M11-14L12-28M17-21L29-23" fill="none" stroke="#fff7ae" stroke-width=".85"/></g>
 <g id="silk-flower">
 ${[8,91,239,253].map(k=>`<use href="#flower-leaf" transform="rotate(${k}) scale(.94)"/>`).join('')}
 ${wreath(9,0,1,'coral')}${wreath(7,26,.77,'pink')}${wreath(5,5,.54,'coral')}${wreath(5,44,.35,'light')}
 <circle r="9" fill="#ba263c"/>${repeat(14,i=>`<circle cx="0" cy="${i%2?8:5}" transform="rotate(${i*360/14})" r="1.8" fill="#fff293"/>`)}
 <circle r="3.7" fill="url(#petal-rivet)"/></g>
 <g id="drum-cloud" stroke="currentColor" stroke-linecap="round" fill="none"><path d="M0 8H42C63 8 65-11 50-11C43-11 38-4 43 0Q47 4 51 0M13 14H45C78 14 75-17 52-17C35-17 31-2 37 3H-5M21 3C14-13 37-16 31-3M64-6C81-17 93 4 73 5H94M44 19H80"/></g>
 <g id="flower-spark"><path fill="#ffefbb" d="M0-11Q1-1 8 0Q1 1 0 11Q-1 1-8 0Q-1-1 0-11"/></g>
 <g id="drum-knot"><path d="M-3 10Q-15 28-10 53L0 47L10 53Q15 28 3 10Z" fill="url(#petal-shell)" stroke="#ff9647"/><path d="M0 7V47M-5 21L-7 47M5 21L7 47" stroke="#ff7760" stroke-width="1.5"/><circle r="7" fill="url(#petal-rivet)"/><path d="M-6 13H6M-8 17H8" stroke="#ffdf75" stroke-width="3"/></g>
 </defs></svg>`;
}
function silkFlower(){
 return '<svg aria-hidden="true" class="silkFlower" viewBox="-64 -64 128 128"><use href="#silk-flower"/></svg>';
}
function festivalDrum(){
 // The rim follows an ellipse. Its studs and their spacing recede towards each edge.
 const studs=(y,rise,n)=>Array.from({length:n},(_,i)=>{
  const a=(i+1)*Math.PI/(n+1),x=180+109*Math.cos(a),h=y+rise*Math.sin(a);
  return `<ellipse cx="${x.toFixed(1)}" cy="${h.toFixed(1)}" rx="${(1.6+2.8*Math.sin(a)).toFixed(1)}" ry="4.6" stroke="#7a221e" fill="url(#petal-rivet)"/>`;
 }).join('');
 const stick=side=>`<g transform="${side?'translate(360 3) scale(-1 1)':''}"><g class="flowerStick stick${side}">
 <path d="M18 11L135 75" stroke="#681028" stroke-width="13" stroke-linecap="round"/><path d="M18 9L135 73" stroke="#ce6125" stroke-width="9" stroke-linecap="round"/>
 <path d="M18 6L135 70" stroke="#ffdf84" stroke-width="4" stroke-linecap="round"/>
 <path d="M75 34L70 45M81 37L76 48M116 56L110 67" stroke="#ffe59b" stroke-width="3"/>
 <path d="M117 64Q86 39 60 55T4 41Q25 86 66 69T121 71" fill="url(#petal-rubies)" stroke="#ff8746"/>
 <circle cx="137" cy="74" r="17" fill="url(#petal-rubies)" stroke="#ffce67" stroke-width="2"/><path d="M126 73Q128 64 139 63" stroke="#fff2be" stroke-width="3" fill="none" stroke-linecap="round"/>
 </g></g>`;
 return `<svg class="festivalDrum" viewBox="0 -3 360 315" aria-hidden="true">
 <ellipse cx="180" cy="282" rx="151" ry="15" fill="#090920" opacity=".5"/>
 <path d="M100 227L82 282H109L132 242H228L251 282H278L260 227Z" fill="#411328" stroke="url(#petal-gold)" stroke-width="6"/>
 <path d="M70 116Q45 185 70 232C82 282 278 282 290 232Q315 185 290 116Z" fill="url(#petal-shell)" stroke="url(#petal-gold)" stroke-width="5"/>
 <path d="M69 199C81 251 279 251 291 199L289 229C277 281 83 281 71 229Z" fill="#800d1e" stroke="url(#petal-gold)" stroke-width="4"/>
 ${studs(213,38,15)}
 <path d="M66 111C69 166 291 166 294 111V139C291 196 69 196 66 139Z" fill="url(#petal-shell)" stroke="url(#petal-gold)" stroke-width="4"/>
 ${studs(128,38,17)}
 <ellipse cx="180" cy="109" rx="115" ry="43" fill="#a22c21" stroke="url(#petal-gold)" stroke-width="5"/>
 <ellipse cx="180" cy="105" rx="110" ry="40" fill="url(#petal-hide)" stroke="#fff4b4" stroke-width="4"/>
 <ellipse cx="180" cy="105" rx="99" ry="34" fill="none" stroke="#c97a37" stroke-width="2"/>
 <ellipse cx="180" cy="105" rx="93" ry="31" fill="none" stroke="#c97a37" stroke-dasharray="3 3"/>
 <ellipse cx="180" cy="105" rx="47" ry="15" fill="none" stroke="#efb662" stroke-width="2"/>
 <g color="#ffcb65" stroke-width="3.2"><use href="#drum-cloud" transform="translate(148 205) rotate(12) scale(-.75 .83)"/><use href="#drum-cloud" transform="translate(212 205) rotate(-12) scale(.75 .83)"/></g>
 <circle cx="180" cy="203" r="26" fill="url(#petal-gold)" stroke="#6f0e1a" stroke-width="3"/><circle cx="180" cy="203" r="21" fill="#951226"/>
 <use href="#silk-flower" transform="translate(180 203) scale(.39)"/>
 ${[0,1].map(i=>`<g transform="${i?'translate(360 0) scale(-1 1)':''}"><circle cx="65" cy="169" r="12" fill="url(#petal-rivet)"/><ellipse cx="55" cy="184" rx="13" ry="17" stroke="url(#petal-gold)" stroke-width="5" fill="none"/><use href="#drum-knot" transform="translate(51 202) rotate(10) scale(1.25)"/></g>`).join('')}
 ${stick(0)}${stick(1)}
 </svg>`;
}
function flowerLandscape(){
 return `<div class="flowerScene" aria-hidden="true">
 <svg viewBox="0 0 720 270" preserveAspectRatio="none">
 <path d="M0 118L41 96L89 129L166 112L222 170L313 161L380 186L455 165L499 176L576 122L604 128L650 54L680 96L720 69V270H0Z" fill="#603952" opacity=".65"/>
 <path d="M0 80L64 145L119 138L176 201L222 191L246 214L401 240L495 207L550 215L616 140L672 154L720 105V270H0Z" fill="#252645" opacity=".87"/>
 <path d="M0 138Q80 177 115 215L164 202L265 249H452L555 218L590 227L684 164L720 155V270H0Z" fill="#151d3c"/>
 </svg>
 <svg viewBox="0 0 720 270" preserveAspectRatio="xMidYMid slice" color="#ffc874">
 <g stroke-width="1" opacity=".3"><use href="#drum-cloud" transform="translate(0 140) scale(1.35)"/><use href="#drum-cloud" transform="translate(730 103) scale(-1.6 1.6)"/><use href="#drum-cloud" transform="translate(548 222) scale(.9)"/></g>
 ${[[45,56],[221,32],[128,192],[286,187],[488,93],[581,23],[691,203],[382,61],[339,130]].map(([x,y],i)=>`<use href="#flower-spark" transform="translate(${x} ${y}) scale(${.35+i%3*.23})"/>`).join('')}
 </svg>
 ${Array.from({length:9},(_,i)=>`<i style="left:${4+(i*37)%94}%;top:${(i*51+7)%89}%;--drift:${i%4+6}s;--lag:-${i*1.7}s"></i>`).join('')}</div>`;
}
function flowerPoster(){
 return `<div class="drumArt" aria-hidden="true">
 <svg class="flowerMoon" viewBox="0 0 400 400" fill="none" stroke="#ffdc89">
 <circle cx="200" cy="200" r="170" opacity=".7"/><circle cx="200" cy="200" r="165" stroke-width="3" stroke-dasharray="1 6" opacity=".6"/>
 <circle cx="200" cy="200" r="148" fill="#ffaf5a" stroke-width="2" opacity=".16"/>
 <g color="#ffde99" stroke-width="1.5"><use href="#drum-cloud" transform="translate(0 151)"/><use href="#drum-cloud" transform="translate(400 181) scale(-1 1)"/></g></svg>
 ${festivalDrum()}
 <svg class="flowerSpray" viewBox="0 0 400 400"><g transform="translate(106 298) rotate(-25)">
 <use href="#flower-leaf" transform="translate(-21 -11) scale(-1.5 1.5)"/><use href="#flower-leaf" transform="rotate(212) scale(1.5)"/>
 <use href="#silk-flower" transform="translate(-45 -46) scale(.63)"/><use href="#silk-flower" transform="scale(1.12)"/>
 <use href="#silk-flower" transform="translate(45 43) scale(.51)"/></g>
 <use href="#silk-flower" transform="translate(321 289) rotate(24) scale(.63)"/><use href="#silk-flower" transform="translate(356 256) rotate(-14) scale(.31)"/></svg>
 </div>`;
}
