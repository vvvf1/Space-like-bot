'use strict';
const $=id=>document.getElementById(id), KEY='seiiki-captain-v1';
let g, sel=null, scrapMode=false, tab='act', warp=0, picked=null;
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.grid&&s.grid.length===SLOTS&&s.stock)g=s;}catch(e){}
const first=!g; if(!g)g=newGame();
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(g));}catch(e){}};

/* ---------- 3D表示と操作 ---------- */
const cv=$('cv'), ok=R.init(cv);
let thumbs={}; if(ok){R.size(160,160);thumbs=R.thumbs();}
function resize(){const r=$('view').getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.6);if(ok&&r.width>1&&r.height>1)R.size(Math.round(r.width*d),Math.round(r.height*d));}
function frame(ms){if(ok&&!document.hidden&&$('map').hidden){resize();R.draw(g,ms/1000,scrapMode?'scrap':sel?'build':null,ms<warp);}requestAnimationFrame(frame);}
const pts=new Map();let moved=0,pinch=0;
const clampZ=z=>Math.max(.7,Math.min(2.8,z));
const spread=()=>{const[a,b]=[...pts.values()];return Math.hypot(a[0]-b[0],a[1]-b[1]);};
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);if(!pts.size)moved=0;pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===2){pinch=spread();moved=99;}});
cv.addEventListener('pointermove',e=>{const p=pts.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);pts.set(e.pointerId,[e.clientX,e.clientY]);
 if(pts.size===1&&moved>8){R.cam.yaw-=dx*.006;R.cam.pitch=Math.max(R.mode==='int'?.45:-.7,Math.min(1.35,R.cam.pitch+dy*.005));}
 else if(pts.size===2){const s=spread();if(pinch)R.cam.zoom=clampZ(R.cam.zoom*s/pinch);pinch=s;}});
cv.addEventListener('pointercancel',e=>pts.delete(e.pointerId));
cv.addEventListener('wheel',e=>{e.preventDefault();R.cam.zoom=clampZ(R.cam.zoom*(e.deltaY<0?1.1:.9));},{passive:false});
cv.addEventListener('pointerup',e=>{const one=pts.size===1;pts.delete(e.pointerId);if(!one||moved>8||R.mode!=='int')return;
 const r=cv.getBoundingClientRect();tapSlot(R.slot((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height));});
function tapSlot(i){
 if(i<0)return;const type=g.grid[i];
 if(scrapMode){if(type)ask('撤去しますか？','<p>'+MODS[type].n+'を撤去します（鉱石が少し戻り、経験値が減ります）。</p>',[['撤去する',()=>{scrap(g,i);update();}],['やめる']]);}
 else if(sel&&!type){if(build(g,i,sel))update();}
 else if(type)note(MODS[type].n+'：'+MODS[type].d);
}
let noteTimer;function note(s){$('note').textContent=s;$('note').hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>$('note').hidden=true,2600);}

