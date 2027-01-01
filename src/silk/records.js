// A single optional teacher panel, outside the play loop. Only the first
// three current looks are painted, independently of the size of the class.
act.silkArchive=(tab,origin)=>{
 const fromRanking=typeof origin==='function';
 if(!fromRanking&&!['silkSetup','silkResult'].includes(screen))return;
 let c=activeRoster(),beauty=fromRanking&&tab==='style';
 const setup=!fromRanking&&setupReady();
 function display(){
  const book=c?readClass(c.id):null,rows=!c||book.blocked?[]:classBoard(c,book,beauty);
  const classMenu=c?`<select id="silkBoardClass" aria-label="查看班级">${rosters().map((item,index)=>`<option value="${index}" ${item===c?'selected':''}>${esc(item.label)} · ${item.people.length} 人</option>`).join('')}</select>`:'';
  const tabs=action('Board','答题榜','answer','',pressed(!beauty))+action('Board','魅力榜','style','',pressed(beauty));
  const guide=beauty?'魅力值 = 不同单品数 × 5 ＋ 当前造型风格分。风格分最高 100，不影响答题胜负。':'本班累计成绩 · 每答对一题得 10 分。抢答未抢到不计作答次数，同分并列。';
  const winners=rows.slice(0,3).map((row,j)=>`<section class="tone${j}"><div class="silkStand">${avatar('rank-'+j,row.look,row.name)}</div><b>第 ${row.rank} 名　${esc(row.name)}</b><strong>${row.score} ${beauty?'魅力':'分'}</strong></section>`).join('');
  const headings=beauty?['名次','同学','魅力值','单品数','风格分']:['名次','同学','得分','答对 / 作答','正确率'];
  const table=rows.map(row=>`<tr><td>${row.rank}</td><th scope="row">${esc(row.name)}</th><td>${row.score}</td><td>${beauty?row.count:row.hits+' / '+row.attempts}</td><td>${beauty?row.style:row.rate}</td></tr>`).join('');
  const empty=book?.blocked?'这份衣橱暂时无法读取，原始记录已保留。':!c?'先在开局页选择班级，或导入衣橱的私人备份。':`还没有成绩。用「${byNumber(c)?'学号选人':'点名选人'}」或「随机选人」答完一局就会在这里显示。`;
  const area=rows.length?`<div class="silkPodium">${winners}</div><div class="silkTopTable"><table><thead><tr>${headings.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${table}</tbody></table></div>`:`<p class="silkEmpty">${empty}</p>`;
  const backup=c&&!book.blocked?btn('silkBackup','私人备份','subtle'):'';
  const load=setup?btn('silkRestore','导入备份','subtle'):'';
  const send=rows.length?btn('silkAnon','匿名 CSV')+btn('silkNamesCSV','含姓名 CSV'):'';
  panel(icon('trophy')+(fromRanking?'星穹衣橱 · '+(beauty?'魅力榜':'答题榜'):'班级衣橱'),`<div class="silkRankBar">${classMenu}<div>${tabs}</div></div><p class="silkGuide">${guide}</p>${area}`+
   (setup?'<input type="file" id="silkPrivateFile" accept=".json,application/json" hidden>':''),
   backup+load+'<i class="fill"></i>'+send+btn('close',fromRanking?'返回总榜':'返回','primary'),{close:fromRanking?origin:dismiss,size:'wide silkBoardDialog',dispose:releaseMenu('Board','Anon','NamesCSV','Backup','Restore')});
  rows.slice(0,3).forEach((row,j)=>renderModel($('#silk-rank-'+j),row.look));
  if(c)$('#silkBoardClass').onchange=e=>{c=rosters()[+e.target.value];display()};
  act.silkBoard=type=>{beauty=type==='style';display()};
  const give=names=>csv('星穹衣橱-'+(beauty?'魅力榜':'答题榜')+(names?'-含姓名':'-匿名'),scoreRows(rows,beauty,names));
  act.silkAnon=()=>give(false);
  act.silkNamesCSV=()=>confirmBox('导出含姓名榜单',`<p>文件包含「${esc(c.label)}」学生姓名和成绩，请妥善保管。</p>`,'导出含姓名 CSV',()=>{give(true);display()},display);
  act.silkBackup=()=>confirmBox('下载私人备份',`<p>包含「${esc(c.label)}」的名单、已保存的班级分组、缺席状态、单品、定妆和衣橱累计成绩。请单独保管，勿公开分发。题库与逐题战报请另行导出。</p>`,'下载备份',()=>{
   const fresh=readClass(c.id);
   if(!pictureStore.isCurrent())return say('本机资料有更新，请重新打开游戏再备份');
   if(fresh.blocked||fresh.raw!==book.raw){display();return say('衣橱刚刚有变化，请检查后重新备份')}
   download('星穹衣橱-私人备份.json',JSON.stringify(privateClass(c,fresh)),'application/json');display();
  },display);
  if(!setup)return;
  const input=$('#silkPrivateFile');act.silkRestore=()=>input.click();
  input.onchange=async()=>{
   const f=input.files[0];input.value='';if(!f)return;
   try{
    if(f.size>16*1024*1024)throw Error('请使用 16 MB 以内的私人备份');
    const text=await f.text();if(!input.isConnected)return;
    const original=JSON.parse(text.replace(/^\ufeff/,'')),data=parsePrivate(original);
    const info=data.legacy?'旧版将带入已拥有的角色、单品、定妆、当前搭配和累计答题记录。原版相册、礼盒和巡演印章仍留在原文件。':'';
    const optional=data.legacy&&original.roster.some((row,i)=>legacyNumber(row)&&data.people[i]===clean(row.name));
    const numbers=optional?'<label class="agree"><input type="checkbox" id="silkLegacyNumbers">名单上显示所有学号，方便按学号选人</label><p class="note">默认只给重名同学加学号。请按本班习惯选择。</p>':'';
    confirmBox('导入为新班级',`<p>「${esc(data.label)}」共 ${data.people.length} 人，包含 ${data.students.size} 份衣橱记录。${data.fixedGroups?'同时恢复 '+data.fixedGroups.length+' 个固定小组。':''}已有班级不变。${info}</p>${numbers}`,
     '导入新班级',()=>{
      let chosen=data;
      if($('#silkLegacyNumbers')?.checked){
       try{chosen=parsePrivate(original,true)}catch{return say('部分姓名和学号合并后超过 12 个字符或重复。可取消勾选，按原名单导入。',5500)}
      }
      const created=restoreClassBook(chosen);
      if(!created){display();return say('本机空间不足或其他窗口有更改，未完成恢复。请保留原备份。',5200)}
      desk.numbers=false;anonymous();showSetup();say('已恢复「'+created.label+'」 · '+created.people.length+' 人');
     },display);
   }catch(error){if(input.isConnected)say(error instanceof SyntaxError?'文件格式不正确，请使用衣橱私人备份。':error.message,5500)}
  };
 }
 display();
};
function restoreClassBook(data){
 if(!setupReady()||!pictureStore.isCurrent())return null;
 // An exported number range becomes an ordinary class. Keep its display
 // name distinct from the live range that remains in both pickers.
 const old=S.classes,prior=S.lastClass,c=classForRestore(data,rosters()),book=readClass(c.id);
 if(book.blocked||book.raw!==null||old.some(row=>row.id===c.id))return null;
 if(!writeClass(book,data.students))return null;
 const previous={groups:S.groups,groupSets:S.groupSets,useGroups:S.useGroups};
 S.classes=[...old,c];S.lastClass=c.id;
 if(data.fixedGroups)activateClassGroups(S,[rosterGroupSet(c.id,data.fixedGroups)],c.id);
 if(save(true))return c;
 S.classes=old;S.lastClass=prior;Object.assign(S,previous);
 try{
  const key=lockerKey(c.id);if(localStorage.getItem(key)===book.raw)localStorage.removeItem(key);
  // A portable roster may have succeeded before local history failed.
  if(portableClasses||sourceData)save(true);
 }catch{}
 return null;
}
