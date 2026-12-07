'use strict';
// ルール部分（画面に依存しない）
const LIMIT=72, GOAL_RP=250, COLS=8, ROWS=4, SLOTS=COLS*ROWS;
const MODS={
 reactor:{n:'反応炉',     cost:700, ore:50, up:20, pw:30, lv:1, c:'#ff8a3d', d:'電力+30'},
 solar:  {n:'発電パネル', cost:300, ore:20, up:5,  pw:10, lv:1, c:'#5aa2ff', d:'電力+10（船外に展開）'},
 quarters:{n:'居住室',    cost:350, ore:30, up:8,  pw:-3, lv:1, c:'#ffd08a', d:'乗員定員+8。外観にリング追加'},
 farm:   {n:'水耕室',     cost:350, ore:20, up:8,  pw:-4, lv:1, c:'#6dff9a', d:'食料+16（氷2を使用）'},
 o2:     {n:'酸素生成室', cost:350, ore:30, up:8,  pw:-4, lv:1, c:'#5fe3ff', d:'酸素+20（氷2を使用）'},
 drill:  {n:'採掘ドック', cost:450, ore:30, up:14, pw:-6, lv:1, c:'#ffb020', d:'停泊中に星の資源を採掘'},
 engine: {n:'機関室',     cost:600, ore:60, up:16, pw:-5, lv:1, c:'#7cc8ff', d:'航行が速く、燃費が良くなる'},
 cargo:  {n:'貨物室',     cost:300, ore:40, up:4,  pw:-1, lv:2, c:'#c7a06a', d:'各資源の積載上限+120'},
 lab:    {n:'研究室',     cost:600, ore:40, up:20, pw:-6, lv:2, c:'#ff7bf2', d:'研究+3・データ売却+25／遺跡探査の成功率UP'},
 workshop:{n:'整備室',    cost:500, ore:50, up:16, pw:-4, lv:2, c:'#ffd23f', d:'耐久+4（鉱石6を使用）'},
 med:    {n:'医療室',     cost:500, ore:30, up:16, pw:-4, lv:3, c:'#ff8f9f', d:'事故や感染の被害を軽減'},
 lounge: {n:'庭園ラウンジ',cost:450,ore:30, up:12, pw:-3, lv:3, c:'#9dffb0', d:'士気+3／月'},
 scanner:{n:'観測ドーム', cost:550, ore:40, up:14, pw:-5, lv:3, c:'#b9a4ff', d:'マップの探知範囲が広がる'},
 shield: {n:'シールド室', cost:900, ore:90, up:24, pw:-10,lv:4, c:'#38bdf8', d:'船体の被害を30%軽減'}
};
const RES={ore:'鉱石',ice:'氷',gas:'燃料',crystal:'結晶'};
const PRICE={ore:10,ice:5,gas:6,crystal:36};
const TYPES={
 port:  {n:'交易ステーション', col:'#cbd5e1', y:{}, d:'売買・補給・修理・乗員募集ができる'},
 rock:  {n:'鉱山惑星',   col:'#c98a5b', y:{ore:30}, d:'鉱石が豊富'},
 ice:   {n:'氷の惑星',   col:'#a5e8ff', y:{ice:22}, d:'氷（水と酸素の原料）が豊富'},
 gas:   {n:'ガス惑星',   col:'#f2c078', y:{gas:32}, d:'燃料を採取できる'},
 jungle:{n:'緑の惑星',   col:'#6fdc7a', y:{ice:8,ore:6}, food:20, d:'食料と少しの氷・鉱石'},
 belt:  {n:'結晶小惑星帯',col:'#d8a0ff', y:{crystal:10,ore:10}, d:'高価な結晶。隕石が多い'},
 lava:  {n:'溶岩惑星',   col:'#ff6a3d', y:{ore:20,crystal:8}, d:'良質だが危険'},
 ruin:  {n:'古代遺跡の星',col:'#e8d27a', y:{ice:5}, d:'星図の欠片が眠る。探査が必要'},
 origin:{n:'起源の星',   col:'#7dffd8', y:{}, d:'人類の新天地'}
};
const MAP=[ // [名前, 種類, x, y]
 ['アルカ港','port',12,70],['ベルム','rock',23,58],['クリオ','ice',22,84],['ドーン','gas',37,73],['エデン','jungle',35,43],['遺跡ノア','ruin',15,30],
 ['フォルジュ港','port',49,55],['ガレ帯','belt',47,86],['ヘリオス','lava',54,31],['イリス','ice',66,70],['遺跡セト','ruin',68,90],['ジュノー','gas',65,47],
 ['カイロス港','port',75,28],['ルクス帯','belt',82,60],['遺跡ウル','ruin',88,82],['ミダス','rock',44,14],['起源の星','origin',92,10]];