/* ---------- 全体マップ ---------- */
function drawMap(){
 const sv=[];
 sv.push('<circle cx="'+MAP[g.at][2]+'" cy="'+MAP[g.at][3]+'" r="'+(34+count(g,'scanner')*18)+'" fill="#38bdf80d" stroke="#38bdf844" stroke-width=".3" stroke-dasharray="1 1"/>');
 if(picked!==null)sv.push('<line x1="'+MAP[g.at][2]+'" y1="'+MAP[g.at][3]+'" x2="'+MAP[picked][2]+'" y2="'+MAP[picked][3]+'" stroke="#fbbf24" stroke-width=".6" stroke-dasharray="2 1.2"/>');
 MAP.forEach(([name,type,x,y],i)=>{const k=known(g,i);if(type==='origin'&&!k)return;const T=TYPES[type];
  sv.push('<g data-i="'+i+'"><circle cx="'+x+'" cy="'+y+'" r="5.5" fill="transparent"/>');
  if(type==='port'&&k)sv.push('<rect x="'+(x-2)+'" y="'+(y-2)+'" width="4" height="4" fill="'+T.col+'" transform="rotate(45 '+x+' '+y+')"/>');
  else sv.push('<circle cx="'+x+'" cy="'+y+'" r="2.7" fill="'+(k?'url(#p-'+type+')':'#334155')+'"/>');
  if(g.art.includes(i))sv.push('<text x="'+x+'" y="'+(y+1)+'" font-size="3" text-anchor="middle">★</text>');
  if(i===g.at)sv.push('<circle cx="'+x+'" cy="'+y+'" r="4.4" fill="none" stroke="#fbbf24" stroke-width=".6"/><text x="'+x+'" y="'+(y-5.4)+'" font-size="2.6" fill="#fbbf24" text-anchor="middle">▼本船</text>');
  if(i===picked)sv.push('<circle cx="'+x+'" cy="'+y+'" r="4.4" fill="none" stroke="#fff" stroke-width=".5"/>');
  sv.push('<text x="'+x+'" y="'+(y+6.2)+'" font-size="2.7" fill="'+(k?'#e2e8f0':'#64748b')+'" text-anchor="middle">'+(k?name:'未探知')+'</text></g>');});
 const defs=Object.entries(TYPES).map(([k,t])=>'<radialGradient id="p-'+k+'" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="'+t.col+'"/><stop offset="1" stop-color="#0b1020"/></radialGradient>').join('');
 $('chart').innerHTML='<defs>'+defs+'</defs>'+sv.join('');
 const info=$('info');
 if(picked===null){info.innerHTML='<p>行き先の星をタップしてください。★は欠片を入手済み。</p>';return;}
 const[name,type]=MAP[picked],k=known(g,picked),r=route(g,picked),T=TYPES[type];
 if(!k){info.innerHTML='<b>未探知の星</b><p>近くの星を訪れるか、観測ドームを増設すると判明します。</p>';return;}
 info.innerHTML='<b>'+name+'</b>（'+T.n+'）<p>'+T.d+(Object.keys(T.y).length&&type!=='ruin'?'　資源残量'+g.stock[picked]+'%':'')+'</p>';
 if(picked===g.at){info.innerHTML+='<p>現在ここに停泊中です。</p>';return;}
 info.innerHTML+='<p>航行 <b>'+r.months+'ヶ月</b>／燃料 <b>'+r.fuel+'</b>（所持'+g.gas+'）</p>';
 const b=document.createElement('button');b.textContent='🚀 発進する';b.disabled=g.gas<r.fuel;b.onclick=()=>depart(picked);info.appendChild(b);
 if(g.gas<r.fuel){const e=document.createElement('button');e.textContent='⛽ 救難タンカー（450で燃料40）';e.disabled=g.money<0;e.onclick=()=>{emergencyFuel(g);update();showState();};info.appendChild(e);}
}
$('chart').addEventListener('click',e=>{const n=e.target.closest('[data-i]');if(n){picked=+n.dataset.i;drawMap();}});
function depart(i){
 if(!travel(g,i))return;picked=null;sel=null;scrapMode=false;show('ext');warp=performance.now()+2200;update();
 setTimeout(showState,2300);$('next').disabled=true;setTimeout(()=>$('next').disabled=false,2300);
}
function show(view){
 $('map').hidden=view!=='map';
 if(view!=='map'&&R.mode!==view)R.setMode(view);
 for(const v of['ext','int','map'])$('v-'+v).classList.toggle('on',v===view);
 $('paint').hidden=view!=='ext';$('rot').hidden=view==='map';
 if(view==='int')tab='build';else if(view==='ext')tab='act';
 if(view!=='int'){sel=null;scrapMode=false;}
 if(view==='map'){picked=null;drawMap();}
 update();
}

