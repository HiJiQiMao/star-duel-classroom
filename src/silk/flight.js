// Save codes (20 + index), the public air-* keys and prize tags predate the
// painted collection. Only the backing image and its placement have changed.
const airCollection={
 wings:[
  ['云隼机翼','flightW0','star','星辉 清新'],['烈焰战翼','flightW1','star','华丽 星辉'],['苍穹光翼','flightW2','star','星辉 优雅'],
  ['琥珀星帆','flightW3','sail','华丽 浪漫'],['青玉星帆','flightW4','sail','清新 优雅'],['星云水晶','flightW5','sail','浪漫 甜美'],
 ],
 pet:[
  ['巡航小鲸','flightP0','whale','星辉 优雅'],['抹茶小鲸','flightP1','whale','清新 甜美'],['云霞小鲸','flightP2','whale','甜美 浪漫'],
  ['闪电号','flightP3','jet','华丽 星辉'],['破晓号','flightP4','jet','华丽 清新'],['极光号','flightP5','jet','星辉 清新'],
  ['星邮小狐',null,'fox','甜美 星辉'],
 ],
};
const airKey=(part,index)=>`air-${part}-${index}`;
const airFiles=new Map();
for(const [part,collection] of Object.entries(airCollection)){
 collection.forEach(([,file],i)=>{if(file)airFiles.set(airKey(part,i),file)});
}
// Centres and spans in 300 × 450 model coordinates. The last two numbers
// place the moving sparkle directly on a jewel in the original 1416 × 1000.
const wingFit=[
 [150,135,354,987,440], [150,142,348,920,425], [149.5,139,354,1118,330],
 [150,137,352,1159,306], [150,141,358,1135,226], [150,138,358,1144,297],
];
function wingBox(l){
 const fit=wingFit[l.wings-20];
 if(!fit)return [150,153,354,250,282,87];
 const [center,level,w,gx,gy]=fit,[,neck,,,,,,,cx=150]=fitFor(l);
 const x=center+(cx-150)*.4,y=level+(neck-68)*.4,h=w*1000/1416;
 return [x,y,w,h,x+(gx-708)*w/1416,y+(gy-500)*h/1000];
}
// The whales' tails and the ships' bows put their visual weight off-centre.
// Record the shadow offset separately, below each hull rather than its tail.
const petFit=[
 [273,384,112,-10], [276,377,106,-8], [275,379,104,-10],
 [278,386,109,-3], [279,375,106,-4], [274,377,110,0],
];
// Clearance measured on the clothed silhouettes. The body and feet stay fixed
// while the flight companion moves into the free space beside the train.
const longTrains=new Set([1,4,5,7,23,24,28,53,2002,2003,2034,2035]);
const broadHems=new Set([14,25,26,48,2000,2007,2015,2019]);
function flightCompanion(l,fit){
 const [x,y,width,shadow]=fit;
 let dx=5,dy=2,reduce=0;
 if(l.skirt){
  dx=11;dy=18;reduce=12;
 }else if((l.suit===2034||l.suit===2035)&&l.cape){
  dx=18;dy=-94;reduce=24;
 }else if(longTrains.has(l.suit)){
  dx=14;dy=l.suit===5||l.suit===2002||l.suit===2003?-55:-79;reduce=16;
 }else if(broadHems.has(l.suit)){
  dx=19;dy=23;reduce=25;
 }else if(male(l)||[6,15,36,39,40,41].includes(l.suit)){
  dx=10;dy=15;reduce=10;
 }
 const w=width-reduce;
 return [x+dx,y+dy,w,w*23/24,shadow,434+Math.max(0,dy-10)];
}
// Li Yu and both of Feng Xu's portraits have wings baked into the original
// pixels. These masks follow the hair, fur and cuffs at the source resolution.
// Apply them to the portrait only, never to the new wings or the overskirt.
const nativeWingMasks={
 5:`M302 0H611V222L605 231Q624 252 613 271Q650 289 664 303C691 324 684 358 655 370Q657 375 701 399L793 430H940V1410H0V424H181L222 395L267 376C240 367 242 325 282 302Q293 261 323 243L340 229L335 193L302 168Z
    M301 296Q301 267 335 251L340 276Q330 288 301 296Z
    M297 311Q256 332 289 356L303 351Q293 333 305 310Z
    M647 304Q658 326 638 350Q642 366 661 353Q677 328 647 304Z`,
 2010:`M278 0H578V192L566 195L587 211L575 215L588 226L575 224Q594 240 602 277L598 282L599 295L606 302L602 311L620 359Q629 379 612 386L637 420L670 464H864V1296H0V464H187L224 423L245 388Q233 365 248 349L263 311L255 308L257 297L264 294L260 278L269 253L277 234L282 224L272 229L284 215L274 204L295 195L278 187Z`,
 2011:`M301 0H565V169L578 182L568 185L579 200L573 197L592 214L586 214L592 228L584 224L591 248L588 247Q601 261 593 275L602 289L598 291Q618 350 628 376Q637 393 625 408Q634 431 656 453Q670 473 657 485L648 501L650 557L689 645L735 745H864V1296H0V745H159L191 604L208 504L198 484Q184 473 205 451Q229 428 241 392Q230 376 245 360L274 289L272 284L279 276Q270 265 283 249L276 252L283 233L276 239L281 224L273 228L280 215L273 216L295 196L286 201L297 188L284 179L301 168Z
    M324 399L346 404Q346 434 319 458Z M516 405L544 400L539 462Q512 437 516 405Z`,
};
// The animated courier is a separate, thirteenth item (pet:26). Its static
// photo and live tail/eye layers continue to use the same drawing.
function courierFox(){
 const [dark,bright,light]=['#733441','#ffae6b','#fff4ca'];
 function svg(w,h,content){return `<svg width="${w*3}" height="${h*3}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"><defs>
 <linearGradient id="foil" x2=".22" y2="1"><stop stop-color="#fffce3"/><stop offset=".4" stop-color="#efbb6b"/><stop offset=".64" stop-color="#91512a"/><stop offset="1" stop-color="#ffda8f"/></linearGradient>
 <radialGradient id="beam"><stop stop-color="white"/><stop offset=".36" stop-color="${light}"/><stop offset=".5" stop-color="${bright}"/><stop offset="1" stop-color="${bright}" stop-opacity="0"/></radialGradient></defs>
 <g stroke-linejoin="round" stroke-linecap="round" stroke="${dark}" stroke-width="1.4">${content}</g></svg>`}
 const glint=(x,y,r)=>`<g transform="translate(${x},${y})" stroke="none"><circle r="${r}" fill="url(#beam)"/><path transform="scale(${r/10})" d="M-8 0Q0 -1 0 -12Q0 0 8 0Q0 1 0 12Q-1 0 -8 0" fill="white"/></g>`;
 return svg(96,92,`<defs>
 <radialGradient id="fur" cx=".4" cy=".18" r=".86"><stop stop-color="#fff1be"/><stop offset=".43" stop-color="#ffb578"/><stop offset=".8" stop-color="#f27854"/><stop offset="1" stop-color="#ba354b"/></radialGradient>
 <linearGradient id="fluff" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#fff5de"/><stop offset="1" stop-color="#efbcbc"/></linearGradient>
 <radialGradient id="eye"><stop stop-color="#36203d"/><stop offset=".7" stop-color="#51223a"/><stop offset="1" stop-color="#b55038"/></radialGradient></defs>
 <g class="silkFoxTail"><path d="M49 74C54 42 75 56 79 29Q92 38 89 54L93 51C93 72 78 88 54 80Z" fill="url(#fur)"/>
 <path d="M67 48Q78 43 79 29Q92 38 89 54L93 51L91 61L84 55L82 61L77 53L73 55Z" fill="url(#fluff)" stroke="none"/></g>
 <path d="M19 76Q16 47 40 45Q68 45 64 76C63 85 53 83 40 82S17 85 19 76Z" fill="url(#fur)"/>
 <g transform="rotate(-6 39 39)"><path d="M12 34Q5 24 9 6Q23 10 29 20Q40 16 51 20Q60 8 72 7Q75 23 67 35L73 43L69 44L72 47Q63 60 40 60Q18 60 8 47L11 44L6 42Z" fill="url(#fur)"/>
 <path d="M15 28Q11 22 12 12Q20 16 23 23ZM57 23Q61 16 69 13Q69 22 65 28Z" fill="#d06174" stroke="#ffe5b3" stroke-width="2"/>
 <path d="M9 43L16 42L12 38Q24 37 39 46Q53 37 67 38L63 42L71 43Q65 56 40 59Q15 57 9 43Z" fill="url(#fluff)" stroke="none"/>
 ${[25,53].map(x=>`<g class="silkFoxEye"><ellipse cx="${x}" cy="38" rx="4.5" ry="6" fill="url(#eye)"/><circle cx="${x-1}" cy="35.5" r="2" fill="white" stroke="none"/></g><ellipse cx="${x}" cy="47" rx="5" ry="2" fill="#ff91a0" stroke="none"/>`).join('')}
 <path d="M36 44Q39 42 42 44Q39 49 36 44Z" fill="#50223b"/><path d="M34 49Q37 52 39 47Q41 52 44 49" fill="none"/>
 <path d="M39 21L42 26L39 31L36 26Z" fill="white" stroke="url(#foil)"/>
 <path d="M52 18Q55 10 60 11L62 14L68 12L70 20L63 19L57 24Z" fill="#bb2a5e"/><circle cx="61" cy="17" r="3" fill="url(#foil)"/></g>
 <g transform="rotate(7 40 68)"><rect x="22" y="57" width="36" height="22" rx="3" fill="#fff4d6"/><path d="M23 59L40 70L57 59M24 77L34 67M56 77L46 67" stroke="#c08358" fill="none"/><circle cx="40" cy="68" r="4.6" fill="#bc2547" stroke="url(#foil)" stroke-width="2"/></g>
 <path d="M24 62C15 56 12 68 19 71C24 73 28 65 24 62ZM56 65C61 58 70 66 63 72C58 76 52 70 56 65Z" fill="url(#fluff)"/>
 ${glint(7,62,6)}${glint(81,20,7)}${glint(78,70,5)}`);
}
