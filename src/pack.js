act.packQuick=()=>{if(!deck().id)return act.library();viewed=deck();packDialog(false)};
act.packDeck=()=>packDialog(true);
function packDialog(fromLibrary){
 stopVoice();const back=fromLibrary?library:dismiss,assigned=party.slice(0,seatCount()).map(p=>p.hero);
 const custom=gallery.filter(h=>assigned.includes(h.id)||S.teams.some(t=>t.hero===h.id));
 panel(icon('download')+'打包课件',`<div class="prose"><h3>${esc(viewed.name)} · ${viewed.list.length} 题</h3><p>课件包含当前题库、封面和课堂设置。${custom.length?'自定义英雄图片可在下方勾选。':''}HTML 课件可在教室电脑上用 Edge 直接打开，桌面版也可以导入 JSON 课件。${mode==='randomOne'?'打开课件后可直接进入单人随机。抽签名单和上场进度仅保存在本机。':mode==='pairs'?'本次保存的 HTML 可从封面直接进入知识消消乐。':mode==='multi'?'本次保存的 HTML 可从封面直接进入多人选角。':''}</p>
 ${custom.length?`<label class="agree"><input type="checkbox" id="withHeroes">包含双人及多人已选的自定义英雄图片（${custom.length} 张）</label>`:''}
 <label class="agree"><input type="checkbox" id="withRoster">包含两队队名、成员姓名和头像</label><p class="note">默认使用匿名阵容，多人 PK 和消消乐的选手姓名与抽签名单不打包。文件不含战绩、未出战的自定义图片和其他自建题库。${custom.length?'若英雄图片为学生照片，请注意分享范围。':''}</p></div>`,btn('close','返回')+btn('exportJSON','保存 JSON')+btn('exportGame',icon('download')+'保存 HTML','primary'),{close:back,size:'small'});
 act.exportJSON=()=>act.exportGame('json');
 act.exportGame=(format)=>{
  const heroes=$('#withHeroes')?.checked?custom:[],teams=S.teams.map((t,i)=>({...($('#withRoster').checked?t:defaults(i)),hero:t.hero}));
  const present=[...starters,...heroes].map(h=>h.id);
  teams.forEach((t,i)=>{if(!present.includes(t.hero))t.hero=starters.find(s=>s.id!==teams[1-i].hero).id});
  const data={id:uid(),...(usesSeats()?{startMode:mode}:{}),deck:{...(mode==='pairs'?pairedDeck(viewed):viewed),id:uid(),name:isBuilt(viewed)?(viewed.name+' · 课件'):viewed.name},rules:S.rules,partyHeroes:assigned.map((id,i)=>present.includes(id)?id:seatDefaults[i]),coverArt:coverPair().map(h=>h.id),teams,heroes};
  const json=JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
  if(format==='json'){download('星穹对决-'+viewed.name+'.json',json,'application/json');return back()}
  const end='</scr'+'ipt>';
  // Let Blob append the large scripts directly, instead of flattening a 10 MB
  // string together with the teacher's lesson on every export.
  const html=['<!doctype html>\n<html lang="zh-CN">\n',document.head.outerHTML,'\n<body>\n',shell,
   '\n<script id="pack" type="application/json">',json,end,'\n',$('#sheet').outerHTML,'\n',$('#engine').outerHTML,'\n</body></html>'];
  download('星穹对决-'+viewed.name+'.html',html,'text/html;charset=utf-8');back();say('请保存离线课件');
 };
}