/* ---------- パネル ---------- */
function ask(title,html,btns){
 $('box').innerHTML='<h2>'+title+'</h2>'+html;
 btns.forEach(([label,fn,off])=>{const b=document.createElement('button');b.textContent=label;b.disabled=!!off;b.onclick=()=>{$('modal').style.display='none';fn&&fn();};$('box').appendChild(b);});
 $('modal').style.display='flex';
}
function showState(){
 if(g.over)return ask(g.over.win?'🎉 航海成功':'💀 航海失敗','<p>'+g.over.msg+'</p><p>船長レベル'+g.lv+'／研究'+g.rp+'</p>',[['新しい航海を始める',restart],['船を眺める']]);
 if(g.pending){const e=EVENTS.find(e=>e.id===g.pending);
  ask(e.t,'<p>'+e.x+'</p>',e.o.map((o,k)=>[o[0],()=>{const m=choose(g,k);update();ask(e.t,'<p>'+m+'</p>',[['OK',()=>{if(g.over)showState();}]]);},!canChoose(g,k)]));}
}
function restart(){g=newGame();sel=null;scrapMode=false;picked=null;show('ext');}
function help(){ask('星域開拓　船長の航海録',
 '<p><b>目標：</b>6年（72ヶ月）以内に、3つの遺跡で<b>星図の欠片</b>を集め、<b>研究'+GOAL_RP+'</b>以上で<b>起源の星</b>へ。</p><ul><li><b>外観／内部／全体マップ</b>は上のボタンで切替</li><li>内部：施設を選んで空き区画をタップして増設。外観も変化します</li><li>マップ：行き先を選んで発進。燃料と月数がかかります</li><li>停泊して「1ヶ月滞在」で採掘。星の資源は減っていきます</li><li>交易ステーションで売買・補給・修理・募集</li><li>敗北：乗員0／耐久0／士気0／3ヶ月連続の赤字</li><li>ドラッグで視点回転、2本指で拡大縮小</li></ul>',
 [['閉じる',()=>{if(g.pending||g.over)showState();}],['最初からやり直す',()=>ask('本当にやり直しますか？','<p>今の記録は消えます。</p>',[['やり直す',restart],['やめる',showState]])]]);}
