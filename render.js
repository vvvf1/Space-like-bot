'use strict';
/* 自作の軽量3Dエンジン（WebGL2）：影・金属反射・発光ブルーム・惑星背景 */
const R=(()=>{
const V={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
 dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm:a=>{const l=Math.hypot(...a)||1;return[a[0]/l,a[1]/l,a[2]/l];}};
const mm=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;};
const look=(e,t)=>{const f=V.norm(V.sub(t,e)),s=V.norm(V.cross(f,[0,1,0])),u=V.cross(s,f);return new Float32Array([s[0],u[0],-f[0],0,s[1],u[1],-f[1],0,s[2],u[2],-f[2],0,-V.dot(s,e),-V.dot(u,e),V.dot(f,e),1]);};
const persp=(fy,a,n,f)=>{const t=1/Math.tan(fy/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);};
const ortho=(s,n,f)=>new Float32Array([1/s,0,0,0,0,1/s,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]);

/* ---- 形状 ---- 頂点: 位置3 法線3 色3 材質(発光,金属,パネル)3 */
const rgb=h=>{const n=parseInt(h.slice(1),16);return[(n>>16)/255,(n>>8&255)/255,(n&255)/255];};
class Mesh{
 constructor(){this.a=[];}
 tri(p,n,c,m){for(let i=0;i<3;i++)this.a.push(...p[i],...n[i],...c,...m);}
 quad(a,b,c,d,col,m){const n=V.norm(V.cross(V.sub(b,a),V.sub(d,a)));this.tri([a,b,c],[n,n,n],col,m);this.tri([a,c,d],[n,n,n],col,m);}
 // 面取りした箱
 box(x,y,z,w,h,d,hex,o={}){const c=rgb(hex),m=[o.e||0,o.m??.4,o.p??1],b=Math.min(o.b??.025,w/3,h/3,d/3),X=w/2,Z=d/2,Y=y+h;
  const ring=(yy,i)=>[[-X+b+i,-Z+i],[-X+i,-Z+b+i],[-X+i,Z-b-i],[-X+b+i,Z-i],[X-b-i,Z-i],[X-i,Z-b-i],[X-i,-Z+b+i],[X-b-i,-Z+i]].map(q=>[x+q[0],yy,z+q[1]]);
  const L=[ring(y,0),ring(Y-b,0),ring(Y,b)];
  for(let k=0;k<2;k++)for(let i=0;i<8;i++){const j=(i+1)%8;this.quad(L[k][i],L[k][j],L[k+1][j],L[k+1][i],c,m);}
  for(let i=1;i<7;i++)this.tri([L[2][0],L[2][i],L[2][i+1]],[[0,1,0],[0,1,0],[0,1,0]],c,m);}
 // 回転体（prof=[[半径,高さ],...]）
 lathe(x,z,prof,n,hex,o={}){const c=rgb(hex),m=[o.e||0,o.m??.5,o.p??1],smooth=n>=12;
  const P=(r,y,a)=>[x+Math.cos(a)*r,y,z-Math.sin(a)*r];
  for(let k=0;k<prof.length-1;k++){const[r0,y0]=prof[k],[r1,y1]=prof[k+1];const dr=r1-r0,dy=y1-y0,l=Math.hypot(dr,dy)||1;
   for(let i=0;i<n;i++){const a=i/n*6.28318+(o.rot||0),b=(i+1)/n*6.28318+(o.rot||0);
    const N=t=>V.norm([Math.cos(t)*dy/l,-dr/l,-Math.sin(t)*dy/l]);
    const na=smooth?N(a):N((a+b)/2),nb=smooth?N(b):na;
    const p=[P(r0,y0,a),P(r0,y0,b),P(r1,y1,b),P(r1,y1,a)];
    this.tri([p[0],p[1],p[2]],[na,nb,nb],c,m);this.tri([p[0],p[2],p[3]],[na,nb,na],c,m);}}}
 cyl(x,y,z,r,h,hex,o={},n=20){const b=Math.min(.02,r/3,h/3);this.lathe(x,z,[[0,y],[r,y],[r,y+h-b],[r-b,y+h],[0,y+h]],n,hex,o);}
 dome(x,y,z,r,hex,o={}){const p=[];for(let i=0;i<=7;i++){const a=i/7*1.5708;p.push([Math.cos(a)*r,y+Math.sin(a)*r*(o.s||1)]);}this.lathe(x,z,p,24,hex,{p:0,m:.9,...o});}
 beam(a,b,r,hex,o={}){const c=rgb(hex),m=[o.e||0,o.m??.6,0],f=V.norm(V.sub(b,a)),s=V.mul(V.norm(V.cross(f,Math.abs(f[1])>.9?[1,0,0]:[0,1,0])),r),u=V.mul(V.norm(V.cross(s,f)),r);
  const q=p=>[V.add(p,s),V.add(p,u),V.sub(p,s),V.sub(p,u)],A=q(a),B=q(b);for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(A[i],A[j],B[j],B[i],c,m);}
  this.quad(B[0],B[1],B[2],B[3],c,m);}
 lamp(x,y,z,s,hex,e=1.6){this.box(x,y,z,s,s,s,hex,{e,p:0,b:0});}
}

/* ---- 部屋（内部） ---- */
const HULL='#8d99a8',DARK='#2e3541',WHITE='#d5dbe3',WARM='#ffc872',CYAN='#5fe3ff',ORANGE='#e0872b';
const SX=i=>(i%COLS-3.5)*1.04, SZ=i=>[-2.12,-1.08,1.08,2.12][i/COLS|0];
function base(M,x,z,col,floor='#59616d'){M.box(x,0,z,.98,.05,.98,floor,{b:.01,p:2,m:.5});
 for(const s of[-1,1]){M.box(x+s*.485,.05,z,.04,.2,.98,HULL,{b:.01});M.box(x+s*.485,.25,z,.045,.012,.9,col,{e:.8,p:0,b:0});}
 M.box(x,.05,z-.485,.98,.2,.04,HULL,{b:.01});
 for(const s of[-1,1])M.box(x+s*.31,.05,z+.485,.36,.2,.04,HULL,{b:.01});}
