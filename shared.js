/* AIぱぐお 共通基盤：コイン・ストリーク・今日のミッション・学習記録
   コイン共通ルール：裏面+1／覚えた+2／完走+5／ストリーク／今日のミッション
   保存は端末内 localStorage のみ（サーバー送信なし） */
(function(){
"use strict";
var KEY = "paguo-ai-v1";
function todayStr(d){
  d = d || new Date();
  return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
}
function defaultState(){
  return {
    coins: 0,
    marks: {},            // uid -> "known" | "learning"
    starred: [],          // 自作単語帳に入れた uid
    streak: { last: "", count: 0 },
    mission: { date: "", flips: 0, known: 0, claimedFlips: false, claimedKnown: false },
    flipDay: { date: "", uids: [] },   // 裏面+1 は1枚につき1日1回まで
    knownOnce: [],                     // 覚えた+2 は初回のみ
    doneDay: { date: "", sets: [] },   // 完走+5 はセットごとに1日1回まで
    drillDay: { date: "", sets: [] },
    game: { level: 0, spent: 0 }       // AIぱぐお育成
  };
}
var state = defaultState();
try{
  var raw = localStorage.getItem(KEY);
  if(raw){
    var parsed = JSON.parse(raw);
    var d = defaultState();
    for(var k in d){ if(parsed[k] !== undefined) d[k] = parsed[k]; }
    state = d;
  }
}catch(e){}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(e){}
}
function rollDay(){
  var t = todayStr();
  if(state.mission.date !== t) state.mission = { date:t, flips:0, known:0, claimedFlips:false, claimedKnown:false };
  if(state.flipDay.date !== t) state.flipDay = { date:t, uids:[] };
  if(state.doneDay.date !== t) state.doneDay = { date:t, sets:[] };
  if(state.drillDay.date !== t) state.drillDay = { date:t, sets:[] };
}
function touchStreak(){
  var t = todayStr();
  if(state.streak.last === t) return;
  var y = new Date(); y.setDate(y.getDate()-1);
  if(state.streak.last === todayStr(y)) state.streak.count += 1;
  else state.streak.count = 1;
  state.streak.last = t;
}
var toastTimer = null;
function toast(msg){
  var el = document.getElementById("wb-toast");
  if(!el){
    el = document.createElement("div");
    el.id = "wb-toast";
    el.setAttribute("role","status");
    el.style.cssText = "position:fixed;left:50%;bottom:84px;transform:translateX(-50%) translateY(16px);background:#33691e;color:#fff;font-weight:800;border-radius:999px;padding:12px 22px;box-shadow:0 6px 20px rgba(0,0,0,.3);opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;z-index:999;max-width:92vw;text-align:center";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.opacity = "1";
  el.style.transform = "translateX(-50%) translateY(0)";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){
    el.style.opacity = "0";
    el.style.transform = "translateX(-50%) translateY(16px)";
  }, 2200);
}
function addCoins(n, reason){
  if(n <= 0) return;
  state.coins += n;
  save();
  toast("🪙 +" + n + "コイン" + (reason ? "（" + reason + "）" : "") + "　合計 " + state.coins + "コイン");
  document.dispatchEvent(new CustomEvent("paguo-coins", { detail: state.coins }));
}
function checkMission(){
  var m = state.mission;
  if(!m.claimedFlips && m.flips >= 10){ m.claimedFlips = true; save(); addCoins(10, "今日のミッション：裏面10枚"); }
  if(!m.claimedKnown && m.known >= 5){ m.claimedKnown = true; save(); addCoins(10, "今日のミッション：覚えた5枚"); }
}
window.PugAI = {
  state: state,
  save: save,
  todayStr: todayStr,
  toast: toast,
  addCoins: addCoins,
  // カードの裏面を見た：+1（1枚1日1回）、ミッション・ストリーク更新
  onFlip: function(uid){
    rollDay(); touchStreak();
    state.mission.flips += 1;
    var first = state.flipDay.uids.indexOf(uid) === -1;
    if(first) state.flipDay.uids.push(uid);
    save();
    if(first) addCoins(1, "裏面を見た");
    checkMission();
  },
  // 「覚えた」：初回のみ+2、ミッション更新
  onKnown: function(uid){
    rollDay(); touchStreak();
    state.mission.known += 1;
    var first = state.knownOnce.indexOf(uid) === -1;
    if(first) state.knownOnce.push(uid);
    save();
    if(first) addCoins(2, "覚えた");
    checkMission();
  },
  onLearning: function(){ rollDay(); touchStreak(); save(); },
  // セット完走：+5（セットごとに1日1回）
  onComplete: function(setId){
    rollDay(); touchStreak();
    if(state.doneDay.sets.indexOf(setId) === -1){
      state.doneDay.sets.push(setId); save();
      addCoins(5, "完走");
      return true;
    }
    save(); return false;
  },
  // ドリル正解：+1（問題ごとに1日1回まで uid 単位）
  onDrillCorrect: function(uid){
    rollDay(); touchStreak();
    var key = "drill:" + uid;
    var first = state.flipDay.uids.indexOf(key) === -1;
    if(first) state.flipDay.uids.push(key);
    save();
    if(first) addCoins(1, "ドリル正解");
  },
  onDrillComplete: function(setId){
    rollDay(); touchStreak();
    if(state.drillDay.sets.indexOf(setId) === -1){
      state.drillDay.sets.push(setId); save();
      addCoins(5, "ドリル完走");
      return true;
    }
    save(); return false;
  },
  isStarred: function(uid){ return state.starred.indexOf(uid) !== -1; },
  toggleStar: function(uid){
    var i = state.starred.indexOf(uid);
    if(i === -1) state.starred.push(uid); else state.starred.splice(i,1);
    save();
    return i === -1;
  },
  statusText: function(){
    rollDay();
    var m = state.mission;
    return {
      coins: state.coins,
      streak: state.streak.count,
      missionFlips: Math.min(m.flips,10),
      missionKnown: Math.min(m.known,5)
    };
  }
};
rollDay(); save();
})();
