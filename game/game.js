/* AIぱぐお育成（最小実装）：単語カード・ドリルで貯めたコインで段階が上がる育成型
   勉強が主役、育成は息抜き。コインは単語帳と共通（paguo-ai-v1）。 */
(function(){
"use strict";
var P = window.PugAI;
function gaEv(n,extra){try{if(typeof window.gtag!=="function")return;var p={site:location.hostname,host:location.hostname,page_path:location.pathname,game_id:"ai_ikusei"};if(extra)for(var k in extra)p[k]=extra[k];window.gtag("event",n,p);}catch(e){}}
/* 継続計測（2026-12-13）: return_visit は計測専用キー paguo-ai-analytics-v1 のみ使用（既存セーブ不変）。play_5min は滞在5分・セッション内1回。 */
function gaRetention(){
  try{
    var meta={};
    try{ meta=JSON.parse(localStorage.getItem("paguo-ai-analytics-v1")||"{}")||{}; }catch(e){ meta={}; }
    var d=new Date();
    var td=d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2);
    var last=meta.lastVisit||"";
    if(last && last<td){
      var days=Math.round((Date.parse(td)-Date.parse(last))/86400000);
      if(days>=1) gaEv("return_visit",{days_since:Math.min(days,365),return_bucket:days===1?"next_day":days<=6?"2_6_days":days===7?"7_days":days<=29?"8_29_days":"30_plus_days",page_area:"game"});
    }
    if(meta.lastVisit!==td){ meta.lastVisit=td; try{ localStorage.setItem("paguo-ai-analytics-v1",JSON.stringify(meta)); }catch(e){} }
  }catch(e){}
  setTimeout(function(){
    try{ if(sessionStorage.getItem("paguoAiPlay5")) return; sessionStorage.setItem("paguoAiPlay5","1"); }catch(e){}
    gaEv("play_5min",{});
  },5*60*1000);
}
var $ = function(id){ return document.getElementById(id); };
// 9段階：初心者 → AI使いこなし → …
var STAGES = [
  { name:"AIはじめまして", icon:"🥚", cost:0,   msg:"AIって、なんだか難しそう…。でも、しっぽはワクワクしてる。" },
  { name:"用語見習い",       icon:"🐣", cost:30,  msg:"ハルシネーション、覚えた。強がってるけど、実は嬉しい。" },
  { name:"プロンプト入門",   icon:"🌱", cost:80,  msg:"役割と条件を書くと、答えが変わる。ちょっと楽しくなってきた。" },
  { name:"AI活用ビギナー",   icon:"📝", cost:160, msg:"要約と下書きは任せられるようになった。確認は自分でやるけどね。" },
  { name:"コード読み",       icon:"💻", cost:280, msg:"Pythonのコード、なんとなく読める。しっぽが正直に揺れてる。" },
  { name:"AI使いこなし",     icon:"🚀", cost:450, msg:"RAGもエージェントも、仕組みが分かると怖くない。" },
  { name:"データの達人",     icon:"📊", cost:700, msg:"数字の裏側まで見えるようになってきた。" },
  { name:"AIアーキテクト見習い", icon:"🏗️", cost:1050, msg:"仕組みを設計する側に回ってきた。強がりじゃなく、本当に。" },
  { name:"AIぱぐお・マスター", icon:"👑", cost:1500, msg:"知ることを楽しく、学ぶことを身近に。しっぽも堂々としてる。" }
];
function render(){
  var lv = P.state.game.level;
  var st = STAGES[lv];
  $("game-icon").textContent = st.icon;
  $("game-stage").textContent = "第" + (lv + 1) + "段階：" + st.name;
  $("game-msg").textContent = "「" + st.msg + "」";
  $("coin-count").textContent = P.state.coins;
  $("streak-count").textContent = P.statusText().streak;
  var known = Object.keys(P.state.marks).filter(function(k){ return P.state.marks[k] === "known"; }).length;
  $("known-count").textContent = known;
  var btn = $("levelup-btn");
  if(lv >= STAGES.length - 1){
    btn.disabled = true;
    btn.textContent = "🎉 最終段階に到達しました";
    $("next-info").textContent = "ここからは、覚えた用語を仕事や学習で使いこなす番です。";
  }else{
    var next = STAGES[lv + 1];
    btn.disabled = P.state.coins < next.cost;
    btn.textContent = "🪙 " + next.cost + "コインで「" + next.name + "」へ育てる";
    $("next-info").textContent = P.state.coins < next.cost
      ? "あと" + (next.cost - P.state.coins) + "コイン必要です。単語カードの裏面（+1）・覚えた（+2）・完走（+5）・ドリル正解（+1）で貯まります。"
      : "コインが貯まりました。育ててみましょう！";
  }
  $("stage-list").innerHTML = STAGES.map(function(s, i){
    var mark = i < lv ? "✅" : i === lv ? "▶️" : "🔒";
    return "<li>" + mark + " " + s.icon + " 第" + (i+1) + "段階「" + s.name + "」" +
      (i > 0 ? "（" + s.cost + "コイン）" : "") + "</li>";
  }).join("");
}
document.addEventListener("DOMContentLoaded", function(){
  $("levelup-btn").addEventListener("click", function(){
    var lv = P.state.game.level;
    if(lv >= STAGES.length - 1) return;
    var next = STAGES[lv + 1];
    if(P.state.coins < next.cost) return;
    P.state.coins -= next.cost;
    P.state.game.level = lv + 1;
    P.state.game.spent += next.cost;
    P.save();
    gaEv("level_up",{stage:lv+2}); if(lv+1>=STAGES.length-1) gaEv("game_complete",{stage:lv+2});
    P.toast("🎉 「" + next.name + "」に育ちました！");
    render();
  });
  document.addEventListener("paguo-coins", render);
  render();
  gaEv("game_start",{stage:P.state.game.level+1});
  gaRetention();
  gaEv("game_start",{stage:P.state.game.level+1});
});
})();