const ROOM={
 reactor(M,x,z){M.cyl(x,.05,z,.3,.1,DARK,{},8);M.cyl(x,.15,z,.15,.34,'#ff7a1f',{e:1.5,p:0});for(const y of[.2,.32,.44])M.cyl(x,y,z,.2,.03,HULL);M.cyl(x,.49,z,.18,.06,DARK);
  for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]]){M.cyl(x+a*.34,.05,z+b*.32,.07,.24,HULL);M.beam([x+a*.34,.27,z+b*.32],[x+a*.12,.4,z+b*.1],.022,ORANGE);}},
 solar(M,x,z){for(const o of[-.27,0,.27]){M.box(x+o,.05,z-.08,.19,.3,.56,DARK);for(let k=0;k<4;k++)M.box(x+o,.1+k*.06,z+.205,.13,.025,.012,'#4fa8ff',{e:1.2,p:0,b:0});M.box(x+o,.35,z-.08,.1,.015,.4,'#4fa8ff',{e:.6,p:0,b:0});}},
 quarters(M,x,z){for(const o of[-.27,.08]){for(const y of[.08,.24]){M.box(x+o,y,z-.2,.25,.04,.46,HULL);M.box(x+o,y+.04,z-.18,.21,.035,.4,'#3d6ea8',{m:.1,p:0});M.box(x+o,y+.07,z-.35,.15,.03,.09,WHITE,{m:.1,p:0});}}
  M.box(x+.35,.05,z-.28,.14,.34,.3,WHITE);M.box(x+.28,.05,z+.2,.2,.1,.16,ORANGE);M.lamp(x+.35,.39,z-.28,.04,WARM);},
 farm(M,x,z){for(const o of[-.27,0,.27]){M.box(x+o,.05,z-.03,.2,.09,.74,WHITE);M.box(x+o,.14,z-.03,.16,.01,.7,'#143018',{p:0});for(let k=0;k<9;k++)M.dome(x+o+(k%2?.03:-.03),.14,z-.35+k*.08,.045,k%3?'#46c455':'#8ad84e',{m:.05});
   M.beam([x+o,.33,z-.38],[x+o,.33,z+.32],.012,'#d79cff',{e:1.3});for(const e of[-.38,.32])M.beam([x+o,.14,z+e],[x+o,.33,z+e],.008,HULL);}},
 o2(M,x,z){for(const o of[-.25,.05,.32]){const r=o>.2?.08:.12;M.cyl(x+o,.05,z-.18,r,.07,DARK);M.cyl(x+o,.12,z-.18,r*.85,.3,'#bfeeff',{m:.9,e:.12,p:0});M.cyl(x+o,.42,z-.18,r,.06,WHITE);M.cyl(x+o,.25,z-.18,r*.9,.03,CYAN,{e:1.2,p:0});}
  M.beam([x-.25,.5,z-.18],[x+.32,.5,z-.18],.025,HULL);M.box(x,.05,z+.22,.5,.1,.16,HULL);M.box(x,.15,z+.22,.3,.012,.08,CYAN,{e:1,p:0});},
 drill(M,x,z){M.box(x,.05,z,.8,.015,.8,'#33373d');for(let k=-3;k<=3;k+=2)M.box(x+k*.11,.066,z+.34,.1,.006,.07,'#f2c230',{e:.35,p:0});
  M.box(x-.1,.07,z-.05,.34,.13,.46,ORANGE);M.box(x-.1,.2,z-.15,.24,.1,.2,DARK);M.box(x-.1,.23,z-.045,.18,.05,.012,CYAN,{e:1,p:0,b:0});for(const a of[-.31,.11])M.box(x+a,.07,z-.05,.08,.09,.52,DARK);
  M.beam([x-.1,.2,z+.12],[x+.25,.36,z+.2],.03,'#f2a52e');M.beam([x+.25,.36,z+.2],[x+.3,.14,z+.25],.025,'#f2a52e');M.lathe(x+.3,z+.25,[[0,.06],[.07,.15],[0,.16]],8,HULL);},
 engine(M,x,z){for(const o of[-.22,.22]){M.beam([x-.34,.24,z+o],[x+.22,.24,z+o],.13,HULL);for(const a of[-.24,-.04,.16])M.beam([x+a,.24,z+o],[x+a+.05,.24,z+o],.145,DARK);M.beam([x+.22,.24,z+o],[x+.34,.24,z+o],.09,'#6fd0ff',{e:1.4});M.box(x-.08,.05,z+o,.4,.08,.14,DARK);}
  M.beam([x-.1,.38,z-.22],[x-.1,.38,z+.22],.025,ORANGE);},
 cargo(M,x,z){[['#a6452f',-.27,-.27,.05],['#c78a22',0,-.27,.05],['#2f6f8f',.27,-.27,.05],['#8b939e',-.27,.04,.05],['#4d7a4a',.27,.08,.05],['#c78a22',-.27,-.2,.23],['#a6452f',.15,-.27,.23]].forEach(([c,a,b,y])=>{M.box(x+a,y,z+b,.23,.17,.26,c,{m:.5});M.box(x+a,y+.06,z+b+.133,.18,.02,.01,WHITE,{p:0,b:0});});},
 lab(M,x,z){M.cyl(x,.05,z,.24,.13,WHITE,{},8);M.cyl(x,.18,z,.17,.015,'#ff7bf2',{e:1,p:0});M.dome(x,.19,z,.12,'#a24fd0',{e:.8});
  for(const s of[-1,1]){M.box(x+s*.35,.05,z-.1,.15,.14,.5,HULL);for(const k of[-.25,-.05,.14]){M.box(x+s*.31,.22,z+k,.012,.1,.14,'#6fe8ff',{e:1,p:0,b:0});}}M.box(x,.05,z-.37,.3,.3,.1,DARK);M.box(x,.2,z-.315,.24,.1,.012,'#ff9cf5',{e:1,p:0,b:0});},
 workshop(M,x,z){M.box(x,.05,z-.32,.72,.16,.18,'#77706a');M.box(x,.21,z-.4,.7,.2,.02,DARK);for(let k=-3;k<=3;k++)M.box(x+k*.09,.27,z-.388,.03,.1,.012,k%2?ORANGE:HULL,{p:0,b:0});
  M.cyl(x-.12,.05,z+.1,.13,.1,'#e0b52e');M.beam([x-.12,.15,z+.1],[x-.02,.38,z+.02],.035,'#e0b52e');M.beam([x-.02,.38,z+.02],[x+.22,.25,z+.14],.028,'#e0b52e');M.lamp(x+.22,.2,z+.14,.05,'#9fdcff',2.2);M.box(x+.24,.05,z+.14,.22,.09,.22,HULL);},
 med(M,x,z){for(const a of[-.26,.1]){M.box(x+a,.05,z-.14,.24,.1,.5,WHITE);M.dome(x+a,.15,z-.2,.1,'#9fe8ff',{e:.35,s:.7});M.box(x+a,.15,z,.18,.03,.18,'#e8ecf2',{p:0});}
  M.box(x+.36,.05,z-.3,.12,.34,.24,WHITE);M.box(x,.056,z+.28,.2,.008,.06,'#ff3547',{e:1,p:0,b:0});M.box(x,.056,z+.28,.06,.009,.2,'#ff3547',{e:1,p:0,b:0});},
 lounge(M,x,z){M.box(x,.05,z,.82,.012,.82,'#2c5a30',{p:0,m:.05});M.cyl(x+.1,.062,z+.12,.16,.012,'#2aa7c9',{p:0,m:1,e:.3});M.beam([x-.18,.06,z-.15],[x-.18,.34,z-.15],.025,'#6b4423',{m:.05});
  for(const[a,y,b,r]of[[0,.3,0,.15],[.09,.37,.03,.1],[-.06,.42,-.03,.09]])M.dome(x-.18+a,y,z-.15+b,r,'#3c9a46',{m:.05});for(const a of[.2,.32])M.dome(x+a,.06,z-.28,.07,'#58b04e',{m:.05});M.box(x-.22,.06,z+.28,.3,.07,.1,'#8a5a32',{m:.1});},
 scanner(M,x,z){M.cyl(x,.05,z,.32,.07,HULL,{},12);M.cyl(x,.12,z,.08,.18,DARK);M.beam([x,.28,z],[x+.14,.46,z+.1],.06,WHITE);M.beam([x+.14,.46,z+.1],[x+.2,.54,z+.14],.04,'#8f7bff',{e:1.4});
  for(let k=0;k<6;k++){const a=k*1.047;M.lamp(x+Math.cos(a)*.38,.06,z+Math.sin(a)*.38,.04,'#b9a4ff');}},
 shield(M,x,z){M.cyl(x,.05,z,.34,.09,DARK,{},6);M.lathe(x,z,[[.14,.14],[.07,.34],[.11,.38]],6,HULL);M.dome(x,.4,z,.09,CYAN,{e:1.8});for(let k=0;k<3;k++){const a=k*2.09;M.beam([x+Math.cos(a)*.34,.09,z+Math.sin(a)*.34],[x+Math.cos(a)*.24,.4,z+Math.sin(a)*.24],.025,CYAN,{e:.8});}}
};
function person(M,x,z,c){M.cyl(x,.05,z,.028,.09,c,{p:0},8);M.dome(x,.15,z,.028,'#e8c4a0',{m:.1,s:1.2});}
// 内部甲板
function deck(M,g){
 const L=8.4,Z=2.66;
 M.box(0,-.22,0,L+.1,.2,Z*2+.1,'#39414e',{b:.08});M.box(0,-.5,0,L-.8,.28,Z*2-1,'#222934',{b:.1});
 // 中央通路
 M.box(0,-.02,0,L,.04,1.1,'#6b7380',{p:2,m:.6,b:.01});for(const s of[-.5,.5])M.box(0,.021,s,L,.006,.035,'#3fbfff',{e:1.1,p:0,b:0});
 for(let k=-8;k<=8;k++)M.box(k*.5,.021,0,.18,.005,.04,'#f2c230',{e:.45,p:0,b:0});
 for(let i=0;i<SLOTS;i++){const x=SX(i),z=SZ(i),t=g.grid[i];if(t){base(M,x,z,MODS[t].c);ROOM[t](M,x,z);}
  else{M.box(x,-.02,z,.96,.03,.96,'#333a46',{p:2,b:.01});for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]]){M.box(x+a*.42,.01,z+b*.42,.08,.05,.08,'#687282');}}}
 // 外壁（肋骨と窓灯り）
 for(const s of[-1,1]){M.box(0,-.02,s*Z,L,.3,.1,'#555f6e');for(let k=-8;k<=8;k++){M.box(k*.52,-.02,s*(Z+.07),.09,.42,.12,'#7b8797');if(k<8)M.box(k*.52+.26,-.14,s*(Z+.055),.22,.05,.02,WARM,{e:1.1,p:0,b:0});}
  M.beam([-L/2,.34,s*(Z+.18)],[L/2,.34,s*(Z+.18)],.025,HULL);}
 // 艦首＝ブリッジ（固定）
 M.box(4.75,-.22,0,1.1,.22,3.4,'#4b5463',{b:.15});M.box(5.5,-.22,0,.5,.18,1.9,'#4b5463',{b:.1});
 M.box(4.75,0,0,1,.02,3.1,'#2b3340',{p:2});for(const z of[-.9,-.3,.3,.9]){M.box(5.02,.02,z,.18,.1,.4,HULL);M.box(4.99,.13,z,.03,.13,.34,'#46d6ff',{e:1,p:0,b:0});person(M,4.78,z,'#3566c9');}
 M.cyl(4.5,.02,0,.2,.06,DARK,{},8);M.box(4.45,.08,0,.14,.14,.18,ORANGE);person(M,4.5,0,'#c93b3b');
 M.beam([5.28,.04,-1.55],[5.28,.04,1.55],.05,'#9aa6b5');M.beam([5.75,.02,-.9],[5.75,.02,.9],.035,CYAN,{e:1});
 // 艦尾＝主推進機
 M.box(-4.55,-.3,0,.6,.5,4.2,'#454e5c',{b:.12});for(const z of[-1.5,-.5,.5,1.5]){M.beam([-4.8,-.06,z],[-5.45,-.06,z],.3,'#6c7786');M.beam([-5.45,-.06,z],[-5.55,-.06,z],.22,'#67d4ff',{e:2});}
}
/* ---- 外観：長い竜骨と回転リング ---- */
const PAINT=[['#c9d1dc','#6fe3ff'],['#3d4654','#ff9a3d'],['#a8473c','#ffe08a'],['#35688f','#9dffb0']];
// 作った部品をX軸まわりに回して配置
function place(M,part,x,roll){const c=Math.cos(roll),s=Math.sin(roll),a=part.a;for(let i=0;i<a.length;i+=12){const v=a.slice(i,i+12);
  M.a.push(v[1]+x, v[0]*c-v[2]*s, v[0]*s+v[2]*c, v[4],v[3]*c-v[5]*s,v[3]*s+v[5]*c, ...v.slice(6));}}