function newGame(){
  const g={turn:1,money:2600,ore:80,ice:70,gas:120,crystal:0,food:120,o2:140,crew:12,morale:70,hull:100,rp:0,xp:0,lv:1,
   grid:Array(SLOTS).fill(null),at:0,visited:[0],stock:MAP.map(()=>100),art:[],debt:0,over:null,pending:null,buff:{},paint:0,
   log:['船長、出航準備が整いました。3つの星図の欠片を集め、起源の星を目指しましょう。']};
  [[3,'reactor'],[4,'quarters'],[11,'quarters'],[12,'farm'],[19,'o2'],[20,'drill'],[8,'engine']].forEach(([i,t])=>g.grid[i]=t);
  return g;
}
const count=(g,t)=>g.grid.filter(m=>m===t).length;
const capacity=g=>4+count(g,'quarters')*8;
const holdCap=g=>150+count(g,'cargo')*120;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const planet=g=>TYPES[MAP[g.at][1]];
function addXp(g,v){g.xp+=v;while(g.lv<5&&g.xp>=g.lv*g.lv*60){g.xp-=g.lv*g.lv*60;g.lv++;g.log.unshift('★船長レベル'+g.lv+'に昇格！');}}
function powerInfo(g){
  let make=4,use=0;g.grid.forEach(t=>{if(!t)return;const p=MODS[t].pw;p>0?make+=p:use-=p;});
  if(g.buff.flare>0)make=Math.floor(make*.6);
  const hands=g.grid.filter(Boolean).length;
  return {make,use,eff:(use?Math.min(1,make/use):1)*Math.min(1,.4+.6*g.crew/Math.max(1,hands))};
}
// 停泊して1ヶ月過ごした場合の増減
function forecast(g){
  const e=powerInfo(g).eff,c=t=>count(g,t),p=planet(g),rich=g.stock[g.at]/100;
  const gain={ore:0,ice:0,gas:0,crystal:0};
  for(const k in p.y)gain[k]=Math.floor(p.y[k]*c('drill')*e*(.35+.65*rich));
  const water=(c('farm')+c('o2'))*2, wet=water?Math.min(1,(g.ice+gain.ice)/water):1;
  const food=Math.floor(c('farm')*16*e*(.4+.6*wet)*(g.buff.blight>0?.4:1))+Math.floor((p.food||0)*Math.min(2,c('drill'))*e*rich)-g.crew;
  const o2=Math.floor(c('o2')*20*e*(.4+.6*wet))-g.crew;
  gain.ice-=Math.min(water,g.ice+gain.ice);
  const money=(g.crew&&count(g,'lab')?count(g,'lab')*25:0)-(g.crew*3+Math.ceil(g.grid.reduce((s,t)=>s+(t?MODS[t].up:0),0)*.5));
  return {...gain,food,o2,money,rp:Math.floor(c('lab')*3*e*(MAP[g.at][1]==='ruin'?2:1)),e};
}
function build(g,i,t){
  const m=MODS[t];
  if(g.over||g.pending||g.grid[i]||g.lv<m.lv||g.money<m.cost||g.ore<m.ore)return false;
  g.money-=m.cost;g.ore-=m.ore;g.grid[i]=t;addXp(g,12);g.log.unshift(m.n+'を増設');return true;
}
function scrap(g,i){const t=g.grid[i];if(!t||g.over||g.pending)return false;g.grid[i]=null;g.ore+=Math.floor(MODS[t].ore/3);g.xp=Math.max(0,g.xp-12);g.log.unshift(MODS[t].n+'を撤去');return true;}

