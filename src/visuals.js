function starlight(){
 document.getElementById('stars').innerHTML=Array.from({length:26},(_,i)=>`<i class="${i%4?'mote':'twinkle'}" style="left:${Math.random()*99}%;top:${Math.random()*96}%;--d:${(Math.random()*4+3).toFixed(2)}s;--l:${-(Math.random()*7).toFixed(2)}s;--a:${.35+Math.random()*.6}">${i%4?'':icon('star')}</i>`).join('')+'<b class="meteor"></b>';
}
function burst(el,side,count=20,big=false,center=null){
 if(!el||!el.animate||lowFX())return;
 const rect=center?null:el.getBoundingClientRect(),ox=center?center.x:rect.left+rect.width/2,oy=center?center.y:rect.top+rect.height/2;
 const group=document.createDocumentFragment();
 const colors=side===0?['#ff7466','#fffac8','#ffb835']:side===1?['#85ccff','#cdf','#39fffa']:['#ffe255','#ff706d','#6fffea','#fff','#8195ff'];
 for(let i=0;i<count;i++){
  const dot=document.createElement('b'),a=Math.random()*2*Math.PI,range=(.45+Math.random())*(big?innerWidth*.48:105);
  dot.className='fx'; dot.style.cssText=`left:${ox}px;top:${oy}px;background:${colors[i%colors.length]};width:${big?9:6}px;height:${big?13:6}px;`;
  group.appendChild(dot);
  const x=range*Math.cos(a),y=big?-(20+Math.random()*innerHeight*.32):range*Math.sin(a);
  const anim=dot.animate([{transform:'translate(0,0)'},{transform:`translate(${x*.85}px,${y}px) rotate(180deg)`,offset:.47,opacity:.95},{transform:`translate(${x}px,${big?innerHeight:y+80}px) rotate(450deg)`,opacity:0}],{duration:(big?1300:430)*(1+Math.random()),easing:'ease-out'});
  anim.onfinish=()=>dot.remove();
 }
 document.body.appendChild(group);
}
const paths={
 gift:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9c-1-7-7-8-7-4 0 3 4 4 7 4Zm0 0c1-7 7-8 7-4 0 3-4 4-7 4Z',
 padlock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
 layers:'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
 math:'M3 7h7M6.5 3.5v7M15 7h6M4 15l5 5M4 20l5-5M15 16h6M15 19h6',
 letter:'M3 19L9 4l6 15M5.5 13h7M21 19v-7m0 3.5a3 3.5 0 1 1-6 0 3 3.5 0 1 1 6 0',
 flask:'M8 3h8M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M8 13q3 2 8 0',
 globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
 temple:'M2.5 8L12 3l9.5 5zM6 11v6m6-6v6m6-6v6M3 20h18',
 folder:'M3 7q0-2 2-2h5l2 3h7q2 0 2 2v7q0 2-2 2H5q-2 0-2-2z',
 selectList:'M3 6l2 2 4-4M3 16l2 2 4-4M13 6h8M13 16h8',
 sheet:'M5 3h10l5 5v13H5zM15 3v6h5M9 13h7m-7 4h7m-4-4v4',

 copy:'M9 9h12v12H9zM15 6V3H3v12h3',find:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
 restore:'M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6M12 8v5l3 2',
 trophy:'M7 4h10v5c0 4-1 6-5 6s-5-2-5-6V4ZM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v5m-4 0h8',
 book:'M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14',bolt:'M13 2 4 14h7l-1 8 10-13h-8Z',clock:'M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 9v5l3 1M10 1h4M20 4l-1 1',gem:'M3 9 7 4h10l4 5-9 12ZM4 9h16M10 5 8 9l4 11 4-11-2-4',heart:'M12 21 3 12C-1 4 8 1 12 7c4-6 13-3 9 5Z',
 star:'M12 2q1 9 10 10-9 1-10 10Q11 13 2 12 11 11 12 2Z',drum:'M4 8h16v9q-8 5-16 0ZM4 8q8-5 16 0q-8 5-16 0M8 11v6m4-5v6m4-6v5M3 5l4 3m14-3-4 3',edit:'m5 15 11-11 4 4L9 19l-6 2zm9-9 4 4',help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3.1 3.1 0 1 1 5 2.5q-2 1-2 2.5m0 3v.15',sound:'M3 9h4l5-5v16l-5-5H3Zm13 0q3 3 0 6m3-9q6 6 0 12',mute:'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6',expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',shrink:'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',play:'M6 4v16l14-8Z',next:'M5 5v14l11-7ZM19 5v14',pause:'M7 5v14M17 5v14',right:'M9 5l7 7-7 7',down:'m5 9 7 7 7-7',home:'M2 11 12 2l10 9m-17-1v11h5v-7h4v7h5V10',back:'M20 12H4m7-7-7 7 7 7',close:'m5 5 14 14M19 5 5 19',check:'m3 12 6 6L21 5',plus:'M12 4v16M4 12h16',minus:'M4 12h16',download:'M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5',flag:'M5 22V4q4-3 8 0t8 0v10q-4 3-8 0t-8 0',people:'M13 8A4 4 0 1 1 5 8a4 4 0 1 1 8 0ZM2 20v-2q1-4 7-4t7 4v2m0-16q6 3 1 8m1 3q4 1 4 5',swap:'M3 8h18l-5-5m5 13H3l5 5',upload:'M12 16V3L6 9m6-6 6 6M3 15v6h18v-6',hero:'M3 3l6 4q3-1 6 0l6-4v11q-1 6-9 7-8-1-9-7ZM8 12l1 1m7-1-1 1m-4 3h2',spark:'M13 2q0 7 8 9-8 1-8 9-1-8-8-9 7-1 8-9ZM4 16v5m-2-2h5M20 2v4m-2-2h4',gear:'M3 6h6m4 0h8M3 12h12m4 0h2M3 18h3m4 0h11M9 4v4m7 2v4m-8 2v4',hold:'M9 4v16m6-16v16',flame:'M12 2q2 5-3 10-2-1-2-4c-9 12 5 18 11 11q5-6-6-17Z',alert:'M5 20h14l-2-3V9a5 5 0 0 0-10 0v8ZM11 3h2m-2 19h2',shield:'M12 2 3 5v6q1 7 9 11 8-4 9-11V5ZM8 11l3 3 5-5',trash:'M3 6h18M5 6l1 15h12l1-15m-10-4h6m-5 8v7m4-7v7'
};
function icon(k){return `<svg aria-hidden="true" class="ico i-${k}" viewBox="0 0 24 24" fill="${['star','play','next','bolt','flame','heart'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='pause'?4:2.25}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]||paths.star}"/></svg>`}
