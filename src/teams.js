let rosters,quickTeams=false;
act.teams=v=>{quickTeams=false;rosters=copy(S.teams);teamScreen();if(v!=='')$('#team'+v).select()};
function teamScreen(keep=false){
 const form=rosters.map((t,i)=>`<section class="teamBox c${i}"><div class="teamHead">${icon('heart')}<input class="teamName" id="team${i}" data-roster="${i}" maxlength="8" aria-label="${sideLabel[i]}队名" value="${esc(t.name)}" placeholder="${sideLabel[i]}队名"><small>${t.members.length} 人</small></div>
 <div class="roster">${t.members.map((m,k)=>`<div class="member"><small>${k+1}</small><select aria-label="${sideLabel[i]} ${k+1} 号头像" data-icon="${i}:${k}">${faces.map((f,j)=>`<option value="${j}" ${m.face===j?'selected':''}>${f}</option>`).join('')}</select><input data-roster="${i}:${k}" aria-label="${sideLabel[i]} ${k+1} 号姓名" maxlength="12" value="${esc(m.name)}" placeholder="${k+1} 号选手">${t.members.length>1?ib('delPlayer','minus','移除该选手',i+':'+k,'sm subtle'):''}</div>`).join('')}</div>
 ${t.members.length<60?btn('addPlayer',icon('plus')+'添加队员','subtle sm',i):''}</section>`).join('');
 panel(icon('people')+'队伍与阵容',`<div class="spread rosterHeading"><p class="note">按名单顺序轮换，空白姓名会使用选手编号。</p>${rosterEntry('teams')}${btn('split','粘贴名单分队','sm')}</div><div class="teamColumns">${form}</div>`,btn('shuffleTeams','随机重分','subtle')+`<label class="turnCheck"><input type="checkbox" id="teamTurns" ${rosters.turns??S.rules.turns?'checked':''}>一人一题</label>`+'<i class="fill"></i>'+btn('close','取消')+btn('saveTeams','保存阵容','primary'),{size:'wide',keep,close:()=>{const fromQuick=quickTeams;quickTeams=false;if(fromQuick)renderLaunch();else dismiss()}});
 $('#teamTurns').onchange=e=>rosters.turns=e.target.checked;
 $$('[data-roster]').forEach(el=>el.oninput=()=>{const [i,k]=el.dataset.roster.split(':');if(k===undefined)rosters[i].name=el.value;else rosters[i].members[k].name=el.value});
 $$('[data-icon]').forEach(el=>el.onchange=()=>{const [i,k]=el.dataset.icon.split(':');rosters[i].members[k].face=+el.value});
}
act.addPlayer=v=>{
 const list=rosters[v].members;list.push({name:'',face:(list.length*2+Number(v))%faces.length});teamScreen(true);
 const el=$(`[data-roster="${v}:${list.length-1}"]`);el.focus();el.scrollIntoView({block:'nearest'});
};
act.delPlayer=v=>{const [i,j]=v.split(':');rosters[i].members.splice(+j,1);teamScreen(true)};
act.split=()=>{
 panel(icon('people')+'名单分队',`<p class="note">每行一个人名，也可用逗号、顿号或制表符分隔。随机分成两队后仍可编辑，保存阵容后生效。</p><textarea id="names" rows="8" placeholder="林晓雨&#10;陈星&#10;周一帆&#10;李乐">${esc(rosters.flatMap(t=>t.members).map(m=>m.name).filter(Boolean).join('\n'))}</textarea>`,btn('close','返回')+btn('distribute','随机分队','primary'),{close:()=>teamScreen(),size:'small'});
};
function spreadTeams(list){
 list=shuffle(list);rosters[0].members=list.slice(0,Math.ceil(list.length/2));rosters[1].members=list.slice(Math.ceil(list.length/2));teamScreen();say('已随机分队，点击保存阵容生效');
}
act.distribute=()=>{
 const arr=$('#names').value.split(/[\n,，、\t;；]+/).map(clean).filter(Boolean);
 if(arr.length<2||arr.length>120)return say('请输入 2 至 120 位选手');
 if(arr.some(a=>a.length>12))return say('每位姓名最多 12 个字符，请检查分隔符');
 spreadTeams(arr.map((name,i)=>({name,face:i%faces.length})));
};
act.shuffleTeams=()=>spreadTeams(rosters.flatMap(t=>t.members));
act.saveTeams=()=>{
 const teams=rosters.map((t,i)=>({hero:t.hero,name:clean(t.name)||defaults(i).name,members:t.members.map(m=>({...m,name:clean(m.name)}))}));
 if(teams[0].name===teams[1].name)return say('请为两支队伍设置不同的名字');
 S.teams=teams;S.rules.turns=$('#teamTurns').checked;save();
 if(quickTeams){quickTeams=false;renderLaunch();say('已更新两队阵容');return}
 refreshSetup();
};
