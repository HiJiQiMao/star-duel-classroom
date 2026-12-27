// The academy's air-race collection is shared by all sixty roles. It uses
// the same pet/wing slots as the painted collection. No network or extra files.
const airCollection={
 wings:[
  ['云隼机翼','ice','star','星辉 清新'],['烈焰战翼','red','star','华丽 星辉'],['苍穹光翼','navy','star','星辉 优雅'],
  ['琥珀星帆','amber','sail','华丽 浪漫'],['青玉星帆','jade','sail','清新 优雅'],['星云水晶','violet','sail','浪漫 甜美'],
 ],
 pet:[
  ['巡航小鲸','navy','whale','星辉 优雅'],['抹茶小鲸','jade','whale','清新 甜美'],['云霞小鲸','violet','whale','甜美 浪漫'],
  ['闪电号','red','jet','华丽 星辉'],['破晓号','amber','jet','华丽 清新'],['极光号','ice','jet','星辉 清新'],
 ],
};
function airArt(key){
 const [,part,number]=key.split('-');
 const [,color,shape]=airCollection[part][number];
 const [dark,paint,bright,light]=({
  ice:['#142c51','#286abe','#54dbff','#efffff'],red:['#3e1332','#bc2c35','#ff9d44','#fff8bd'],
  navy:['#22134e','#3440ab','#80baff','#d9f6ff'],jade:['#0c3e45','#15847f','#69e7ca','#eaffd8'],
  amber:['#532134','#c35913','#f9b838','#fff7be'],violet:['#492458','#ae5eac','#ffa4d4','#fff3fc'],
 })[color];
 function svg(w,h,content){return `<svg width="${w*3}" height="${h*3}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"><defs>
 <linearGradient id="ceramic" x2=".45" y2="1"><stop stop-color="#fff"/><stop offset=".37" stop-color="${light}"/><stop offset=".45" stop-color="${bright}"/><stop offset=".81" stop-color="${paint}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
 <linearGradient id="shell" x2=".72" y2="1"><stop stop-color="${bright}"/><stop offset=".44" stop-color="${paint}"/><stop offset=".9" stop-color="${dark}"/></linearGradient>
 <linearGradient id="foil" x2=".22" y2="1"><stop stop-color="#fffce3"/><stop offset=".4" stop-color="#efbb6b"/><stop offset=".64" stop-color="#91512a"/><stop offset="1" stop-color="#ffda8f"/></linearGradient>
 <radialGradient id="beam"><stop stop-color="white"/><stop offset=".36" stop-color="${light}"/><stop offset=".5" stop-color="${bright}"/><stop offset="1" stop-color="${bright}" stop-opacity="0"/></radialGradient></defs>
 <g stroke-linejoin="round" stroke-linecap="round" stroke="${dark}" stroke-width="1.4">${content}</g></svg>`}
 const glint=(x,y,r)=>`<g transform="translate(${x},${y})" stroke="none"><circle r="${r}" fill="url(#beam)"/><path transform="scale(${r/10})" d="M-8 0Q0 -1 0 -12Q0 0 8 0Q0 1 0 12Q-1 0 -8 0" fill="white"/></g>`;
 if(shape==='whale')return svg(96,92,`<g transform="rotate(-9 48 42)">
 <path d="M64 48Q75 41 78 28Q71 22 73 11Q83 12 85 22Q89 17 94 18Q95 29 86 32Q87 58 70 64Z" fill="url(#ceramic)"/>
 <path d="M6 48C6 28 25 17 46 22Q56 24 66 34L78 48Q81 61 62 69Q41 80 21 67Q5 61 6 48" fill="url(#shell)"/>
 <path d="M7 49Q35 61 77 51Q73 72 41 73Q13 72 7 49Z" fill="url(#ceramic)"/>
 <path d="M8 49Q32 65 77 51" fill="none" stroke="url(#foil)" stroke-width="3"/>
 <path d="M42 54Q56 50 63 56L72 65Q48 77 42 54Z" fill="url(#ceramic)"/>
 <path d="M18 30Q35 19 50 27" fill="none" stroke="${light}" stroke-width="3" opacity=".83"/>
 <circle cx="23" cy="44" r="5" fill="${dark}"/><circle cx="22" cy="42" r="2.1" fill="white" stroke="none"/>
 <ellipse cx="31" cy="50" rx="4" ry="2.5" fill="#ffb7a1" stroke="none"/>
 <path d="M14 55Q18 59 21 56" stroke-width="1.8" fill="none"/>
 <path d="M41 23Q36 13 31 17M43 23Q42 8 49 9M46 24Q51 17 57 19" fill="none" stroke="${bright}" stroke-width="2.8"/>
 ${glint(49,9,6)}${glint(77,25,7)}${glint(25,30,5)}${glint(13,69,6)}</g>`);
 if(shape==='jet')return svg(96,92,`<g transform="rotate(25 48 44)">
 <path d="M36 52L5 73L7 53L41 24L56 25L89 53L91 73L60 52" fill="url(#shell)"/>
 <path d="M12 53L32 38L31 46L10 63ZM84 53L64 38L65 46L86 63Z" fill="url(#foil)"/>
 <path d="M32 62L39 29L48 5L57 29L64 62L57 77H39Z" fill="url(#ceramic)"/>
 <path d="M33 54L23 67L20 81L39 71M63 54L73 67L76 81L57 71" fill="url(#ceramic)"/>
 <path d="M48 23Q37 36 41 49L48 53L55 49Q59 36 48 23Z" fill="url(#shell)" stroke-width="2.4"/>
 <path d="M47 31L44 41" stroke="${light}" stroke-width="3"/>
 <path d="M36 65H60L57 74H39Z" fill="url(#foil)"/>
 ${glint(48,78,11)}${glint(9,57,6)}${glint(87,57,6)}</g>`);
 const star=shape==='star';
 const rays=star?Array.from({length:4},(_,i)=>`<g transform="translate(139,112) rotate(${i*20}) translate(-139,-112)">
 <path d="M170 118Q266 80 342 9L332 44L303 79L264 88L279 72L217 109Z" fill="url(#shell)"/>
 <path d="M206 107Q265 82 331 25L297 65L271 80L278 68L249 92Z" fill="url(#ceramic)"/>
 <path d="M262 89L302 78L332 43" stroke="url(#foil)" fill="none" stroke-width="3"/>
 <path d="M292 62L329 31" stroke="${light}" fill="none" stroke-width="2"/>${glint(307,58,6)}
 </g>`).join(''):`<path d="M176 138Q218 32 329 14Q324 91 255 138Q307 147 319 204Q251 209 176 138Z" fill="url(#shell)" stroke="url(#foil)" stroke-width="3"/>
 <path d="M217 121L323 20L285 90ZM221 129L280 99L255 132ZM240 140L285 156L312 198Z" fill="url(#ceramic)"/>
 <path d="M224 109L249 60L315 26L260 72ZM224 141L304 200L248 184Z" fill="url(#foil)"/>
 <path d="M317 26Q305 78 250 127L235 164Q285 193 308 192" stroke="#fff9dd" stroke-width="1.6" fill="none"/>${glint(259,72,12)}${glint(294,177,11)}${glint(318,26,12)}`;
 const joint=star?`<path d="M175 110L236 84L264 78L279 89L287 120L277 161L243 173L173 133Z" fill="url(#shell)"/>
 <path d="M226 111L255 89L276 98L273 108L261 107L255 124L274 138L265 158L245 167L237 147Z" fill="url(#ceramic)"/>
 <path d="M249 93L273 116L254 139" fill="none" stroke="url(#foil)" stroke-width="4"/>
 <circle cx="260" cy="117" r="9" fill="url(#shell)" stroke="url(#foil)" stroke-width="3"/>${glint(260,117,8)}`:'';
 const pair=`<g>${rays}${joint}<path d="M202 112L235 90L250 107L241 140L211 157Z" fill="url(#shell)" stroke="url(#foil)" stroke-width="3"/>
 <path d="M211 123L235 98L239 120L219 143Z" fill="url(#ceramic)"/>${glint(233,116,14)}</g>`;
 return svg(354,250,pair+`<g transform="translate(354 0) scale(-1 1)">${pair}</g>`);
}
