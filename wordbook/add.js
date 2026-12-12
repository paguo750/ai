/* AIぱぐお 単語帳に追加：分野ごとに表示/非表示、一括追加・一括削除（ダイアログなし2タップ確認） */
(function(){
"use strict";
var DATA = window.WB_DATA;
var P = window.PugAI;
var $ = function(id){ return document.getElementById(id); };

function renderCounts(){
  $("star-count").textContent = P.state.starred.length;
  $("coin-count").textContent = P.state.coins;
}
function build(){
  var wrap = $("add-groups");
  wrap.innerHTML = "";
  DATA.sets.forEach(function(s){
    var cards = DATA.cards.filter(function(c){ return c.set === s.id; });
    var sec = document.createElement("section");
    sec.className = "add-group";
    var starredInSet = cards.filter(function(c){ return P.isStarred(c.uid); }).length;
    sec.innerHTML =
      "<h2>" + s.name + " <small>（" + starredInSet + "/" + cards.length + "枚を登録中）</small></h2>" +
      "<p>" + s.desc + "</p>" +
      "<p class=\"add-actions\">" +
      "<button type=\"button\" class=\"btn sub toggle-list\">カード一覧を表示する</button> " +
      "<button type=\"button\" class=\"btn bulk-add\">この分野を全部追加</button> " +
      "<button type=\"button\" class=\"btn danger bulk-remove\">この分野を全部外す</button></p>" +
      "<ul class=\"add-list\" style=\"display:none\"></ul>";
    var list = sec.querySelector(".add-list");
    cards.forEach(function(c){
      var li = document.createElement("li");
      var star = P.isStarred(c.uid);
      li.innerHTML = "<button type=\"button\" class=\"star-toggle\" aria-pressed=\"" + star + "\">" +
        (star ? "★" : "☆") + "</button> <strong></strong> <span class=\"add-back\"></span> " +
        "<a href=\"" + c.kaisetsu + "\">解説</a>";
      li.querySelector("strong").textContent = c.term;
      li.querySelector(".add-back").textContent = "— " + c.back;
      li.querySelector(".star-toggle").addEventListener("click", function(){
        var added = P.toggleStar(c.uid);
        this.textContent = added ? "★" : "☆";
        this.setAttribute("aria-pressed", added ? "true" : "false");
        renderCounts();
        sec.querySelector("h2 small").textContent =
          "（" + cards.filter(function(x){ return P.isStarred(x.uid); }).length + "/" + cards.length + "枚を登録中）";
      });
      list.appendChild(li);
    });
    var toggleBtn = sec.querySelector(".toggle-list");
    toggleBtn.addEventListener("click", function(){
      var open = list.style.display !== "none";
      list.style.display = open ? "none" : "block";
      toggleBtn.textContent = open ? "カード一覧を表示する" : "カード一覧を隠す";
    });
    // 一括操作は確認ダイアログを使わず2タップ確認（スマホ内蔵プレビューでも動く形）
    function arm(btn, label, fn){
      if(btn.dataset.armed === "1"){
        btn.dataset.armed = "";
        btn.textContent = label;
        fn();
      }else{
        btn.dataset.armed = "1";
        btn.textContent = "本当に実行しますか？もう一度タップ";
        setTimeout(function(){
          if(btn.dataset.armed === "1"){ btn.dataset.armed = ""; btn.textContent = label; }
        }, 4000);
      }
    }
    sec.querySelector(".bulk-add").addEventListener("click", function(){
      var btn = this;
      arm(btn, "この分野を全部追加", function(){
        cards.forEach(function(c){ if(!P.isStarred(c.uid)) P.state.starred.push(c.uid); });
        P.save(); build(); renderCounts();
        P.toast("⭐︎「" + s.name + "」を自作単語帳に追加しました");
      });
    });
    sec.querySelector(".bulk-remove").addEventListener("click", function(){
      var btn = this;
      arm(btn, "この分野を全部外す", function(){
        var ids = {};
        cards.forEach(function(c){ ids[c.uid] = true; });
        P.state.starred = P.state.starred.filter(function(u){ return !ids[u]; });
        P.save(); build(); renderCounts();
        P.toast("「" + s.name + "」を自作単語帳から外しました");
      });
    });
    wrap.appendChild(sec);
  });
  renderCounts();
}
document.addEventListener("DOMContentLoaded", build);
})();
