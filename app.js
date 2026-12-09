/* DailyClip — Watch & Discover. Static, no database. Free to watch, no ad needed. */
var ADSGRAM_BLOCK_ID = ""; /* empty by default; set only after Adsgram approves a new block */
var videos = [];
var view = "home", query = "", cat = "All", sort = "latest";
var shown = 12, lastKey = "";
var adShownThisSession = false;
var tg = (window.Telegram && window.Telegram.WebApp) ? window.Telegram.WebApp : null;
function $(s){ return document.querySelector(s); }
function load(key, def){ try { return JSON.parse(localStorage.getItem(key)) || def; } catch(e){ return def; } }
function save(key, v){ try { localStorage.setItem(key, JSON.stringify(v)); } catch(e){} }
function favs(){ return load("dc_favs", []); }
function hist(){ return load("dc_hist", []); }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function effSort(){ return (view === "trending" || sort === "trending") ? "trending" : "latest"; }
function filtered(){
  var list = videos.slice();
  if (cat !== "All") list = list.filter(function(v){ return v.category === cat; });
  if (query) { var q = query.toLowerCase(); list = list.filter(function(v){ return (v.title+" "+v.description+" "+v.category).toLowerCase().indexOf(q) >= 0; }); }
  if (view === "favorites") list = list.filter(function(v){ return favs().indexOf(v.id) >= 0; });
  if (view === "history") { var h = hist(); list = list.filter(function(v){ return h.indexOf(v.id) >= 0; }); list.sort(function(a,b){ return h.indexOf(a.id)-h.indexOf(b.id); }); }
  else if (effSort() === "trending") list.sort(function(a,b){ return a.rank-b.rank; });
  else list.sort(function(a,b){ return b.date.localeCompare(a.date); });
  return list;
}
function card(v){
  var f = favs().indexOf(v.id) >= 0 ? "★ Saved" : "☆ Save";
  return '<article class="card" data-id="'+v.id+'"><img loading="lazy" src="'+esc(v.thumb)+'" alt="'+esc(v.title)+'"><b>'+esc(v.title)+'</b><small>'+esc(v.category)+' · '+esc(v.duration)+' · '+esc(v.date)+'</small><div class="row"><span>'+f+'</span><span>Play →</span></div></article>';
}
function updateNav(){
  document.querySelectorAll("[data-view]").forEach(function(x){ x.classList.toggle("active", x.dataset.view === view); });
}
function resetFilters(){
  query = ""; cat = "All"; shown = 12;
  sort = (view === "trending") ? "trending" : "latest";
}
function render(){
  var key = view+"|"+query+"|"+cat+"|"+sort;
  if (key !== lastKey){ shown = 12; lastKey = key; }
  var list = filtered();
  var title = {home:"Latest videos", trending:"Trending videos", favorites:"Your favorites", history:"Watch history"}[view] || "Videos";
  var html = '<h1>'+title+'</h1><p class="sub">Free to watch. No ad is needed to play any video.</p>';
  html += '<div class="controls"><input id="q" type="search" placeholder="Search videos…" value="'+esc(query)+'"><select id="sort"><option value="latest">Latest first</option><option value="trending">Trending</option></select></div>';
  var cats = ["All"].concat(Array.from(new Set(videos.map(function(v){ return v.category; }))));
  html += '<div class="chips">' + cats.map(function(c){ return '<button data-cat="'+c+'" class="'+(cat===c?'active':'')+'">'+c+'</button>'; }).join("") + '</div>';
  var shownCount = Math.min(shown, list.length);
  html += list.length ? '<div class="grid">' + list.slice(0, shown).map(card).join("") + '</div>' : '<p class="empty">No videos found. Try another search.</p>';
  if (list.length > shown) html += '<p class="muted">Showing '+shownCount+' of '+list.length+' videos.</p><p><button class="btn" id="more">Load more</button></p>';
  else if (list.length > 12) html += '<p class="muted">Showing '+shownCount+' of '+list.length+' videos.</p>';
  $("#app").innerHTML = html;
  var q = $("#q"); if (q) q.addEventListener("input", function(){ query = q.value; renderKeepFocus(); });
  var s = $("#sort"); if (s) { s.value = effSort(); s.addEventListener("change", function(){ sort = s.value; if (sort === "trending") view = "trending"; else if (view === "trending") view = "home"; updateNav(); render(); }); }
  document.querySelectorAll("[data-cat]").forEach(function(b){ b.addEventListener("click", function(){ cat = b.dataset.cat; render(); }); });
  document.querySelectorAll(".card").forEach(function(c){ c.addEventListener("click", function(){ openVideo(c.dataset.id); }); });
  var m = $("#more"); if (m) m.addEventListener("click", function(){ shown = Math.min(shown + 12, list.length); lastKey = view+"|"+query+"|"+cat+"|"+sort; render(); });
}
var focusAfter = false;
function renderKeepFocus(){ var pos = $("#q") ? $("#q").selectionStart : 0; render(); var q = $("#q"); if (q){ q.focus(); q.setSelectionRange(pos, pos); } }
function openVideo(id){
  var v = videos.find(function(x){ return x.id === id; }); if (!v) return;
  var h = hist().filter(function(x){ return x !== id; }); h.unshift(id); save("dc_hist", h.slice(0,20));
  var isFav = favs().indexOf(id) >= 0;
  $("#app").innerHTML = '<div class="player"><button class="btn ghost" id="back">← Back</button><h1 style="margin-top:12px">'+esc(v.title)+'</h1><p class="muted">'+esc(v.category)+' · '+esc(v.duration)+' · '+esc(v.date)+'</p><video controls autoplay playsinline preload="metadata" poster="'+esc(v.thumb)+'"><source src="'+esc(v.video)+'" type="video/mp4"></video><p>'+esc(v.description)+'</p><p><button class="btn" id="fav">'+(isFav ? "★ Saved to favorites" : "☆ Save to favorites")+'</button> <button class="btn ghost" id="share">Share</button></p><p class="muted">Free to watch. This video plays without watching any ad.</p></div>';
  if (tg) { try { tg.BackButton.show(); } catch(e){} }
  $("#back").addEventListener("click", closeVideo);
  $("#fav").addEventListener("click", function(){
    var f = favs(); var i = f.indexOf(id);
    if (i >= 0) f.splice(i,1); else f.push(id);
    save("dc_favs", f); openVideo(id);
  });
  $("#share").addEventListener("click", function(){
    var url = "https://t.me/share/url?url=" + encodeURIComponent(location.href) + "&text=" + encodeURIComponent("Watch: " + v.title + " — DailyClip");
    if (tg) { try { tg.openTelegramLink(url); return; } catch(e){} }
    window.open(url, "_blank");
  });
}
function closeVideo(){
  if (tg) { try { tg.BackButton.hide(); } catch(e){} }
  maybeAd();
  render();
}
function maybeAd(){
  if (adShownThisSession || !ADSGRAM_BLOCK_ID) return;
  adShownThisSession = true;
  /* Adsgram interstitial is optional and never blocks content. With no approved block ID set, nothing is shown. */
  if (window.Adsgram) { try { window.Adsgram.init({blockId: ADSGRAM_BLOCK_ID}).show(); } catch(e){} }
}
function showPage(name){
  var pages = {
    about: "<h2>About DailyClip</h2><p>DailyClip is a small, fast video app. You can browse clean, family-friendly videos, search by title, filter by category, save favorites and see your watch history. There is no account, no database and no upload. The app works in your browser and inside Telegram.</p><p>DailyClip opens from the Telegram bot <a href=\"https://t.me/ViralClipsHubsV1_Bot\">@ViralClipsHubsV1_Bot</a>.</p><p>All videos here are free to watch. No ad is needed to play any video.</p>",
    how: "<h2>How it works</h2><p>1. Browse the home page or pick a category.<br>2. Use search to find a video by title.<br>3. Tap a video to play it. It plays at once, with no ad before it.<br>4. Tap Save to keep a video in Favorites. Your favorites and history are stored only on your own device.</p>",
    privacy: "<h2>Privacy Policy</h2><p>DailyClip does not collect your name, phone number, email or location. We do not ask you to sign in. Your favorites and watch history are saved only in your browser on your device, and you can clear them by clearing your browser data. We do not sell any personal information, because we do not collect it.</p>",
    terms: "<h2>Terms of Use</h2><p>Use DailyClip only to watch the videos shown here. Do not copy, re-upload or misuse the videos. The videos are short public demo and open-movie clips shown for viewing only. Ads, if shown, are optional and never block a video. We may change the video list at any time.</p>",
    contact: "<h2>Contact</h2><p>Questions about DailyClip? Message our Telegram bot <a href=\"https://t.me/ViralClipsHubsV1_Bot\">@ViralClipsHubsV1_Bot</a> and send a message there. We read messages and try to answer in a reasonable time.</p>"
  };
  $("#app").innerHTML = '<div class="page">' + (pages[name] || pages.about) + '<p><button class="btn ghost" id="back2">← Back to videos</button></p></div>';
  $("#back2").addEventListener("click", function(){ view = "home"; resetFilters(); updateNav(); render(); });
}
document.addEventListener("DOMContentLoaded", function(){
  if (tg) { try { tg.ready(); tg.expand(); tg.BackButton.onClick(function(){ closeVideo(); }); } catch(e){} }
  document.querySelectorAll("[data-view]").forEach(function(b){ b.addEventListener("click", function(){
    view = b.dataset.view;
    resetFilters();
    updateNav();
    render();
  }); });
  document.querySelectorAll("[data-page]").forEach(function(b){ b.addEventListener("click", function(){ showPage(b.dataset.page); }); });
  fetch("videos.json").then(function(r){ return r.json(); }).then(function(d){ videos = d; render(); }).catch(function(){ $("#app").innerHTML = "<p class=empty>Videos could not be loaded. Please refresh.</p>"; });
});
/* Exported for Node tests */
if (typeof module !== "undefined") { module.exports = { filteredTest: function(vs, q, c){ videos = vs; query = q||""; cat = c||"All"; view="home"; sort="latest"; return filtered(); } }; }