// ring: 軸がX方向の輪（partではY軸が竜骨方向）
function ringPart(r,thick,col,glow){const P=new Mesh();
 P.lathe(0,0,[[r-thick,-thick],[r+thick*.5,-thick],[r+thick,-thick*.4],[r+thick,thick*.4],[r+thick*.5,thick],[r-thick,thick],[r-thick*1.3,0],[r-thick,-thick]],64,col,{m:.8});
 P.lathe(0,0,[[r+thick+.005,-.03],[r+thick+.006,.03]],64,glow,{e:1.3,p:0});
 for(let i=0;i<48;i++){const a=i/48*6.28318;P.lamp(Math.cos(a)*(r+thick*.75),thick*.85,Math.sin(a)*(r+thick*.75),.045,i%6?WARM:glow,i%5?1.2:.2);}
 for(let i=0;i<16;i++){const a=i/16*6.28318;P.box(Math.cos(a)*r,-thick*1.35,Math.sin(a)*r,thick*1.2,thick*2.7,thick*1.2,HULL);}
 for(let i=0;i<4;i++){const a=i*1.5708;P.beam([0,0,0],[Math.cos(a)*(r-thick),0,Math.sin(a)*(r-thick)],.07,'#8d99a8');P.beam([0,.5,0],[Math.cos(a)*(r-thick),0,Math.sin(a)*(r-thick)],.018,'#aab3bf');}
 return P;}