/* ---------- 航行 ---------- */
const dist=(a,b)=>Math.hypot(MAP[a][2]-MAP[b][2],MAP[a][3]-MAP[b][3]);
const range=g=>34+count(g,'scanner')*18;
function known(g,i){
  if(MAP[i][1]==='origin')return g.art.length>=3;
  return MAP[i][1]==='port'||g.visited.includes(i)||g.visited.some(v=>dist(v,i)<=range(g));
}
function route(g,i){
  const d=dist(g.at,i),en=count(g,'engine');
  return {fuel:Math.ceil(d*.9/(1+.25*Math.max(0,en-1))*(en?1:2)),months:Math.max(1,Math.ceil(d/(14+8*Math.min(en,3))))};
}
function travel(g,i,rnd=Math.random){
  if(g.over||g.pending||i===g.at||!known(g,i))return false;
  const r=route(g,i);if(g.gas<r.fuel)return false;
  g.gas-=r.fuel;
  for(let m=0;m<r.months&&!g.over;m++)month(g,false);
  if(g.over)return true;
  g.at=i;
  if(!g.visited.includes(i)){g.visited.push(i);g.rp+=12;g.money+=500;addXp(g,30);g.log.unshift(MAP[i][0]+'を初調査（研究+12、調査報酬+500）');}
  else g.log.unshift(MAP[i][0]+'に到着');
  checkOver(g);
  if(!g.over&&rnd()<.65)roll(g,rnd);
  return true;
}
function emergencyFuel(g){if(g.over||g.pending||g.money<0)return false;g.money-=450;g.gas+=40;g.morale-=5;g.log.unshift('救難タンカーから燃料40を購入');checkOver(g);return true;}

/* ---------- 停泊地でできること ---------- */
function trade(g,kind,res){
  if(g.over||g.pending||MAP[g.at][1]!=='port')return false;
  if(kind==='sell'){const n=Math.min(20,g[res]);if(!n)return false;g[res]-=n;g.money+=n*PRICE[res];}
  else if(kind==='buy'){const n=Math.min(20,holdCap(g)-g[res]),cost=Math.ceil(n*PRICE[res]*1.4);if(n<=0||g.money<cost)return false;g[res]+=n;g.money-=cost;}
  else if(kind==='food'){if(g.money<200)return false;g.money-=200;g.food+=40;g.o2+=40;}
  else if(kind==='repair'){if(g.money<300||g.hull>=100)return false;g.money-=300;g.hull=Math.min(100,g.hull+20);}
  else if(kind==='hire'){if(g.money<250||g.crew>=capacity(g))return false;g.money-=250;g.crew++;}
  else return false;
  return true;
}
const exploreChance=g=>Math.min(.95,.5+.18*count(g,'lab'));
function explore(g,rnd=Math.random){
  if(g.over||g.pending||MAP[g.at][1]!=='ruin'||g.art.includes(g.at))return null;
  let msg;
  if(rnd()<exploreChance(g)){g.art.push(g.at);g.rp+=30;addXp(g,60);msg='星図の欠片を発見！（'+g.art.length+'/3）';if(g.art.length>=3)msg+=' 起源の星の座標が判明した。';}
  else{const d=count(g,'med')||rnd()<.6?0:1;g.crew-=d;const h=hurt(g,8);msg='遺跡の罠で調査失敗。耐久-'+h+(d?'、乗員1名を失った':'');}
  g.log.unshift(msg);month(g,false);checkOver(g);return msg;
}

