/* AIぱぐお 一問一答ドリル（○×）：カード範囲と相互リンク、正解+1／完走+5コイン */
(function(){
"use strict";
var D = window.DRILL_DATA;  // {setId,setName,questions:[{uid,q,answer,exp,kaisetsu,term}]}
var P = window.PugAI;
var $ = function(id){ return document.getElementById(id); };
var SESSION = 20;
var queue = [], idx = 0, correct = 0, answered = false;
function gaEv(n,extra){try{if(typeof window.gtag!=="function")return;var p={site:location.hostname,host:location.hostname,page_path:location.pathname};if(extra)for(var k in extra)p[k]=extra[k];window.gtag("event",n,p);}catch(e){}}

function shuffleArr(a){
  for(var i = a.length - 1; i > 0; i--){
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function renderStatus(){
  var st = P.statusText();
  $("coin-count").textContent = st.coins;
  $("streak-count").textContent = st.streak;
}
function start(){
  queue = shuffleArr(D.questions.slice()).slice(0, Math.min(SESSION, D.questions.length));
  idx = 0; correct = 0;
  $("drill-result").style.display = "none";
  $("drill-stage").style.display = "block";
  gaEv("drill_start",{set_id:D.setId,total:queue.length});
  render();
}
function render(){
  renderStatus();
  answered = false;
  var q = queue[idx];
  $("q-count").textContent = "第" + (idx + 1) + "問 / " + queue.length + "問";
  $("q-progress").style.width = (idx / queue.length * 100) + "%";
  $("q-text").textContent = q.q;
  $("q-feedback").style.display = "none";
  $("btn-maru").disabled = false;
  $("btn-batsu").disabled = false;
  $("btn-next").style.display = "none";
}
function answer(choice){
  if(answered) return;
  answered = true;
  var q = queue[idx];
  var ok = (choice === q.answer);
  if(ok){ correct++; P.onDrillCorrect(q.uid); }
  gaEv("answer_submit",{source:"drill",result:ok?"correct":"incorrect",set_id:D.setId,position:idx+1});
  gaEv(ok?"answer_correct":"answer_incorrect",{source:"drill",result:ok?"correct":"incorrect",set_id:D.setId,position:idx+1});
  $("btn-maru").disabled = true;
  $("btn-batsu").disabled = true;
  var fb = $("q-feedback");
  fb.style.display = "block";
  fb.className = "drill-feedback " + (ok ? "ok" : "ng");
  fb.innerHTML =
    "<p class=\"fb-head\">" + (ok ? "⭕ 正解！" : "❌ 不正解") +
    "　答えは「" + (q.answer ? "○" : "×") + "」</p>" +
    "<p><strong>" + q.term + "</strong>：" + q.exp + "</p>" +
    "<p class=\"term-links\"><a href=\"" + q.kaisetsu + "\">📖 「" + q.term + "」の解説はこちら</a>／" +
    "<a href=\"/wordbook/?set=" + D.setId + "&card=" + (q.cardUid || q.uid) + "\">📚 単語カードで復習する</a></p>";
  $("btn-next").style.display = "inline-block";
  $("btn-next").textContent = (idx >= queue.length - 1) ? "結果を見る →" : "次の問題へ →";
  renderStatus();
}
function next(){
  if(idx >= queue.length - 1){ finish(); return; }
  idx++;
  render();
}
function finish(){
  $("drill-stage").style.display = "none";
  var r = $("drill-result");
  r.style.display = "block";
  var pct = Math.round(correct / queue.length * 100);
  $("result-text").innerHTML =
    queue.length + "問中 <strong>" + correct + "問正解</strong>（正答率" + pct + "%）" +
    (pct >= 90 ? "<br>すごい！この範囲はかなり身についています🎉" :
     pct >= 70 ? "<br>いい調子です。間違えた用語を単語カードで復習しましょう。" :
     "<br>まずは単語カードで用語を覚えてから、もう一度挑戦してみましょう。");
  P.onDrillComplete(D.setId);
  gaEv("drill_complete",{set_id:D.setId,total:queue.length,correct:correct,accuracy_bucket:(function(p){return p>=90?'90_plus':p>=70?'70_89':p>=50?'50_69':'under_50';})(Math.round(correct/queue.length*100))});
  renderStatus();
}
document.addEventListener("DOMContentLoaded", function(){
  $("btn-maru").addEventListener("click", function(){ answer(true); });
  $("btn-batsu").addEventListener("click", function(){ answer(false); });
  $("btn-next").addEventListener("click", next);
  $("btn-retry").addEventListener("click", start);
  document.addEventListener("paguo-coins", renderStatus);
  start();
});
})();
