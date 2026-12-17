// Remember hero choices, never put student names into lesson presets.
const seatDefaults=[0,3,21,10,13,28,19,7,23,2,14,25].map(n=>starters[n].id);
function partySetup(ids,custom=gallery){
 const allowed=new Set([...starters,...custom].map(h=>h.id));
 return seatDefaults.map((fallback,i)=>({hero:allowed.has(ids?.[i])?ids[i]:fallback,name:'',page:0,open:false,locked:false,preview:-Infinity}));
}
const party=partySetup(S.partyHeroes);
// Opening the game never starts the lesson or the timer.
const coverDefault=['nova00','nova03'];
function coverPair(){return coverDefault.map((id,i)=>starterById.get(S.coverArt?.[i])||starterById.get(id))}
