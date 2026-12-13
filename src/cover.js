// Opening the game never starts the lesson or the timer.
const coverDefault=['nova00','nova03'];
function coverPair(){return coverDefault.map((id,i)=>starterById.get(S.coverArt?.[i])||starterById.get(id))}
function celestialDial(){
 const marks=idxList(72).map(n=>`<path transform="rotate(${n*5})" d="M0 -236v${n%6?4:12}"/>`).join('');
 const gems=idxList(8).map(n=>`<path transform="rotate(${n*45})" d="M0 -265 5 -243 0 -218 -5 -243Z"/>`).join('');
 return `<svg viewBox="-270 -270 540 540" class="dial" fill="none" stroke="currentColor" stroke-width=".86" aria-hidden="true"><circle r="243"/><circle r="224" stroke-opacity=".54"/><circle r="197" stroke-dasharray="2 6"/><g opacity=".8">${marks}</g><g fill="currentColor">${gems}</g><g opacity=".46"><path d="M0 -243 172 172 -243 0 172 -172 0 243 -172 -172 243 0 -172 172Z"/><path d="M-224 0 0 -224 224 0 0 224Z"/></g></svg>`;
}
function cover(){
 stopGame();stopRolling();mode='classic';pair=null;locked=[false,false];
 const faces=coverPair(),direct=bundle?.startMode==='multi';
 const race=racing('multi'),n=questionCount(deck(),S.rules,'multi');
 const lesson=`<b>${partyCount()} 人${race?'竞速':'同屏'}<span>·</span>${n?'每人 '+n+' 题':'需补充题目'}<span>·</span>${S.rules.timer?S.rules.timer+' 秒':'不限时'}</b><p>${race?'各答各的题，先答完就赢。答错也计进度。':'各答各的题，比总分。累计答对 3 题释放大招！'}</p>`;
 const side=(h,i)=>`<div aria-hidden="true" class="coverSide side${i} ${h.id} ${h.group===2?'distant':''}"><i></i>${atmosphere(h,12)}</div>`;
 const tag=(h,i)=>`<button class="coverName side${i}" aria-label="查看${h.name}的英雄档案" data-do="album" data-v="${h.id}"><i></i><b>${h.name}</b><small>${h.alias||h.spell}</small>${icon('right')}</button>`;
 setView('cover',`<div class="stage cover">${faces.map(side).join('')}<div class="coverFade"></div>${celestialDial()}
 <header class="topbar"><div class="novaLogo">${mark}<strong>NOVA</strong><i></i><span>课堂竞技场</span></div>${toolsBar(false)}</header>
 <div class="opening"><div class="openerMedal" aria-hidden="true"><i></i>${mark}<i></i></div>
 <h1>星穹对决</h1><div class="latin" aria-hidden="true"><i></i>STAR DUEL<i></i></div>
 <div class="coverIntro">${direct?lesson:'<b>1–12 人同屏<span>·</span>七种玩法<span>·</span>三十位英雄</b><p>选英雄，答题出招。累计答对 <strong>3</strong> 题释放大招！</p>'}</div>
 <button class="enterGame" data-do="enterGame"><i></i><b>${direct?'选择英雄':'进入游戏'}</b><i></i></button>
 <div class="coverLinks">${direct?`<button data-do="hall">${icon('home')}模式大厅</button>`:`<button data-do="album">${icon('hero')}英雄图鉴</button>`}<i></i><button data-do="help">${icon('help')}玩法说明</button></div></div>
 ${faces.map(tag).join('')}<div class="coverTrim" aria-hidden="true"></div></div>`);
}
act.cover=cover;
act.enterGame=()=>{
 if(screen!=='cover')return;
 if(bundle?.startMode==='multi'){mode='multi';home()}else hall();
 play('join');
};
// This album edits only the opening artwork. It never locks a player's choice.
function album(id){
 const h=starterById.get(id)||coverPair()[0],k=spellOf(h),page=h.group,idx=starters.indexOf(h),shown=coverPair();
 const navigation=realms.map((name,i)=>btn('album',name,i===page?'selected':'',realmHeroes[i][0].id,`aria-pressed="${i===page}"`)).join('');
 const cards=realmHeroes[page].map(x=>`<button class="albumSlot ${h===x?'selected':''}" aria-pressed="${h===x}" data-do="album" data-v="${x.id}"><span>${portrait(x)}</span>${x.name}</button>`).join('');
 panel(icon('hero')+'英雄图鉴',`<div class="atlas" style="--light:${k.light};--aura:${k.color}">
 <div class="fullPrint ${h.id}" role="group" aria-label="${h.name}的完整立绘">${atmosphere(h)}<button data-do="showSpell" data-v="${h.id}" class="artTry">${icon('play')}试放大招</button></div>
 <div class="atlasInfo"><div class="albumTabs">${navigation}</div>
 <div class="atlasCounter"><span>NOVA　/　${String(idx+1).padStart(2,'0')}　·　30</span>${h.role}</div>
 <div class="atlasName"><b>${h.name}</b><span>${icon(k.ico)}${h.spell}</span></div>
 <p>${h.bio}</p><div class="albumSlots">${cards}</div>
 <div class="albumSet">${[0,1].map(i=>btn('useCover',shown[i]===h?'已在封面'+(i?'右侧':'左侧'):'设为封面'+(i?'右侧':'左侧'),'sm',i+':'+h.id,shown[i]===h?'disabled':'')).join('')}</div></div></div>`, '',{size:'artBook'});
}
act.album=album;
act.useCover=v=>{
 const [side,id]=v.split(':'),i=+side,shown=coverPair().map(h=>h.id);
 if(shown[1-i]===id)shown[1-i]=shown[i];shown[i]=id;
 S.coverArt=shown;const saved=save();cover();say(saved?'封面已更新':'已更换本次封面，本机空间不足，无法保存');
};