/* ---------- ランダムイベント（海賊・戦闘なし） ---------- */
function hurt(g,v){const d=Math.round(v*Math.pow(.7,count(g,'shield')));g.hull-=d;return d;}
const sick=(g,r)=>{const d=Math.max(0,Math.round(g.crew*r)-count(g,'med')*2);g.crew-=d;return d;};
// o: [ボタン名, [資金,鉱石,燃料], 実行]  at: 起きる場所（無指定はどこでも）
const EVENTS=[
 {id:'meteor',t:'☄️ 隕石群',x:'隕石の群れが本船に迫っています。',w:10,o:[
  ['回避機動（燃料15）',[0,0,15],g=>'回避成功。かすり傷で耐久-'+hurt(g,3)+'。'],
  ['装甲で耐える',[0,0,0],(g,r,k)=>'直撃！耐久-'+hurt(g,22*k)+'。']]},
 {id:'flare',t:'🌞 恒星フレア',x:'強烈な放射線の嵐が来ます。',w:7,o:[
  ['防護板を張る（鉱石30）',[0,30,0],g=>'電装系を守りきった。'],
  ['やり過ごす',[0,0,0],g=>{g.buff.flare=3;return '発電が一時的に低下。船体も焼けて耐久-'+hurt(g,5)+'。';}]]},
 {id:'engine',t:'🔧 機関トラブル',x:'推進系から異音がします。',w:7,o:[
  ['部品交換（資金300）',[300,0,0],g=>'修理完了。'],
  ['応急処置',[0,0,0],(g,r)=>{const f=Math.min(g.gas,25);g.gas-=f;return '燃料が'+f+'漏れた。';}]]},
 {id:'plague',t:'🦠 船内感染症',x:'居住区で熱病が広がっています。',w:6,o:[
  ['薬を調達（資金400）',[400,0,0],g=>'流行は抑えられた。'],
  ['隔離する',[0,0,0],(g,r,k)=>{g.morale-=count(g,'med')?3:10;return '乗員-'+sick(g,.18*k)+'名。';}]]},
 {id:'blight',t:'🥀 水耕室の病害',x:'栽培棚にカビが発生しました。',w:6,o:[
  ['全面消毒（資金250）',[250,0,0],g=>'収穫は守られた。'],
  ['様子を見る',[0,0,0],g=>{g.buff.blight=3;return 'しばらく食料の生産が落ちる。';}]]},
 {id:'distress',t:'🆘 救難信号',x:'漂流する脱出艇に生存者がいます。',w:7,o:[
  ['救助する（燃料10）',[0,0,10],g=>{const n=Math.max(0,Math.min(3,capacity(g)-g.crew));g.crew+=n;g.morale+=6;g.money+=200;addXp(g,30);return (n?n+'名が乗員に加わった':'治療して送り届けた')+'。謝礼+200。';}],
  ['通過する',[0,0,0],g=>{g.morale-=8;return '乗員の間にわだかまりが残った。';}]]},
 {id:'derelict',t:'🛰️ 漂流する遺棄船',x:'古い調査船を発見。船内を調べますか。',w:7,o:[
  ['調査班を送る',[0,0,0],(g,r)=>{if(r()<.65){g.ore+=50;g.crystal+=8;g.rp+=15;addXp(g,25);return '鉱石+50、結晶+8、研究+15。';}return '崩落事故。耐久-'+hurt(g,8)+'、乗員-'+sick(g,.12)+'名。';}],
  ['やめておく',[0,0,0],g=>'何事もなく離れた。']]},
 {id:'whale',t:'🐋 星間クジラ',x:'巨大な宇宙生物の群れが並走しています。',w:4,o:[['見守る',[0,0,0],g=>{g.morale+=10;g.rp+=8;return '乗員が歓声を上げた。士気+10、研究+8。';}]]},
 {id:'strike',t:'✊ 乗員の不満',x:'長い航海に乗員が待遇改善を訴えています。',w:5,o:[
  ['手当を出す（資金350）',[350,0,0],g=>{g.morale+=10;return '士気が回復した。';}],
  ['我慢させる',[0,0,0],g=>{g.morale-=14;return '士気が大きく下がった。';}]]},
 {id:'wormhole',t:'🌀 時空の歪み',x:'不安定なワームホールが開きました。',w:3,o:[
  ['観測する',[0,0,0],(g,r)=>{if(r()<.6){g.rp+=30;return '貴重なデータを得た。研究+30。';}return '引き込まれかけた。耐久-'+hurt(g,15)+'。';}],
  ['離れる',[0,0,0],g=>'安全を優先した。']]},
 {id:'cave',t:'⛏️ 採掘事故',x:'採掘現場で地盤が崩れました。',w:12,at:['rock','lava'],o:[
  ['機材を捨てて退避（資金300）',[300,0,0],g=>'全員無事に帰還した。'],
  ['救出作業',[0,0,0],g=>'耐久-'+hurt(g,6)+'、乗員-'+sick(g,.12)+'名。']]},
 {id:'shards',t:'💎 大結晶の露頭',x:'岩塊の奥に巨大な結晶があります。',w:12,at:['belt','lava'],o:[
  ['掘り出す',[0,0,0],(g,r)=>{if(r()<.6){g.crystal+=18;return '結晶+18！';}return '岩塊が衝突。耐久-'+hurt(g,14)+'。';}],
  ['無理はしない',[0,0,0],g=>'見送った。']]},
 {id:'spores',t:'🍄 未知の胞子',x:'地上班が胞子を持ち帰ったようです。',w:12,at:['jungle'],o:[
  ['船内を除染（資金250）',[250,0,0],g=>'除染完了。'],
  ['培養して研究',[0,0,0],g=>{g.rp+=20;return '研究+20。ただし乗員-'+sick(g,.15)+'名。';}]]},
 {id:'storm',t:'🌨️ 氷嵐',x:'凍てつく嵐が船体を包みます。',w:10,at:['ice','gas'],o:[
  ['上空へ退避（燃料12）',[0,0,12],g=>'嵐を逃れた。'],
  ['耐えて作業継続',[0,0,0],g=>{g.ice+=30;return '氷+30。耐久-'+hurt(g,10)+'。';}]]},
 {id:'merchant',t:'🚚 行商船',x:'行商船が補給物資を売りに来ました。',w:5,o:[
  ['物資を買う（資金250）',[250,0,0],g=>{g.food+=50;g.o2+=40;g.gas+=20;return '食料+50、酸素+40、燃料+20。';}],
  ['結晶を売る',[0,0,0],g=>{const n=g.crystal;g.crystal=0;g.money+=n*40;return n?'結晶'+n+'を'+n*40+'で売却。':'売れる結晶がなかった。';}]]}
];
function roll(g,rnd){
  const here=MAP[g.at][1],list=EVENTS.filter(e=>!e.at||e.at.includes(here));
  const w=e=>e.w*(e.id==='meteor'&&here==='belt'?3:1);
  let r=rnd()*list.reduce((s,e)=>s+w(e),0);
  g.pending=(list.find(e=>(r-=w(e))<0)||list[0]).id;
}
const COSTKEY=['money','ore','gas'];
function canChoose(g,k){return EVENTS.find(e=>e.id===g.pending).o[k][1].every((c,i)=>!c||g[COSTKEY[i]]>=c);}
function choose(g,k,rnd=Math.random){
  const ev=EVENTS.find(e=>e.id===g.pending);if(!ev||!canChoose(g,k))return null;
  const o=ev.o[k];o[1].forEach((c,i)=>g[COSTKEY[i]]-=c);
  const msg=o[2](g,rnd,.8+g.turn/90);g.pending=null;addXp(g,8);
  limit(g);g.log.unshift(ev.t+'：'+msg);checkOver(g);return msg;
}
function limit(g){
  const cap=holdCap(g);for(const k in RES)g[k]=clamp(Math.floor(g[k]),0,cap);
  g.food=clamp(g.food,0,400);g.o2=clamp(g.o2,0,400);g.hull=clamp(Math.round(g.hull),0,100);g.morale=clamp(Math.round(g.morale),0,100);g.crew=Math.max(0,g.crew);
}
// 1ヶ月の経過。docked=停泊（採掘できる）
function month(g,docked){
  const f=forecast(g),notes=[];
  if(docked){for(const k in RES)g[k]+=f[k];g.food+=f.food;if(planet(g).y&&Object.keys(planet(g).y).length&&count(g,'drill'))g.stock[g.at]=Math.max(0,g.stock[g.at]-14);}
  else{const p=planet(g),water=(count(g,'farm')+count(g,'o2'))*2;g.ice-=Math.min(g.ice,water);g.food+=f.food-Math.floor((p.food||0)*Math.min(2,count(g,'drill'))*f.e*g.stock[g.at]/100);}
  g.money+=f.money;g.o2+=f.o2;g.rp+=f.rp;
  if(f.e<.85){g.morale-=3;notes.push('電力か人手が不足');}
  if(g.o2<0){const d=Math.ceil(-g.o2/3);g.crew-=d;g.morale-=12;g.o2=0;notes.push('酸素欠乏で'+d+'名を失った');}
  if(g.food<0){const d=Math.ceil(-g.food/5);g.crew-=d;g.morale-=10;g.food=0;notes.push('食料不足で'+d+'名が離脱');}
  g.hull-=1;
  for(let i=0;i<count(g,'workshop');i++)if(g.ore>=6&&g.hull<100){g.ore-=6;g.hull+=4*f.e;}
  g.morale+=count(g,'lounge')*3+(MAP[g.at][1]==='port'?2:0)-(docked?0:1);
  g.morale+=g.morale>65?-1:0;
  if(g.crew>capacity(g)){g.morale-=6;notes.push('居住室が過密');}
  if(g.money<0){g.debt++;g.morale-=6;notes.push('資金赤字（'+g.debt+'/3）');}else g.debt=0;
  for(const k in g.buff)if(g.buff[k]>0)g.buff[k]--;
  g.stock=g.stock.map((s,i)=>i===g.at?s:Math.min(100,s+3));
  limit(g);addXp(g,8);
  g.log.unshift(g.turn+'ヶ月目：収支'+f.money+(notes.length?' ／ '+notes.join('、'):''));
  g.turn++;g.log.length=Math.min(g.log.length,40);checkOver(g);
}
function wait(g,rnd=Math.random){if(g.over||g.pending)return;month(g,true);if(!g.over&&g.turn>3&&rnd()<.4)roll(g,rnd);}
function checkOver(g){
  const lose=g.crew<=0?'乗員がいなくなった':g.hull<=0?'船が大破した':g.morale<=0?'反乱が起きた':g.debt>=3?'3ヶ月連続の赤字で船を差し押さえられた':null;
  if(lose)g.over={win:false,msg:lose};
  else if(MAP[g.at][1]==='origin'&&g.rp>=GOAL_RP)g.over={win:true,msg:(g.turn-1)+'ヶ月の航海の末、起源の星に到達した！'};
  else if(g.turn>LIMIT)g.over={win:false,msg:'6年の航海期限が切れた'};
  if(g.over)g.pending=null;
}
if(typeof module!=='undefined')module.exports={MODS,MAP,TYPES,RES,EVENTS,LIMIT,GOAL_RP,SLOTS,newGame,build,scrap,wait,travel,trade,explore,emergencyFuel,choose,canChoose,route,known,forecast,count,capacity,dist,powerInfo};
