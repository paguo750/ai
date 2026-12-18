/* AIぱぐお 単語帳UI（受験の確定仕様を踏襲）
   表裏自由行き来／次へ・前へ（カード左右矢印）／☆★自作単語帳切替／解説はこちら（大）／
   まだ（赤）・答えを見る・覚えた（緑）／未習得のみ・シャッフルはチェックボックス／
   全画面はカード上部固定＋下部コマンド固定・左上「元の画面に戻す」常時表示／
   スライダー（現在〜総数ドラッグ）／表裏逆転チェック／コイン共通 */
(function(){
"use strict";
var DATA = window.WB_DATA;           // {sets:[{id,name,desc}], cards:[{uid,set,term,back,kaisetsu}]}
var P = window.PugAI;
var $ = function(id){ return document.getElementById(id); };

var params = new URLSearchParams(location.search);
var currentSet = params.get("set") || "starred";
var startCard = params.get("card") || "";
var queue = [];      // 表示中のカード配列
var idx = 0;
var flipped = false;
var completedFired = false;
/* 復習計測（2026-12-13）: 専用SRS復習モードが無いため「未習得のみ」表示を復習セッションとして review_start/review_complete（受験命名）で測る。 */
var reviewActive = false, reviewJudged = 0, reviewCorrect = 0, reviewDone = false;
function reviewToggle(){
  if($("opt-unlearned").checked){
    reviewActive = true; reviewJudged = 0; reviewCorrect = 0; reviewDone = false;
    if(queue.length) gaFs('review_start',{count:queue.length,set_id:currentSet,mode:'unlearned'});
  }else{ reviewActive = false; }
}

function setName(id){
  if(id === "starred") return "⭐︎自作単語帳";
  if(id === "all") return "全カード";
  if(id === "gkentei") return "G検定シラバス範囲";
  var s = DATA.sets.find(function(x){ return x.id === id; });
  return s ? s.name : id;
}
function cardsFor(id){
  if(id === "starred") return DATA.cards.filter(function(c){ return P.isStarred(c.uid); });
  if(id === "all") return DATA.cards.slice();
  if(id === "gkentei") return DATA.cards.filter(function(c){ return DATA.gkSets.indexOf(c.set) !== -1; });
  return DATA.cards.filter(function(c){ return c.set === id; });
}
function shuffleArr(a){
  for(var i = a.length - 1; i > 0; i--){
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function buildQueue(keepUid){
  var list = cardsFor(currentSet);
  if($("opt-unlearned").checked){
    list = list.filter(function(c){ return P.state.marks[c.uid] !== "known"; });
  }
  if($("opt-shuffle").checked) shuffleArr(list);
  queue = list;
  idx = 0;
  completedFired = false;
  if(keepUid){
    var i = queue.findIndex(function(c){ return c.uid === keepUid; });
    if(i >= 0) idx = i;
  }
  flipped = false;
  render();
}
function current(){ return queue[idx] || null; }
function reverse(){ return $("opt-reverse").checked; }

function renderStatus(){
  var st = P.statusText();
  $("coin-count").textContent = st.coins;
  $("streak-count").textContent = st.streak;
  $("mission-text").textContent =
    "今日のミッション：裏面 " + st.missionFlips + "/10枚・覚えた " + st.missionKnown + "/5枚（達成で各+10コイン）";
  var known = DATA.cards.filter(function(c){ return P.state.marks[c.uid] === "known"; }).length;
  $("known-count").textContent = known;
  $("star-count").textContent = P.state.starred.length;
}

/* 表を問い文形式にする（2026-12-19 Ikeda指示・全サイト）。表示側のみ組み立て、
   カードデータ・保存データ・カードIDには触れない。 */
function questionText(term){
  var f = String(term || '').trim();
  if (!f) return f;
  if (/[？?]$/.test(f)) return f;
  if (/(とは|は|か)$/.test(f)) return f + '？';
  if (/(分類|種類|区分|違い|比較|対応|関係|特徴|性質|仕組み|理由|方法|手順|役割|働き|条件|例|順序|流れ|変化|影響|内容|要点|注意点|考え方)$/.test(f)) return f + 'は？';
  if (/[のと・：｜（]/.test(f) && f.length > 14) return f + 'は？';
  return f + 'の定義は？';
}
function render(){
  renderStatus();
  var card = current();
  var empty = $("wb-empty"), stage = $("wb-stage");
  if(!card){
    stage.style.display = "none";
    empty.style.display = "block";
    if(currentSet === "starred" && P.state.starred.length === 0){
      $("wb-empty-text").innerHTML = "自作単語帳はまだ空です。<br>カード右上の「☆ 単語帳に入れる」で、覚えたいカードだけ集められます。まずは下のセットから始めてみましょう。";
    }else if($("opt-unlearned").checked){
      $("wb-empty-text").innerHTML = "この範囲はすべて「覚えた」になっています。🎉<br>「未習得のみ」のチェックを外すと復習できます。";
    }else{
      $("wb-empty-text").textContent = "表示できるカードがありません。";
    }
    document.dispatchEvent(new CustomEvent('wb-card', {detail: null}));
    return;
  }
  empty.style.display = "none";
  stage.style.display = "block";
  var front = reverse() ? (card.back + "　この説明にあたる言葉は？") : questionText(card.term);
  var back  = reverse() ? card.term : card.back;
  $("card-setname").textContent = setName(card.set) + (P.state.marks[card.uid] === "known" ? "　✅覚えた" : P.state.marks[card.uid] === "learning" ? "　🔁まだ" : "");
  $("card-front").textContent = front;
  $("card-back").textContent = back;
  $("card-back").style.display = flipped ? "block" : "none";
  $("card-hint").textContent = flipped ? "カードをタップで表に戻る" : "カードをタップで答えを見る";
  var star = P.isStarred(card.uid);
  var sb = $("star-btn");
  sb.textContent = star ? "★ 入っています（外す）" : "☆ 単語帳に入れる";
  sb.setAttribute("aria-pressed", star ? "true" : "false");
  $("kaisetsu-link").href = card.kaisetsu;
  $("kaisetsu-link").textContent = "📖 「" + card.term + "」の解説はこちら";
  $("drill-link").href = "/drill/" + card.set + ".html";
  $("drill-link").textContent = "⭕ " + setName(card.set) + "の一問一答ドリルで試す";
  var total = queue.length;
  $("count-text").textContent = (idx + 1) + " / " + total + "枚";
  $("progress-bar").style.width = (total ? ((idx + 1) / total * 100) : 0) + "%";
  var slider = $("pos-slider");
  slider.max = total;
  slider.value = idx + 1;
  $("slider-label").textContent = (idx + 1) + " / " + total;
  $("prev-btn").disabled = idx <= 0;
  $("next-btn").disabled = idx >= total - 1;
  document.dispatchEvent(new CustomEvent('wb-card', {detail: {uid: card.uid, word: card.term}}));
}
function gaFs(name, extra){
  try {
    if (typeof window.gtag !== "function") return;
    var p = { site: location.hostname, host: location.hostname, page_path: location.pathname };
    if (extra) for (var k in extra) p[k] = extra[k];
    window.gtag("event", name, p);
  } catch (e) { /* ignore */ }
}
function flip(toBack){
  var card = current(); if(!card) return;
  var next = (typeof toBack === "boolean") ? toBack : !flipped;
  if(next && !flipped){ P.onFlip(card.uid); gaFs('wordbook_card_flip',{set_id:currentSet}); if(!window.__wbStudyStarted){window.__wbStudyStarted=1;gaFs('wordbook_study_start',{set_id:currentSet});} }
  flipped = next;
  render();
}
function move(delta){
  var ni = idx + delta;
  if(ni < 0 || ni >= queue.length) return;
  idx = ni; flipped = false;
  render();
}
function mark(kind){
  var card = current(); if(!card) return;
  P.state.marks[card.uid] = kind;
  P.save();
  if(kind === "known") P.onKnown(card.uid); else P.onLearning();
  gaFs('answer_submit',{source:'wordbook',result:kind==='known'?'correct':'incorrect',set_id:currentSet});
  gaFs(kind==='known'?'answer_correct':'answer_incorrect',{source:'wordbook',result:kind==='known'?'correct':'incorrect',set_id:currentSet});
  if(reviewActive){ reviewJudged++; if(kind === "known") reviewCorrect++; }
  gaFs('answer_submit',{source:'wordbook',result:kind==='known'?'correct':'incorrect',set_id:currentSet});
  gaFs(kind==='known'?'answer_correct':'answer_incorrect',{source:'wordbook',result:kind==='known'?'correct':'incorrect',set_id:currentSet});
  if(idx >= queue.length - 1){
    if(!completedFired){
      completedFired = true;
      P.onComplete(currentSet); gaFs('wordbook_complete',{set_id:currentSet,total:queue.length});
      if(reviewActive && !reviewDone){ reviewDone = true; gaFs('review_complete',{judged:reviewJudged,correct:reviewCorrect,set_id:currentSet,mode:'unlearned'}); }
      P.toast("🎉 この範囲を最後まで終えました！");
    }
    render();
  }else{
    move(1);
  }
}
function initSelect(){
  var sel = $("set-select");
  var opts = [
    ["starred", "⭐︎自作単語帳（自分で集めたカード）"],
    ["all", "全カード（AI・プログラミング）"],
    ["gkentei", "G検定シラバス範囲"]
  ];
  DATA.sets.forEach(function(s){ opts.push([s.id, s.name]); });
  sel.innerHTML = opts.map(function(o){
    return '<option value="' + o[0] + '">' + o[1] + "</option>";
  }).join("");
  if(!opts.some(function(o){ return o[0] === currentSet; })) currentSet = "starred";
  sel.value = currentSet;
  sel.addEventListener("change", function(){
    currentSet = sel.value;
    buildQueue();
    history.replaceState(null, "", "/wordbook/?set=" + encodeURIComponent(currentSet));
  });
}
function init(){
  initSelect();
  $("flashcard").addEventListener("click", function(e){
    if(e.target.closest("button") || e.target.closest("a")) return;
    flip();
  });
  $("star-btn").addEventListener("click", function(e){
    e.stopPropagation();
    var card = current(); if(!card) return;
    var added = P.toggleStar(card.uid); if(added) gaFs('wordbook_create',{source:'star',set_id:currentSet});
    P.toast(added ? "★ 単語帳に追加しました" : "☆ 単語帳から外しました");
    if(currentSet === "starred" && !added) buildQueue();
    else render();
  });
  $("prev-btn").addEventListener("click", function(){ move(-1); });
  $("next-btn").addEventListener("click", function(){ move(1); });
  $("btn-learning").addEventListener("click", function(){ mark("learning"); });
  $("btn-flip").addEventListener("click", function(){ flip(true); });
  $("btn-known").addEventListener("click", function(){ mark("known"); });
  ["opt-unlearned","opt-shuffle"].forEach(function(id){
    $(id).addEventListener("change", function(){ buildQueue(); if(id === "opt-unlearned") reviewToggle(); });
  });
  $("opt-reverse").addEventListener("change", function(){ flipped = false; render(); });
  $("pos-slider").addEventListener("input", function(e){
    idx = Math.max(0, Math.min(queue.length - 1, Number(e.target.value) - 1));
    flipped = false;
    render();
  });
  document.addEventListener("keydown", function(e){
    if(e.target.tagName === "SELECT" || e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable) return;
    if(e.key === "ArrowRight") move(1);
    else if(e.key === "ArrowLeft") move(-1);
    else if(e.key === " "){ e.preventDefault(); flip(); }
  });
  // 全画面：カード上部固定＋下部コマンド固定、左上に「元の画面に戻す」常時表示
  var fsStartedAt = 0;
  function gaFs(name, extra){
    try {
      if (typeof window.gtag !== "function") return;
      var p = { site: location.hostname, host: location.hostname, page_path: location.pathname };
      if (extra) for (var k in extra) p[k] = extra[k];
      window.gtag("event", name, p);
    } catch (e) { /* ignore */ }
  }
  $("fs-open").addEventListener("click", function(){
    if (!document.body.classList.contains("wb-fullscreen")) { fsStartedAt = Date.now(); gaFs("wordbook_fullscreen"); }
    document.body.classList.add("wb-fullscreen");
    window.scrollTo(0,0);
  });
  $("fs-close").addEventListener("click", function(){
    if (document.body.classList.contains("wb-fullscreen")) { gaFs("wordbook_fullscreen_exit", { duration_sec: fsStartedAt ? Math.round((Date.now() - fsStartedAt) / 1000) : 0 }); fsStartedAt = 0; }
    document.body.classList.remove("wb-fullscreen");
  });
  document.addEventListener("paguo-coins", renderStatus);
  buildQueue(startCard || null); gaFs('wordbook_open',{set_id:currentSet});
}
document.addEventListener("DOMContentLoaded", init);
})();
