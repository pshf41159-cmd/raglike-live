(function () {
  'use strict';
  const INK = '#24123c', TAU = Math.PI * 2;
  const ground = () => window.DATA.GROUND;
  function line(ctx, x0, y0, x1, y1, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w || 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  function disc(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); }
  function ink(ctx, t, x, y, size, color, align) { ctx.font = 'bold ' + size + 'px sans-serif'; ctx.textAlign = align || 'center'; ctx.fillStyle = color || INK; ctx.fillText(t, x, y); }
  // 테두리 있는 굵은 글자
  function big(ctx, t, x, y, size, color, edge, align) {
    ctx.font = '900 ' + size + 'px sans-serif'; ctx.textAlign = align || 'center';
    ctx.lineJoin = 'round'; ctx.strokeStyle = edge || INK; ctx.lineWidth = Math.max(3, size * 0.16); ctx.strokeText(t, x, y);
    ctx.fillStyle = color || '#fff'; ctx.fillText(t, x, y);
  }
  function starShape(ctx, x, y, r, fill, edge) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); }
    ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke(); }
  }
  function fieldHUD(c,G){
    const p=G.player, m=G.wx, ivory='#fff1cb',green='#72efd0',gold='#ffca76';
    c.save();c.textBaseline='alphabetic';
    function plate(x,y,w,h){
      c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.lineTo(x+w-8,y+h);c.lineTo(x+7,y+h);c.closePath();
      c.fillStyle='#091f28ed';c.fill();c.strokeStyle='#dfb875';c.lineWidth=1;c.stroke();
    }
    function meter(x,y,w,f,col){
      c.fillStyle='#41505a';c.fillRect(x,y,w,6);
      c.fillStyle=col;c.fillRect(x,y,w*clamp(f,0,1),6);
      c.fillStyle='#ffffff60';c.fillRect(x,y,w*clamp(f,0,1),2);
    }
    plate(5,6,170,29);
    starShape(c,19,19,8,gold,'#a64a29');
    ink(c,'라그',32,19,11,ivory,'left');
    ink(c,p.hp+' / '+p.max,160,19,11,ivory,'right');
    meter(31,23,129,p.hp/p.max,p.hp/p.max<.3?'#ff7059':green);
    const id=p.hammers[p.active],h=window.DATA.HAMMERS[id];
    plate(11,37,158,34);
    ink(c,h.name,22,50,10,gold,'left');
    if(p.hammers.length>1)ink(c,'V '+(p.swapCd>0?Math.ceil(p.swapCd/60)+'초':window.DATA.HAMMERS[p.hammers[(p.active+1)%p.hammers.length]].name),156,50,9,ivory,'right');
    for(const [key,x,cd,skill] of [['X',23,p.skillCd[id],h.skill],['C',94,p.skillCd[id+'2'],h.skill2]]){
      c.fillStyle=cd>0?'#71828b':green;c.fillRect(x,54,13,12);
      ink(c,key,x+6,64,10,'#102330');
      c.font='bold 9px sans-serif';c.textAlign='left';c.fillStyle=ivory;c.fillText(cd>0?Math.ceil(cd/60)+'초':skill.name,x+16,64,48);
    }
    if(G.concept&&G.concept.id!=='normal')big(c,G.concept.name,20,84,10,ivory,'#0c2431','left');
    plate(477,6,158,55);
    ink(c,(G.hard?'극한 · ':'')+m.act.place,491,20,11,ivory,'left');
    ink(c,(G.loop?G.loop+'회차 ':'')+(G.chapter+1)+'장',621,20,9,gold,'right');
    const bonus=G.viewerBonus();
    ink(c,'● '+G.viewers+'명'+(bonus>1?' ×'+bonus:''),491,34,9,green,'left');
    ink(c,G.hype>0?'X 필살기 ×1.5':'텐션 '+Math.floor(G.tension)+'%',620,34,9,gold,'right');
    meter(492,42,128,G.hype>0?G.hype/300:G.tension/100,G.hype>0?gold:'#f68871');
    if(G.chain>=2)big(c,'되치기 ×'+G.chain,620,77,11,green,'#102330','right');
    c.restore();
  }

  // 각 칸의 원점, 크기, 손 위치
  const atlas=[
    [0,78,311,183,51,86],[318,109,307,126,41,53],[632,57,294,210,48,133],[979,77,266,182,47,81],
    [4,335,301,261,65,134],[310,350,316,248,48,112],[633,401,302,138,49,66],[939,381,315,207,51,74],
    [4,669,305,215,52,105],[316,637,308,290,53,137],[627,674,311,199,65,99],[985,625,256,301,153,146],
    [12,992,281,196,61,93],[307,966,322,240,73,118],[690,1011,180,151,90,75],[946,978,308,220,154,110]
  ];
  function gear(c,V,id,x,y,w,h){
    const sheet=V.img('foes/ridge-gear');
    if(!V.ready(sheet))return false;
    const [a,b,u,v,hx,hy]=atlas[id];
    c.drawImage(sheet,a,b,u,v,x-w*hx/u,y-h*hy/v,w,h);
    return true;
  }
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const find=G=>G.foes.find(f=>f.kind==='wilds');
  const accents=['#ffdb78','#6fffe1','#ebbcff'];
  const cuts=[[1,508],[511,507],[1022,512]];
  let terrain,loaded=-1;
  function landscape(c,V,m){
    const image=V.img('bg/hunt-three');
    if(!terrain){terrain=document.createElement('canvas');terrain.width=1344;terrain.height=744;}
    if(V.ready(image)&&loaded!==m.phase){
      const brush=terrain.getContext('2d'),[sy,h]=cuts[m.phase];
      brush.drawImage(image,0,sy,image.width,h,0,0,1344,744);
      const shade=brush.createLinearGradient(0,0,0,744);
      shade.addColorStop(0,'#09173555');shade.addColorStop(.4,'#0917350c');
      shade.addColorStop(.79,'#08194458');shade.addColorStop(1,'#0a1029cd');
      brush.fillStyle=shade;brush.fillRect(0,0,1344,744);loaded=m.phase;
    }
    c.fillStyle='#395676';c.fillRect(-24,-20,688,410);
    if(loaded>=0)c.drawImage(terrain,-16,[-6,-8,0][m.phase],672,372);
    for(let i=0;i<22;i++){
      const x=(i*167+m.t*(m.phase===2?.25:1.5))%688-24,y=(i*71+(m.phase===1?m.t*3:0))%278+15;
      if(m.phase===2)disc(c,x,y,1+.7*Math.sin(i+m.t*.08),'#ffefc2');
      else line(c,x,y,x+(m.phase?1:7),y+(m.phase?10:Math.sin(i+m.t/8)*3),m.phase?'#defbff77':'#fff5a1a3',1.6);
    }
  }
  function zone(c,z,t){
    const x=z.x,y=z.y,w=z.w,h=z.h,mid=x+w/2;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
    if(!z.active){
      c.fillStyle='#97143752';c.fillRect(x,y,w,h);
      for(let i=-h;i<w;i+=12)line(c,x+i,y+h,x+i+h,y,'#ffb39158',3);
      line(c,x,y+h-2,x+w,y+h-2,'#ff5448',4);
      const size=w*clamp(1-z.left/48,0,1);
      line(c,mid-size/2,y+h-5,mid+size/2,y+h-5,'#ffef9e',2);
      if(h>40)big(c,'!',mid,y+20,17,'#ffe5aa','#852032');
    }else{
      const g=c.createLinearGradient(x,y,x,y+h);
      g.addColorStop(0,'#ffe5ad36');g.addColorStop(.78,'#ff733ecc');g.addColorStop(1,'#fffab8');
      c.fillStyle=g;c.fillRect(x,y,w,h);
      if(z.kind==='note')big(c,'♫',mid,y+21,22,'#fffcaf',INK);
      else if(z.kind==='wave')for(let i=0;i<4;i++)line(c,x+i*10,y+h,x+i*10+9,y+2,'#fffacc',4);
      else if(z.kind==='slash')line(c,x,y+h*.8,x+w,y+h*.25,'#fff8c8',5);
      else for(let i=0;i<w;i+=13)line(c,x+i,y+h,x+i+4,y+(i*11+t*5)%36,'#fffbd988',4);
    }
    c.restore();
  }
  function under(c,G,V){
    const m=G.wx,b=find(G);if(!m||!b)return;
    landscape(c,V,m);V.img('foes/ridge-gear');
    for(const f of [G.player,b]){
      c.fillStyle='#14112677';c.beginPath();c.ellipse(f.x,ground(),Math.max(8,24-(ground()-f.y)*.1),4,0,0,TAU);c.fill();
    }
    if(b.hp<=0)return;
    for(const z of m.zones)zone(c,z,m.t);
    equipment(c,G,V);
    if(m.state==='move'||m.state==='strike'){
      for(let i=0;i<5;i++){
        const k=(m.t+i*9)%19;
        line(c,b.x-b.dir*(14+k),b.y-10-i*7,b.x-b.dir*(28+2*k),b.y-10-i*7,'#fff5b788',2);
      }
    }
  }
  function stance(c,G,f,pose){
    const m=G.wx;if(!m||f.hp<=0)return;
    const k=clamp(1-(m.t-(m.recoilAt??-50))/9,0,1);
    c.translate((m.recoil||0)*7*k*k,-4*k);
    c.rotate((m.recoil||0)*k*.17+(pose==='windup'?-.12:pose==='swing'?.14:0)*f.dir);
    if(m.state==='wind')c.scale(1.06,.94);
  }
  function equipment(c,G,V){
    const m=G.wx,b=find(G);if(!m||!b||b.hp<=0)return;
    const id=m.act.id,k=1-m.left/m.duration,active=m.state==='strike',tell=m.state==='wind';
    const ranged=[11,12,13].includes(id);
    const w=[164,142,77,93,99,101,168,141,112,117,131,70,88,109][id];
    const h=Math.min(86,w*atlas[id][3]/atlas[id][2]);
    c.save();c.translate(b.x,b.y-31);c.scale(b.dir,1);
    if(m.parry){
      c.translate(-18-48*k,-18-78*Math.sin(k*Math.PI));c.rotate(-2.2-7*k);
    }else{
      c.translate(ranged?29:16,6);
      const wind=ranged?-.23:-2.44;
      let angle=-.57;
      if(tell)angle=(ranged?-.57:-1.92)+(wind+(ranged?.57:1.92))*Math.sin(k*Math.PI*.5);
      if(active){
        const swing=clamp(k*4,0,1);
        angle=ranged?-.12*Math.sin(12*k):wind+2.18*Math.sin(swing*Math.PI*.5);
        if(id===3||id===8)angle-=1.6*Math.pow(Math.sin(k*Math.PI),6);
        if(id===6)angle=0;
        if(!ranged&&k<.4){
          c.beginPath();c.arc(0,0,w*.8,wind,angle);c.lineWidth=7;c.strokeStyle='#ffe89aab';c.stroke();
        }
      }
      if(m.state==='open')angle=.26;
      c.rotate(angle);
    }
    gear(c,V,id,0,0,w,h);c.restore();
    if(id===10)gear(c,V,14,b.x+Math.cos(m.t*.08)*63,b.y-84+Math.sin(m.t*.14)*13,33,27);
  }
  function over(c,G,V){
    const m=G.wx,b=find(G);if(!m||!b||b.hp<=0)return;
    const k=1-m.left/m.duration;
    if(m.state==='wind'){
      const can=m.left<=14;
      c.beginPath();c.arc(b.x,b.y-32,43,-Math.PI/2,TAU*k-Math.PI/2);
      c.strokeStyle=can?'#79ffdf':'#ffc874';c.lineWidth=3;c.stroke();
      if(can)big(c,'Z  쳐내기',clamp(b.x,55,585),b.y-85,13,'#87ffe7',INK);
    }
    if(m.parry)big(c,'장비 이탈!',clamp(b.x,50,590),b.y-80,15,'#97ffe4',INK);
    for(const o of m.impacts){
      const age=m.t-o.t,s=1-age/16;
      c.save();c.translate(o.x,o.y);c.globalAlpha=s;
      for(let i=0;i<11;i++){
        const a=i*2.4,r=(1-s*s)*(24+i%4*8)*(o.heavy?1.4:1);
        line(c,Math.cos(a)*r,Math.sin(a)*r+age*.4,Math.cos(a)*(r+11*s),Math.sin(a)*(r+11*s)+age*.4,i%2?'#ffaf4b':'#fff4c1',3*s);
      }
      if(age<7)starShape(c,0,0,(o.heavy?29:19)*s,'#fffbd6','#ff883a');
      c.restore();
    }
  }
  function top(c,G,V){
    const m=G.wx,b=find(G);if(!m||!b)return;
    const a=m.act,color=accents[m.phase],alive=b.hp>0;
    c.save();c.textBaseline='alphabetic';
    c.fillStyle='#0c182af5';c.fillRect(0,319,640,41);
    line(c,0,319,640,319,color,1.5);
    ink(c,'와일즈 추랑이',16,336,12,'#fff1d4','left');
    ink(c,a.weapon+'  ·  '+a.title,320,336,12,color);
    ink(c,Math.ceil(b.hp)+' / '+b.max,623,336,11,'#fff','right');
    for(let i=0;i<14;i++){
      const x=16+i*43.6;c.fillStyle='#3b4354';c.fillRect(x,343,41,8);
      c.fillStyle=i<4?'#db99ff':i<9?'#62e2d6':'#eab358';
      c.fillRect(x,343,41*clamp(b.hp/b.max*14-i,0,1),8);
    }
    if(!alive){big(c,'토벌 완료  ·  다음엔 내가 이긴다!',320,137,23,'#ffec9a',INK);c.restore();return;}
    if(m.state==='arrival'){
      c.fillStyle='#10213ae8';c.fillRect(118,92,404,92);
      for(const y of [92,184])line(c,118,y,522,y,color,2);
      ink(c,'제 '+(m.phase+1)+' 막',320,112,12,color);
      big(c,a.place,320,145,27,'#fff3cf',INK);
      ink(c,a.line,320,170,14,'#fff');
    }else{
      const hint=m.cracked&&(m.parry||m.state==='open')&&m.index<13?'장비 파괴!  다음은 '+window.WILDS.ACTS[m.index+1].weapon:m.parry?'지금 연타!':m.state==='open'?'빈틈!  가까이 가서 Z':m.state==='wind'&&m.left<=14?'청록 고리 안에서 Z로 쳐내기':a.hint;
      c.fillStyle='#101931e6';c.beginPath();c.roundRect(196,30,248,46,9);c.fill();
      ink(c,(m.phase+1)+'막   '+a.weapon+'   '+(m.index+1)+' / 14',320,47,11,color);
      ink(c,hint,320,65,12,'#fff');
      gear(c,V,15,198,53,39,28);
    }
    c.restore();
  }
  window.WILDS_VIEW={under,over,top,fieldHUD,stance,camera(){}};
})();
