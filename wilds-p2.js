// 초 단위 타이머 없이 한 시계에서 예고, 궤적, 충돌 영역을 계산한다.
(function(root){
  'use strict';
  const clamp=x=>Math.max(36,Math.min(604,x));
  function pattern(m,b,g,t){
    const {origin:x,target:y,dir:d,act}=m,z=[];
    const ramp=(n,len)=>Math.max(0,Math.min(1,n/len));
    function area(cx,w,h,start,end,lift=0,kind='slash',warning=80){
      if(t<start-warning||t>=end)return;
      z.push({x:cx-w/2,y:g-lift-h,w,h,kind,active:t>=start,left:start-t,life:end-start});
    }
    function wave(delay,speed){
      const k=Math.max(0,t-delay);
      for(const sign of [-1,1])area(x+sign*k*speed,38,24,delay,delay+44,0,'wave',18);
    }
    function sweep(sign,start,end,range,h){area(x+sign*range/2,range,h,start,end);}
    function dash(from,to,delay,len,h){
      const k=ramp(t-delay,len);
      if(t>=delay)b.x=from+(to-from)*k;
      if(t<delay)area((from+to)/2,Math.abs(to-from)+48,h,delay,delay+len,0,'path',32);
      else area(b.x,58,h,delay,delay+len,0,'slash');
    }
    b.x=x;b.y=g;b.dir=d;
    switch(act.id){
      case 0:sweep(d,0,12,164,29);break;
      case 2:dash(x,clamp(x+d*110),0,16,62);break;
      case 3:{
        const end=clamp(x+d*206);
        dash(x,end,0,16,31);dash(end,x,31,17,31);
        if(t>=19)b.dir=-d;
        break;
      }
      case 4:
        b.y=g-92*Math.sin(Math.PI*ramp(t+24,24));
        area(x,112,62,0,9,0,'impact');wave(3,6);break;
      case 1:
        for(const sign of [-1,1])area(x+sign*112,118,60,0,17);
        break;
      case 6:dash(x,clamp(x+d*405),0,32,34);break;
      case 11:
        for(let i=-1;i<=1;i++)area(y+i*102,52,162,10+i*10,21+i*10,0,'rain',42);
        break;
      case 5:
        for(let i=0;i<3;i++)area(x+d*Math.max(0,t-i*26)*11,43,26,i*26,i*26+34,i===1?66:0,'note',20);
        break;
      case 10:{
        const k=ramp(t+12,32);b.x=x+(y-x)*k;b.y=g-144*Math.sin(Math.PI*k);
        area(y,126,72,20,33,0,'impact');break;
      }
      case 7:
        for(let i=0;i<5;i++)area(60+i*130,60,114,i*7,i*7+18,0,'spring',42);
        break;
      case 12:
        m.marks.forEach((u,i)=>area(u,71,145,i*24,i*24+12,0,'rain',30));break;
      case 8:sweep(d,0,12,156,32);sweep(-d,25,39,135,62);if(t>=14)b.dir=-d;break;
      case 13:{
        const safe=Math.max(84,Math.min(556,y+d*74));
        area((safe-56)/2,safe-56,123,0,18,0,'sky');
        area((safe+56+640)/2,640-safe-56,123,0,18,0,'sky');break;
      }
      case 9:wave(0,7);wave(29,7);wave(58,7);break;
    }
    return z;
  }
  if(typeof module!=='undefined')module.exports=pattern;else root.WILDS_P2=pattern;
})(this);
