'use strict';
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const END=new Date('2027-02-01T00:00:00+09:00');
const OFFICIAL='https://www.city.ichikawa.lg.jp/ichico-store/',CAMPAIGN='https://www.city.ichikawa.lg.jp/adv/ba.php?id=92&ef1=1';
const STATIONS=[['市川駅',35.7290,139.9083],['本八幡駅',35.7210,139.9273],['行徳駅',35.6826,139.9141],['南行徳駅',35.6727,139.9023],['妙典駅',35.6909,139.9244],['市川大野駅',35.7556,139.9516]];
const S={all:[],pos:null,gps:false,label:'',q:'',rate:'',cat:'',card:false,cash:false,limit:50,view:'list',hits:[]};
let map,layer,tags,me,lastFix=0,groups=[];
try{S.names=localStorage.getItem('names')!=='0'}catch{S.names=true}
// 検索用: 全角半角・大小・ひらがなカタカナ・空白の違いを無視
const key=s=>s.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).replace(/[\s・･]/g,'');
function dist(a,s){const r=Math.PI/180,x=(s.x-a.x)*r*Math.cos((s.y+a.y)/2*r),y=(s.y-a.y)*r;return Math.hypot(x,y)*6371000}
const fmt=d=>d<1000?Math.max(10,Math.round(d/10)*10)+'m':(d/1000).toFixed(d<10000?1:0)+'km';
function badge(s){const b=el('div','rate'+(s.r===30?' r30':''),s.r);b.append(el('small','','%'));return b}
function where(s){return s.m?'移動販売':s.d==null?'':(s.rough?'約':'')+fmt(s.d)}