const ringsOf=g=>{const n=Math.max(1,Math.min(4,count(g,'quarters')));return Array.from({length:n},(_,i)=>({x:1.9-i*1.15,r:2.35-i*.28}));};
function exterior(M,g){
 const[col,glow]=PAINT[g.paint||0],P=new Mesh();
 // 竜骨（Y軸で作ってX軸へ寝かせる）
 P.lathe(0,0,[[0,-5],[.34,-4.9],[.3,4.2],[.2,4.9],[0,5]],16,'#8d99a8');
 for(let y=-4.4;y<4.2;y+=.42){P.cyl(0,y,0,.44,.09,col,{},12);}
 for(let i=0;i<4;i++){const a=i*1.5708+.78,c=Math.cos(a)*.52,s=Math.sin(a)*.52;P.beam([c,-4.4,s],[c,4.2,s],.03,'#aab3bf');}
 // 艦首
 P.lathe(0,0,[[.5,3.9],[.75,4.2],[.75,4.7],[.5,5.1],[0,5.2]],16,col,{m:.8});P.cyl(0,4.4,0,.77,.08,glow,{e:1.1,p:0},16);P.dome(0,5.15,0,.34,glow,{e:.7});
 for(let i=0;i<4;i++){const a=i*1.5708;P.beam([Math.cos(a)*.4,5,Math.sin(a)*.4],[Math.cos(a)*1.1,6,Math.sin(a)*1.1],.018,HULL);P.lamp(Math.cos(a)*1.1,6,Math.sin(a)*1.1,.07,'#ff5151',2);}
 // 推進部：機関室の数で噴射口が増える
 P.lathe(0,0,[[.9,-5.2],[1.05,-4.9],[.75,-4.3],[.35,-4]],16,col);
 const ne=Math.max(1,Math.min(5,count(g,'engine'))),nz=ne===1?[[0,0]]:Array.from({length:ne},(_,i)=>[Math.cos(i/ne*6.283)*.6,Math.sin(i/ne*6.283)*.6]);
 for(const[a,b]of nz){P.lathe(a,b,[[.3,-5.9],[.2,-5.5],[.14,-5.1]],16,'#59636f');P.cyl(a,-5.86,b,.24,.04,'#67d4ff',{e:2.4,p:0});}
 place(M,P,0,0);
 // 発電パネル・貨物・設備
 const arm=(n,fn)=>{for(let i=0;i<Math.min(n,8);i++)fn(i,i%2?-1:1,i>>1);};
 arm(count(g,'solar')+1,(i,s,k)=>{const x=-2.5-k*.55;M.beam([x,0,s*.4],[x,0,s*1.3],.035,HULL);M.box(x,-.02,s*2.15,.46,.035,1.7,'#14357a',{m:1,p:0,b:0});for(let j=0;j<=6;j++)M.box(x,.018,s*(1.3+j*.28),.46,.006,.015,WHITE,{p:0,b:0});});
 arm(count(g,'cargo')*2+1,(i,s,k)=>{M.box(.9-k*.62,s*.5-.2,0,.5,.4,.56,['#a6452f','#c78a22','#2f6f8f','#8b939e'][k%4]);});
 arm(count(g,'drill'),(i,s,k)=>{const x=3+(k%2)*.45;M.beam([x,-.3,s*.3],[x+.2,-1.1,s*.8],.07,'#e0872b');M.beam([x+.2,-1.1,s*.8],[x+.5,-1.35,s*.6],.05,'#e0872b');M.lamp(x+.5,-1.45,s*.6,.1,'#ffcf4d');});
 for(let i=0;i<Math.min(3,count(g,'reactor'));i++){M.dome(-3.4+i*.55,.42,0,.28,'#ff8a2a',{e:1,s:.8});}
 for(let i=0;i<Math.min(3,count(g,'farm')+count(g,'lounge'));i++){M.dome(3.15-i*.5,.44,0,.25,'#58d87a',{e:.35});}
 if(count(g,'lab')+count(g,'scanner')){M.beam([2.7,.4,0],[2.7,1.5,0],.04,HULL);M.lathe(2.7,0,[[.04,1.5],[.4,1.62],[.6,1.85]],24,WHITE);M.lathe(2.7,0,[[.6,1.85],[.4,1.66],[.04,1.55]],24,HULL);M.lamp(2.7,1.92,0,.08,'#ff7bf2',2);}
 for(let i=0;i<Math.min(4,count(g,'shield'));i++){const a=i*1.57+.78;M.lamp(3.9,Math.cos(a)*.85,Math.sin(a)*.85,.16,'#38bdf8',2);}
}