function btn(parent,label,fn,off,cls=''){const b=document.createElement('button');b.className=cls;b.innerHTML=label;b.disabled=!!off;b.onclick=fn;parent.appendChild(b);return b;}
const act=fn=>()=>{if(g.over||g.pending)return showState();fn();update();showState();};
function panel(){
 const L=$('list');L.innerHTML='';
 for(const[k,n]of[['act','停泊地'],['build','船の設計'],['log','航海日誌']])$('t-'+k).classList.toggle('on',tab===k);
 if(tab==='log'){L.innerHTML='<div id="log">'+g.log.map(l=>'<p>'+l+'</p>').join('')+'</div>';return;}
 if(tab==='build'){
  if(R.mode!=='int'||!$('map').hidden)btn(L,'▶ 内部に入って増設する',()=>show('int'),false,'wide');
  Object.entries(MODS).forEach(([k,m])=>{const lock=g.lv<m.lv;
   btn(L,'<img alt="" src="'+(thumbs[k]||'')+'" style="border-color:'+m.c+'"><span>'+m.n+' ×'+count(g,k)+(lock?' 🔒Lv'+m.lv:'')+'<small>💰'+m.cost+' ⛏'+m.ore+(m.pw<0?' ⚡'+-m.pw:'')+'<br>'+m.d+'</small></span>',
    ()=>{sel=sel===k?null:k;scrapMode=false;if(R.mode!=='int'||!$('map').hidden){const s=sel;show('int');sel=s;}update();if(sel)note('青い区画をタップして'+MODS[sel].n+'を増設');},lock||g.money<m.cost||g.ore<m.ore,'m'+(sel===k?' on':''));});
  btn(L,'🔧 撤去モード',()=>{scrapMode=!scrapMode;sel=null;if(R.mode!=='int'){const s=scrapMode;show('int');scrapMode=s;}update();},false,'wide'+(scrapMode?' on':''));
  return;
 }
 const[name,type]=MAP[g.at],T=TYPES[type],f=forecast(g);
 const gains=Object.entries(RES).filter(([k])=>f[k]>0).map(([k,n])=>n+'+'+f[k]).join('　');
 L.insertAdjacentHTML('beforeend','<div class="card" style="border-color:'+T.col+'"><b>'+name+'</b><small>'+T.n+'</small><p>'+T.d+'</p>'+(Object.keys(T.y).length?'<p>資源残量 '+g.stock[g.at]+'%<br>今月の採掘：'+(gains||'なし')+'</p>':'')+'</div>');
 if(type==='ruin')btn(L,g.art.includes(g.at)?'★ 欠片は回収済み':'🏺 遺跡を探査する（1ヶ月・成功率'+Math.round(exploreChance(g)*100)+'%）',act(()=>{const m=explore(g);if(m&&!g.over)note(m);}),g.art.includes(g.at),'wide');
 if(type==='port'){
  const grid=document.createElement('div');grid.className='shop';L.appendChild(grid);
  for(const[k,n]of Object.entries(RES)){btn(grid,'売る '+n+'20<small>+'+PRICE[k]*20+'</small>',act(()=>trade(g,'sell',k)),!g[k]);btn(grid,'買う '+n+'20<small>-'+Math.ceil(PRICE[k]*28)+'</small>',act(()=>trade(g,'buy',k)),g.money<PRICE[k]*28||g[k]>=holdCap(g));}
  btn(grid,'食料・酸素<small>各+40／200</small>',act(()=>trade(g,'food')),g.money<200);btn(grid,'修理<small>耐久+20／300</small>',act(()=>trade(g,'repair')),g.money<300||g.hull>=100);
  btn(grid,'乗員募集<small>+1名／250</small>',act(()=>trade(g,'hire')),g.money<250||g.crew>=capacity(g));
 }
 btn(L,'🗺 全体マップで行き先を選ぶ',()=>show('map'),false,'wide');
}
function update(){
 const f=forecast(g),p=powerInfo(g),d=v=>'<i class="'+(v<0?'neg':'')+'">'+(v>=0?'+':'')+v+'</i>';
 const s=(n,v,x='',w)=>'<div class="s'+(w?' warn':'')+'"><small>'+n+'</small><b>'+v+'</b>'+x+'</div>';
 $('hud').innerHTML=s('航海',(Math.floor((g.turn-1)/12)+1)+'年'+((g.turn-1)%12+1)+'月')
  +s('💰資金',g.money,d(f.money),g.money<0)+s('⛽燃料',g.gas,'',g.gas<30)+s('⛏鉱石',g.ore,d(f.ore))+s('🧊氷',g.ice,d(f.ice),g.ice<10)+s('💎結晶',g.crystal)
  +s('⚡使用/発電',p.use+'/'+p.make,'',p.use>p.make)+s('🌿食料',g.food,d(f.food),g.food+f.food<0)+s('🫧酸素',g.o2,d(f.o2),g.o2+f.o2<0)
  +s('👥乗員',g.crew+'/'+capacity(g),'',g.crew>capacity(g))+s('😊士気',g.morale,'',g.morale<30)+s('🛡耐久',g.hull,'',g.hull<30)
  +s('🔬研究',g.rp+'/'+GOAL_RP,d(f.rp))+s('⭐Lv'+g.lv,g.lv<5?g.xp+'/'+g.lv*g.lv*60:'MAX');
 $('where').textContent=MAP[g.at][0]+'　｜　欠片 '+g.art.length+'/3　｜　残り'+Math.max(0,LIMIT+1-g.turn)+'ヶ月';
 panel(); if(!$('map').hidden)drawMap(); save();
}
$('next').onclick=act(()=>wait(g));
$('help').onclick=help;
for(const v of['ext','int','map'])$('v-'+v).onclick=()=>show(v);
for(const k of['act','build','log'])$('t-'+k).onclick=()=>{tab=k;sel=null;scrapMode=false;update();};
$('rot').onclick=()=>R.setMode(R.mode);
$('paint').onclick=()=>{g.paint=((g.paint||0)+1)%R.PAINT.length;save();};
show('ext'); requestAnimationFrame(frame);
if(!ok)$('view').insertAdjacentHTML('beforeend','<p style="position:absolute;top:40%;width:100%;text-align:center">3D表示にはWebGL2対応のSafari（iPadOS 15以降）が必要です</p>');
if(first)help();else showState();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('service-worker.js');