function apply(){
  const words=S.q.trim().split(/\s+/).map(key).filter(Boolean);
  S.hits=S.all.filter(s=>(!S.rate||s.r==S.rate)&&(!S.cat||s.c===S.cat)&&(!S.card||s.card)&&(!S.cash||s.cash)&&words.every(w=>s.key.includes(w)));
  for(const s of S.hits)s.d=S.pos&&s.y?dist(S.pos,s):null;
  S.hits.sort((a,b)=>(a.d??1e9)-(b.d??1e9));
  render();
}
function render(){
  $('where').textContent=S.label||'現在地を確認中…';
  const near=S.hits.filter(s=>s.d!=null&&s.d<=500).length;
  $('count').textContent=S.pos?`500m以内に${near}店 / 該当${S.hits.length}店`:`該当${S.hits.length}店`;
  for(const b of $('rate').children)b.setAttribute('aria-pressed',b.dataset.v===S.rate);
  for(const b of $('cats').children)b.setAttribute('aria-pressed',b.dataset.flag?S[b.dataset.flag]:b.dataset.v===S.cat);
  const list=S.view==='list';
  $('tabList').setAttribute('aria-pressed',list);$('tabMap').setAttribute('aria-pressed',!list);
  $('list').hidden=!list;$('mapwrap').hidden=list;$('foot').hidden=!list;
  $('more').hidden=!list||S.hits.length<=S.limit;
  if(list)drawList();else drawMap();
}
function drawList(){
  const f=document.createDocumentFragment();
  for(const s of S.hits.slice(0,S.limit)){
    const li=el('li'),b=el('button','row'),m=el('div');b.type='button';
    m.append(el('div','name',s.n),el('div','meta',s.k+(s.card?'・カード可':'')+(s.cash?'・現金併用可':'')),el('div','meta',s.a));
    b.append(badge(s),m,el('div','dist',where(s)));b.onclick=()=>open([s]);li.append(b);f.append(li);
  }
  if(!S.hits.length)f.append(el('li','empty',S.all.length?'条件に合う店は一覧にありません。絞り込みを外すか、店名を短くして探してください。':'店舗データを読み込み中…'));
  $('list').replaceChildren(f);
}
function open(shops){
  $('sheetBody').replaceChildren(...shops.map(s=>{
    const d=el('section','shop'),u=el('ul');
    d.append(badge(s),el('h2','',s.n),el('p','meta',s.k),el('p','',s.a));
    if(s.m)d.append(el('p','meta','移動販売のため、出店場所は日によって変わります。'));
    else if(s.d!=null)d.append(el('p','meta',`${S.gps?'現在地':S.label}から直線で約${fmt(s.d)}${s.rough?'（店の位置はおおよそ）':''}`));
    u.append(el('li','',(s.card?'○':'×')+' カードタイプのICHICO'+(s.note?`（${s.note}）`:'')),el('li','',(s.cash?'○':'×')+' 現金などとの併用'),el('li','',(s.f?'○':'×')+' ふるさと納税ポイント'));d.append(u);
    if(!s.m){const a=el('a','go','Googleマップで開く');a.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s.n+' 千葉県市川市'+s.a);a.target='_blank';a.rel='noopener';d.append(a)}
    return d}));
  $('sheet').showModal();$('sheet').scrollTop=0;
}
function drawMap(){
  document.documentElement.style.setProperty('--hh',document.querySelector('header').offsetHeight+'px');
  const c=S.pos||{y:35.7210,x:139.9273};
  if(!map){
    map=L.map('map',{preferCanvas:true,zoomControl:false,zoomSnap:.5}).setView([c.y,c.x],16);
    L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{maxZoom:20,maxNativeZoom:18,attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html">地理院タイル</a>'}).addTo(map);
    layer=L.layerGroup().addTo(map);tags=L.layerGroup().addTo(map);map.on('moveend resize',drawTags);
  }
  map.invalidateSize();layer.clearLayers();
  const g=new Map();for(const s of S.hits)if(s.y){const k=s.y+','+s.x;g.has(k)?g.get(k).push(s):g.set(k,[s])}
  groups=[...g.values()];
  // 同じ建物の店は1つの点にまとめ、30%の店があれば30%色で最後に描く
  [...groups].sort((a,b)=>Math.max(...a.map(s=>s.r))-Math.max(...b.map(s=>s.r))).forEach(v=>{
    const hot=v.some(s=>s.r===30);
    L.circleMarker([v[0].y,v[0].x],hot?{radius:v.length>1?12:9,color:'#fff',weight:2,fillColor:'#c8371b',fillOpacity:1}:{radius:v.length>1?10:7,color:'#3c5a78',weight:4,fillColor:'#fff',fillOpacity:1}).on('click',()=>open(v)).addTo(layer);
  });
  if(me)me.remove();me=null;
  if(S.pos){me=L.marker([S.pos.y,S.pos.x],{interactive:false,icon:L.divIcon({className:'',iconSize:[20,20],html:'<div style="width:20px;height:20px;border-radius:50%;background:#1677ff;border:3px solid #fff;box-shadow:0 0 0 2px #1677ff"></div>'})}).addTo(map)}
  drawTags();
}
// 丸の横に店名を出す。近い店から順に置き、ほかの店名や丸に重なるものは省く（拡大すると出てくる）
const pen=document.createElement('canvas').getContext('2d');
function drawTags(){
  $('names').setAttribute('aria-pressed',S.names);tags.clearLayers();
  if(!S.names||S.view!=='map')return;
  pen.font='600 12px -apple-system,"Hiragino Sans",sans-serif';
  const size=map.getSize(),H=18,dots=[],used=[];
  for(const v of groups){
    const p=map.latLngToContainerPoint([v[0].y,v[0].x]);
    if(p.x<-20||p.y<-20||p.x>size.x+20||p.y>size.y+20)continue;
    const r=v.length>1?12:9;dots.push({v,x:p.x,y:p.y,r,l:p.x-r,t:p.y-r,b:p.y+r,e:p.x+r});
  }
  // ボタン・凡例・地図の出典・現在地の印の下には置かない
  const box=$('map').getBoundingClientRect();
  for(const e of [$('names'),document.querySelector('.legend'),document.querySelector('.leaflet-control-attribution')]){const q=e.getBoundingClientRect();used.push({l:q.left-box.left,e:q.right-box.left,t:q.top-box.top,b:q.bottom-box.top})}
  if(S.pos){const p=map.latLngToContainerPoint([S.pos.y,S.pos.x]);used.push({l:p.x-13,e:p.x+13,t:p.y-13,b:p.y+13})}
  const hit=(a,o)=>a.l<o.e&&a.e>o.l&&a.t<o.b&&a.b>o.t;
  const place=(d,max)=>{
    const n=d.v[0].n,text=(n.length>max?n.slice(0,max-1)+'…':n)+(d.v.length>1?` 他${d.v.length-1}店`:''),w=Math.ceil(pen.measureText(text).width)+4;
    for(const [l,t] of [[d.e+2,d.y-H/2],[d.l-2-w,d.y-H/2],[d.x-w/2,d.t-H],[d.x-w/2,d.b]]){
      const a={l,e:l+w,t,b:t+H};
      if(l<0||a.e>size.x||t<0||a.b>size.y||used.some(o=>hit(a,o))||dots.some(o=>o!==d&&hit(a,o)))continue;
      used.push(a);
      L.marker([d.v[0].y,d.v[0].x],{keyboard:false,icon:L.divIcon({className:'tag',iconSize:[w,H],iconAnchor:[d.x-l,d.y-t],html:el('span','',text)})}).on('click',()=>open(d.v)).addTo(tags);
      return true;
    }
  };
  // 長い名前が入らなければ短くして置く
  for(const d of dots)place(d,14)||place(d,7);
}
function setPos(y,x,label,gps){S.pos={y,x};S.label=label;S.gps=gps;S.limit=50;apply();if(map)map.setView([y,x],16)}
function fail(msg){$('places').hidden=false;$('locmsg').textContent=msg+' 駅を選んで探せます。';if(!S.pos){S.label='現在地を使えません';render()}}
function locate(){
  if(!navigator.geolocation||!isSecureContext)return fail('この開き方では位置情報を使えません。');
  $('relocate').disabled=true;$('relocate').textContent='確認中…';
  const done=()=>{$('relocate').disabled=false;$('relocate').textContent='現在地を更新'};
  navigator.geolocation.getCurrentPosition(p=>{done();lastFix=Date.now();const{latitude:y,longitude:x,accuracy:a}=p.coords;
    const c={y:35.72,x:139.925},far=dist(c,{y,x})>9000;
    setPos(y,x,'現在地から近い順',true);$('places').hidden=!(far||a>500);
    if(far)$('locmsg').textContent='市川市から離れているようです。駅を選んで探せます。';else if(a>500)$('locmsg').textContent='現在地の誤差が大きめです。駅も選べます。';
  },e=>{done();fail(e.code===1?'位置情報が許可されていません。設定アプリの「プライバシーとセキュリティ」→「位置情報サービス」で許可できます。':'現在地を取得できませんでした。')},{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
}
for(const[n,y,x]of STATIONS){const b=el('button','',n);b.type='button';b.onclick=()=>setPos(y,x,n+'から近い順',false);$('stations').append(b)}
for(const[t,v,flag]of[['全業種',''],['飲食','飲食'],['物販','物販'],['サービス','サービス'],['観光','観光'],['カード可','','card'],['現金併用可','','cash']]){
  const b=el('button','',t);b.type='button';b.dataset.v=v;if(flag)b.dataset.flag=flag;b.onclick=()=>{if(flag)S[flag]=!S[flag];else S.cat=v;S.limit=50;apply()};$('cats').append(b)}
for(const b of $('rate').children){b.type='button';b.onclick=()=>{S.rate=b.dataset.v;S.limit=50;apply()}}
$('q').oninput=e=>{S.q=e.target.value;S.limit=50;apply()};
$('more').onclick=()=>{S.limit+=50;render()};
$('relocate').onclick=locate;
$('tabList').onclick=()=>{S.view='list';render();scrollTo(0,0)};$('tabMap').onclick=()=>{S.view='map';scrollTo(0,0);render()};
$('names').onclick=()=>{S.names=!S.names;try{localStorage.setItem('names',S.names?'1':'0')}catch{}drawTags()};
$('close').onclick=()=>$('sheet').close();$('sheet').onclick=e=>{if(e.target===$('sheet'))$('sheet').close()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.gps&&Date.now()-lastFix>120000)locate()});
render();
fetch('stores.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{
  S.all=j.stores;for(const s of S.all)s.key=key(s.n+s.k+s.a);
  const f=$('foot'),link=(t,h)=>{const a=el('a','',t);a.href=h;a.target='_blank';a.rel='noopener';return a};
  f.append(el('p','',Date.now()<END?'還元率は冬キャンペーン期間中（2027年1月31日まで）のものです。上限は1人10,000ポイントで、予算に達すると早く終わります。':'冬キャンペーンの期間は終わりました。表示中の還元率は期間中のものです。'),
    el('p','',`店舗情報は市川市の一覧（${j.updated}更新）をもとにした非公式の表示です。店の位置は住所から求めたため、数十mずれることがあります。`));
  const p=el('p');p.append(link('市の店舗検索',OFFICIAL),' / ',link('キャンペーン詳細',CAMPAIGN));f.append(p);apply();
}).catch(()=>{$('list').replaceChildren(el('li','empty','店舗データを読み込めませんでした。通信状況を確認して開き直してください。'))});
locate();
if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js');