/* ---- シェーダ ---- */
const VS=`#version 300 es
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in vec3 m;
uniform mat4 vp,lv;out vec3 P,N,C,M;out vec4 S;void main(){P=p;N=n;C=c;M=m;S=lv*vec4(p,1);gl_Position=vp*vec4(p,1);}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 P,N,C,M;in vec4 S;out vec4 o;uniform vec3 eye,sun;uniform sampler2DShadow sm;
float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
void main(){vec3 n=normalize(N),v=normalize(eye-P),col=pow(C,vec3(2.2));
 if(M.x>0.){o=vec4(col*M.x*1.5+col*.1,1);return;}
 float rough=0.;if(M.z>0.){ // 装甲パネルの継ぎ目と汚れ
  float s=M.z>1.5?3.2:7.;vec3 q=P*s+.13;vec3 f=abs(fract(q)-.5);vec3 w=fwidth(q);vec3 an=abs(n);
  vec3 l=smoothstep(vec3(.5)-w*1.5,vec3(.5),f)*(1.-step(.8,an));float seam=max(l.x,max(l.y,l.z));
  rough=h(floor(q-n*.2));col*=(.82+.3*rough)*(1.-.45*seam);col*=.92+.16*h(floor(P*60.));}
 vec3 s=S.xyz/S.w*.5+.5;float sh=1.;if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.){sh=0.;float bias=max(.0025*(1.-dot(n,sun)),.0008);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)sh+=texture(sm,vec3(s.xy+vec2(i,j)/2048.,s.z-bias));sh/=9.;}
 float d=max(dot(n,sun),0.)*sh;vec3 hv=normalize(sun+v);float sp=pow(max(dot(n,hv),0.),mix(12.,90.,M.y))*M.y*sh;
 vec3 amb=mix(vec3(.035,.09,.17),vec3(.17,.17,.24),n.y*.5+.5);
 amb*=.6+.4*smoothstep(-.02,.22,P.y+(n.y>.5?.12:0.)); // 接地部の陰
 float rim=pow(1.-max(dot(n,v),0.),3.);vec3 r=reflect(-v,n);
 vec3 env=mix(vec3(.02,.1,.22),vec3(.12,.08,.2),clamp(r.y+.3,0.,1.));
 o=vec4(col*(amb*1.1+d*vec3(1.35,1.15,.92))+sp*vec3(1.2,1.05,.85)*(.6+rough)+env*M.y*(.25+rim)+rim*vec3(.03,.12,.2),1);}`;
