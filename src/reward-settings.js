// Also used by the desktop workbench, which does not load the wheel UI.
function DEFAULT_REWARDS(){
 return {
  win: [
    '星穹积分 +10 分',
    '免写一次小作业 / 抄写券',
    '老师小印章 / 贴纸兑换券',
    '小零食 / 神秘小礼物',
    '优先选座权一次',
    '点一首课间音乐特权'
  ],
  lose: [
    '起立为胜方鼓掌 5 秒',
    '模仿本局英雄胜利动作 3 秒',
    '大声朗读本课重点 1 遍',
    '讲一个冷笑话或绕口令',
    '比一个超帅的耶拍照',
    '给同桌夸一句真心话'
  ]
 };
}

// Local profiles predate portable prizes. Repair each missing list independently.
function ensureRewards(){
 const old=S.rewards;
 if(old&&['win','lose'].every(k=>Array.isArray(old[k])&&old[k].length&&old[k].every(v=>typeof v==='string'&&v&&v===clean(v))))return;
 const next=DEFAULT_REWARDS();
 for(const k of ['win','lose']){
  const items=Array.isArray(old?.[k])&&old[k].filter(v=>typeof v==='string').map(clean).filter(Boolean);
  if(items?.length)next[k]=items;
 }
 S.rewards=next;
}
// Awards, target pupils, progress and spin history never travel with the wheel settings.
function rewardFields(state){
 if(!state.rewards)return {};
 const {win,lose}=state.rewards;
 return {rewards:{win,lose},rewardPublic:state.rewardPublic!==false};
}
function sameRewards(a,b){
 return (a.rewardPublic!==false)===(b.rewardPublic!==false)&&['win','lose'].every(k=>
  a.rewards[k].length===b.rewards[k].length&&a.rewards[k].every((item,i)=>item===b.rewards[k][i]));
}
function customRewards(s){
 return !!s.rewards&&!sameRewards(s,{rewards:DEFAULT_REWARDS()});
}