const QV=`#version 300 es
out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(u*2.-1.,0,1);}`;
const HD=`#version 300 es
precision highp float;in vec2 u;out vec4 o;`;
const SKY=HD+`uniform float asp,yaw,kind;uniform vec3 tint;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
void main(){vec2 q=vec2(u.x*asp,u.y),w=q+vec2(yaw*.25,0);
 vec3 c=vec3(.003,.005,.014);float k=fb(w*2.2+fb(w*3.));c+=vec3(.16,.04,.3)*pow(k,3.)*smoothstep(1.3,0.,distance(q,vec2(asp*.85,.8)));c+=vec3(.01,.08,.16)*pow(fb(w*3.5+9.),4.);
 for(float s=90.;s<400.;s*=1.9){vec2 g=floor(w*s),f=fract(w*s)-.5;float r=h(g+s);if(r>.975)c+=vec3(.8,.85,1.)*smoothstep(.25,0.,length(f))*(r-.975)*70.;}
 if(kind>.5){ vec2 d=q-(kind>1.5?vec2(.1*asp,.86):vec2(-.12*asp,-.25));float R=kind>1.5?.09:.74,l=length(d);vec3 T=pow(tint,vec3(2.2));
 if(l<R){vec3 N=vec3(d/R,sqrt(1.-l*l/(R*R)));vec2 s=vec2(atan(N.x,N.z)+yaw*.15,asin(N.y));
  float land=fb(s*3.5);vec3 col=T*(.08+.7*smoothstep(.35,.7,land))+T*.2*fb(s*14.);
  if(kind<1.2)col=mix(col,vec3(.55,.6,.68),smoothstep(.52,.85,fb(s*vec2(5.,9.)+fb(s*7.)*2.)));
  float L=max(dot(N,normalize(vec3(.55,.6,.45))),0.);c=col*(L*1.1+.012);c+=mix(T,vec3(.05,.3,.8),.6)*pow(1.-N.z,2.5)*(L+.08)*1.4;}
 c+=mix(T,vec3(.03,.22,.6),.6)*exp(-max(l-R,0.)*28.)*step(R,l)*smoothstep(-.4,.5,dot(d/l,vec2(.65,.75)));}
 o=vec4(pow(c,vec3(1./2.2)),1);}`;
const COPY=HD+`uniform sampler2D t;void main(){o=vec4(pow(texture(t,u).rgb,vec3(2.2)),1);}`;
const BRIGHT=HD+`uniform sampler2D t;void main(){vec3 c=texture(t,u).rgb;o=vec4(c*smoothstep(1.25,2.4,max(c.r,max(c.g,c.b))),1);}`;
const BLUR=HD+`uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture(t,u).rgb*.227;float w[4]=float[](.194,.121,.054,.016);
 for(int i=0;i<4;i++){vec2 k=d*float(i+1)*1.4;c+=(texture(t,u+k).rgb+texture(t,u-k).rgb)*w[i];}o=vec4(c,1);}`;
const FINAL=HD+`uniform sampler2D t,b,b2;uniform float flare,time;
void main(){vec3 c=texture(t,u).rgb+texture(b,u).rgb*.4+texture(b2,u).rgb*.35;c+=flare*vec3(.5,.18,.02)*(.7+.3*sin(time*4.));
 c*=.85;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c*=1.-.35*pow(distance(u,vec2(.5))*1.25,3.);o=vec4(c,1);}`;

let cv,gl,pr={},W=0,H=0,fbo={},smap,vaoS,vaoD,dynBuf,statBuf,nStat=0,float16,skyYaw=null,dirty=true,lastKey=null;
const cam={yaw:.5,pitch:.34,zoom:1};let mode='ext';
function setMode(m){mode=m;Object.assign(cam,m==='int'?{yaw:0,pitch:.95,zoom:1}:{yaw:.5,pitch:.34,zoom:1});lastKey=null;}
function prog(v,f){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);
 if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));gl.attachShader(p,o);}gl.linkProgram(p);
 const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);}return{p,u};}
function vao(){const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);
 for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12);}return[v,b];}
function tex(w,h){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,float16?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,float16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
 for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h};}
function setup(){
 float16=!!gl.getExtension('EXT_color_buffer_float');
 pr={main:prog(VS,FS),depth:prog(VS,HD+'void main(){o=vec4(1);}'),sky:prog(QV,SKY),copy:prog(QV,COPY),bright:prog(QV,BRIGHT),blur:prog(QV,BLUR),final:prog(QV,FINAL)};
 [vaoS,statBuf]=vao();[vaoD,dynBuf]=vao();
 smap={t:gl.createTexture(),f:gl.createFramebuffer()};gl.bindTexture(gl.TEXTURE_2D,smap.t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048);
 for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 gl.bindFramebuffer(gl.FRAMEBUFFER,smap.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,smap.t,0);
 W=H=0;fbo={};dirty=true;lastKey=null;
}
function size(w,h){
 if(w===W&&h===H)return;W=w;H=h;cv.width=w;cv.height=h;skyYaw=null;
 for(const k in fbo){const o=fbo[k];gl.deleteFramebuffer(o.f);o.t&&gl.deleteTexture(o.t);o.c&&gl.deleteRenderbuffer(o.c);o.d&&gl.deleteRenderbuffer(o.d);}
 const fmt=float16?gl.RGBA16F:gl.RGBA8,s=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
 const ms={f:gl.createFramebuffer(),c:gl.createRenderbuffer(),d:gl.createRenderbuffer()};gl.bindFramebuffer(gl.FRAMEBUFFER,ms.f);
 gl.bindRenderbuffer(gl.RENDERBUFFER,ms.c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,fmt,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,ms.c);
 gl.bindRenderbuffer(gl.RENDERBUFFER,ms.d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,ms.d);
 const q=[w>>2||1,h>>2||1],e=[w>>3||1,h>>3||1];
 fbo={ms,res:tex(w,h),sky:tex(w,h),a:tex(...q),b:tex(...q),c:tex(...e),d:tex(...e)};
}
function quad(p,target,w,h,textures={},set){gl.useProgram(p.p);gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);
 Object.entries(textures).forEach(([n,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(p.u[n],i);});set&&set(p.u);gl.drawArrays(gl.TRIANGLES,0,3);}
function camera(){
 const asp=W/H,fy=.62,t=mode==='int'?[.2,0,0]:[0,0,0];
 const dist=(mode==='int'?Math.max(10.5,17.5/asp):Math.max(14,19/asp))/cam.zoom;
 const e=[t[0]+Math.sin(cam.yaw)*Math.cos(cam.pitch)*dist,t[1]+Math.sin(cam.pitch)*dist,t[2]+Math.cos(cam.yaw)*Math.cos(cam.pitch)*dist];
 return{e,t,vp:mm(persp(fy,asp,.5,120),look(e,t)),fy,asp};
}
// 画面座標(0..1)→甲板上の座標
function pick(nx,ny){const c=camera(),f=V.norm(V.sub(c.t,c.e)),s=V.norm(V.cross(f,[0,1,0])),u=V.cross(s,f),k=Math.tan(c.fy/2);
 const d=V.add(f,V.add(V.mul(s,(nx*2-1)*k*c.asp),V.mul(u,(1-ny*2)*k)));if(d[1]>-1e-4)return null;const a=(.12-c.e[1])/d[1];return[c.e[0]+d[0]*a,c.e[2]+d[2]*a];}
// 毎フレーム動く部品
function dynamic(g,t,mark,warp){
 const M=new Mesh();
 if(mode==='ext'){
  const[col,glow]=PAINT[g.paint||0];
  ringsOf(g).forEach((r,i)=>place(M,ringPart(r.r,.17,col,glow),r.x,t*(i%2?-.12:.12)+i));
  for(let j=0;j<3;j++){const a=t*(.15+j*.04)+j*2.1,x=Math.cos(a)*(4.2+j*.5),z=Math.sin(a)*(3.2+j*.3),y=-1.2+j*1.3,dx=-Math.sin(a),dz=Math.cos(a);
   M.beam([x-dx*.16,y,z-dz*.16],[x+dx*.14,y,z+dz*.14],.06,'#c9d1dc');M.beam([x-dx*.24,y,z-dz*.24],[x-dx*.16,y,z-dz*.16],.03,'#6fd6ff',{e:2.2});}
  const ne=warp?1:.35+.08*Math.sin(t*20);M.beam([-5.9,0,0],[-5.9-ne*1.6,0,0],.1,'#7fdcff',{e:1.8});
  if(warp)for(let j=0;j<60;j++){const y=((j*37)%29-14)*.45,z=((j*53)%31-15)*.5,x=10-((t*22+j*3.7)%22);if(Math.hypot(y,z)>2.8)M.beam([x,y,z],[x+1.4,y,z],.014,'#bfe4ff',{e:1.8});}
  if(g.pending==='meteor')for(let j=0;j<9;j++){const u=(t*.22+j/9)%1,p=[8-u*10+(j%3),4.5-u*4+(j%2)*.8,-4+j*.8],r=.12+(j%3)*.1;
   M.lathe(p[0],p[2],[[0,p[1]-r],[r,p[1]-r*.3],[r*.7,p[1]+r*.7],[0,p[1]+r]],6,'#6d5a4e',{m:.1,p:0,rot:t+j});M.beam([p[0]+r*.6,p[1]+r*.4,p[2]],[p[0]+1,p[1]+.45,p[2]],r*.15,'#ff7a1a',{e:1.6});}
  if(g.pending==='whale')for(let j=0;j<3;j++){const x=-5+((t*.5+j*3)%10),y=2.6+j*.5+.2*Math.sin(t+j),z=-4-j;M.beam([x-.8,y,z],[x+.5,y,z],.22,'#4c8fb8',{e:.35});M.dome(x+.5,y-.1,z,.24,'#6fc6e8',{e:.4});M.beam([x-.8,y,z],[x-1.4,y+.25*Math.sin(t*3+j),z],.08,'#6fc6e8',{e:.5});}
 }else{
  // 通路と部屋を歩く乗員
  const n=Math.min(g.crew,18),cols=['#3566c9','#e0872b','#3f9f6a','#c93b3b','#d5dbe3'];
  for(let j=0;j<n;j++){const sp=.25+(j%5)*.05,u=(t*sp+j*1.73)%15.6,x=(u<7.8?u:15.6-u)-3.9;person(M,x,((j%5)-2)*.16,cols[j%5]);}
  g.grid.forEach((k,i)=>{if(!k)return;const x=SX(i),z=SZ(i);
   if(k==='scanner'||k==='lab'){const a=t*1.4+i;M.lamp(x+Math.cos(a)*.22,.48,z+Math.sin(a)*.22,.035,k==='lab'?'#ff9cf5':'#b9a4ff',2);}
   if(k==='reactor'||k==='shield'){const y=.58+.04*Math.sin(t*3+i);M.lathe(x,z,[[.16,y],[.19,y+.012],[.16,y+.024]],24,k==='reactor'?'#ff9a3d':'#5fe3ff',{e:1.5,p:0});}
   if(i%3===0)person(M,x+.12*Math.sin(t*.7+i),z+.36,cols[i%5]);});
  if(mark){for(let i=0;i<SLOTS;i++){const k=g.grid[i],x=SX(i),z=SZ(i);
    if(mark==='build'&&!k)for(const s of[-1,1]){const e=1+.4*Math.sin(t*5);M.box(x+s*.4,.02,z,.03,.015,.83,'#3fd8ff',{e,p:0,b:0});M.box(x,.02,z+s*.4,.83,.015,.03,'#3fd8ff',{e,p:0,b:0});}
    if(mark==='scrap'&&k)M.lamp(x,.8+.06*Math.sin(t*4),z,.1,'#ff3b3b',2);}}
 }
 return M.a;
}
function draw(g,t,mark,warp){
 const key=mode+g.grid.join()+g.paint;
 if(key!==lastKey){lastKey=key;const M=new Mesh();(mode==='int'?deck:exterior)(M,g);
  gl.bindBuffer(gl.ARRAY_BUFFER,statBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(M.a),gl.STATIC_DRAW);nStat=M.a.length/12;}
 const d=dynamic(g,t,mark,warp);gl.bindBuffer(gl.ARRAY_BUFFER,dynBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.DYNAMIC_DRAW);const nd=d.length/12;
 const c=camera(),sun=V.norm([.75,.9,.25]),lv=mm(ortho(7.2,1,40),look(V.mul(sun,18),[0,0,0]));
 const type=MAP[g.at][1],sk=cam.yaw+type;if(skyYaw!==sk){skyYaw=sk;quad(pr.sky,fbo.sky.f,W,H,{},u=>{gl.uniform1f(u.asp,W/H);gl.uniform1f(u.yaw,cam.yaw);gl.uniform1f(u.kind,type==='port'?1:type==='belt'?0:mode==='int'?2:1.3);gl.uniform3fv(u.tint,rgb(type==='port'?'#5b8fc0':TYPES[type].col));});}
 const scene=p=>{gl.bindVertexArray(vaoS);gl.drawArrays(gl.TRIANGLES,0,nStat);gl.bindVertexArray(vaoD);gl.drawArrays(gl.TRIANGLES,0,nd);};
 gl.enable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,smap.f);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.useProgram(pr.depth.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);gl.uniformMatrix4fv(pr.depth.u.vp,false,lv);scene();
 quad(pr.copy,fbo.ms.f,W,H,{t:fbo.sky.t});
 gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);const u=pr.main.u;gl.useProgram(pr.main.p);gl.uniformMatrix4fv(u.vp,false,c.vp);gl.uniformMatrix4fv(u.lv,false,lv);
 gl.uniform3fv(u.eye,c.e);gl.uniform3fv(u.sun,sun);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,smap.t);gl.uniform1i(u.sm,0);scene();gl.bindVertexArray(null);
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo.res.f);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
 const{res,a,b,c:cc,d:dd}=fbo;
 const blur=(src,x,y)=>{quad(pr.blur,y.f,y.w,y.h,{t:src.t},u=>gl.uniform2f(u.d,1/y.w,0));quad(pr.blur,x.f,x.w,x.h,{t:y.t},u=>gl.uniform2f(u.d,0,1/x.h));};
 quad(pr.bright,a.f,a.w,a.h,{t:res.t});blur(a,a,b);blur(a,cc,dd);blur(cc,cc,dd);
 quad(pr.final,null,W,H,{t:res.t,b:a.t,b2:cc.t},u=>{gl.uniform1f(u.flare,g.buff.flare>0?.06:0);gl.uniform1f(u.time,t);});
}
// 建設メニュー用の施設サムネイル
function thumbs(){
 const out={},keep=[W,H,{...cam}];const S=160;
 const tc=document.createElement('canvas');tc.width=tc.height=S;const x2=tc.getContext('2d');
 size(S,S);
 for(const k of Object.keys(MODS)){
  const M=new Mesh();base(M,0,0,MODS[k].c);ROOM[k](M,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,statBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(M.a),gl.STATIC_DRAW);
  const e=[1.2,2,2],t=[0,.2,0],vp=mm(persp(.5,1,.1,30),look(e,t)),sun=V.norm([.75,.9,.25]),lv=mm(ortho(1.2,1,10),look(V.mul(sun,4),[0,0,0]));
  const n=M.a.length/12;gl.bindVertexArray(vaoS);gl.enable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,smap.f);gl.viewport(0,0,2048,2048);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(pr.depth.p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);gl.uniformMatrix4fv(pr.depth.u.vp,false,lv);gl.drawArrays(gl.TRIANGLES,0,n);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo.ms.f);gl.viewport(0,0,S,S);gl.clearColor(.004,.012,.03,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const u=pr.main.u;gl.useProgram(pr.main.p);gl.uniformMatrix4fv(u.vp,false,vp);gl.uniformMatrix4fv(u.lv,false,lv);gl.uniform3fv(u.eye,e);gl.uniform3fv(u.sun,sun);gl.bindTexture(gl.TEXTURE_2D,smap.t);gl.uniform1i(u.sm,0);gl.drawArrays(gl.TRIANGLES,0,n);gl.bindVertexArray(null);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fbo.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fbo.res.f);gl.blitFramebuffer(0,0,S,S,0,0,S,S,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  quad(pr.bright,fbo.a.f,fbo.a.w,fbo.a.h,{t:fbo.res.t});quad(pr.blur,fbo.b.f,fbo.b.w,fbo.b.h,{t:fbo.a.t},u=>gl.uniform2f(u.d,1/fbo.b.w,0));quad(pr.blur,fbo.a.f,fbo.a.w,fbo.a.h,{t:fbo.b.t},u=>gl.uniform2f(u.d,0,1/fbo.a.h));
  quad(pr.final,null,S,S,{t:fbo.res.t,b:fbo.a.t,b2:fbo.a.t},u=>{gl.uniform1f(u.flare,0);gl.uniform1f(u.time,0);});
  x2.drawImage(cv,0,0,S,S);out[k]=tc.toDataURL();
 }
 gl.clearColor(0,0,0,0);lastKey=null;return out;
}
function init(canvas){cv=canvas;gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});if(!gl)return false;setup();
 cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',setup);return true;}
const slot=(nx,ny)=>{const h=pick(nx,ny);if(!h)return -1;for(let i=0;i<SLOTS;i++)if(Math.abs(h[0]-SX(i))<.5&&Math.abs(h[1]-SZ(i))<.5)return i;return -1;};
return{init,size,draw,pick,slot,thumbs,cam,setMode,get mode(){return mode;},SX,SZ,PAINT};
})();
