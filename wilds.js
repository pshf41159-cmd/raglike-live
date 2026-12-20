// 바람을 쫓는 헌터. 전투 상태는 G.wx에만 보관한다.
(function(root){
  'use strict';
  const node=typeof module!=='undefined';
  const ACTS=node?require('./wilds-acts.js'):root.WILDS_ACTS;
  const pattern=node?require('./wilds-p2.js'):root.WILDS_P2;
  const clamp=x=>Math.max(36,Math.min(604,x));
  const first=[0,5,10];
  function create({G,GROUND:g,hurtPlayer,emit}){
    const boss=()=>G.foes.find(f=>f.kind==='wilds'&&f.hp>0);
    function state(name,n){
      const m=G.wx;m.state=name;m.duration=n;m.left=n;m.zones=[];
    }
    function choose(b,index,announce){
      const m=G.wx,a=ACTS[index];
      Object.assign(m,{act:a,index,move:a.title,phase:a.phase,parry:false,marks:[],strikes:[],song:a.phase?'hunt2':'hunt'});
      Object.assign(b,{y:g,dir:G.player.x<b.x?-1:1,rot:0,sq:0,forcePose:'normal',p2:a.phase>0});
      m.from=b.x;m.floor=m.round?0:Math.floor(b.max*(13-index)/14);m.cracked=false;
      const distance=[0,2,3,4,1,6,8,9].includes(a.id)?104:184;
      m.to=clamp(G.player.x+(G.player.x<320?distance:-distance));
      if(announce){state('arrival',index===0?103:82);emit('tag');}
      else state('move',36-a.phase*4);
    }
    function init(b){
      G.voted=true;G.layout={width:640,plats:[],pads:[]};
      G.wx={t:0,impacts:[],cleared:0,round:0,combo:0,stagger:0};
      Object.assign(G.player,{x:142,y:g,vx:0,vy:0,facing:1});
      Object.assign(b,{x:470,y:g,vx:0,vy:0,state:'rest',onGround:true});
      choose(b,0,true);
    }
    function update(b){
      if(b.state==='down'){b.t--;return;}
      if(!G.wx)init(b);
      b.flash=0;b.stun=0;b.poise=0;
      if(b.hurt>0)b.hurt--;
    }
    function startWind(b){
      const m=G.wx;
      m.origin=b.x;m.target=clamp(G.player.x);m.dir=b.dir=m.target<b.x?-1:1;
      state('wind',m.act.wind);b.forcePose='windup';emit('swing',{heavy:false});
    }
    function next(b){
      const m=G.wx;
      if(!m.act.last){choose(b,m.index+1,false);return;}
      if(m.phase<2){choose(b,m.index+1,true);return;}
      m.round++;
      choose(b,first[2],false);
    }
    function tick(){
      const b=boss(),m=G.wx,p=G.player;
      if(!b||!m)return;
      m.t++;m.impacts=m.impacts.filter(o=>m.t-o.t<16);
      const a=m.act,t=m.duration-m.left,k=t/m.duration;
      if(m.state==='arrival'){
        b.forcePose=t<32?'note':t<60?'look':'cheer';
        if(--m.left<=0)choose(b,m.index,false);
        return;
      }
      if(m.state==='move'){
        b.x=m.from+(m.to-m.from)*k*k*(3-2*k);
        b.y=g-Math.sin(Math.PI*k)*(m.phase===2?83:28);
        b.dir=p.x<b.x?-1:1;b.forcePose='lunge';
        if(--m.left<=0){b.x=m.to;b.y=g;startWind(b);}
        return;
      }
      if(m.state==='wind'||m.state==='strike'){
        const clock=m.state==='wind'?-m.left:t;
        if(a.id===12&&[-30,-6,18].includes(clock))m.marks.push(clamp(p.x));
        m.zones=pattern(m,b,g,clock);
        if(clock<0){
          if(clock===-14)emit('tag');
          b.forcePose=clock<=-14?'windup':'focus';
          if(--m.left<=0){state('strike',a.span);emit('swing',{heavy:true});}
        }else{
          b.forcePose=a.id===6?'lunge':a.id===11||a.id>=12?'focus':'swing';
          for(const z of m.zones){
            if(!z.active||p.x+p.w/2<=z.x||p.x-p.w/2>=z.x+z.w||p.y<=z.y||p.y-p.h>=z.y+z.h)continue;
            if(m.t-(m.lastContact??-100)>18){
              m.lastContact=m.t;hurtPlayer(7+2*m.phase,b.x);
            }
            break;
          }
          if(--m.left<=0){b.y=g;state('open',a.rest);b.forcePose='pant';}
        }
        return;
      }
      if(m.state==='open'||m.state==='break'){
        b.y=g;b.forcePose=m.parry?'flop':'pant';
        if(a.last&&m.phase===2)m.cleared=1;
        if(m.cracked && !m.parry)m.left=Math.min(m.left,19);
        if(--m.left<=0)next(b);
      }
    }
    function takeHit(b,dmg){
      if(!G.wx)init(b);
      const m=G.wx;
      const counter=m.state==='wind'&&m.left<=14&&Math.abs(G.player.x-b.x)<105&&G.hitSrc!=='ghost';
      if(counter){
        m.parry=true;b.y=g;b.forcePose='flop';state('break',42);
        m.breakDir=b.dir;emit('reflect');emit('clang');
      }
      const open=m.state==='open'||m.state==='break';
      if(m.act.last&&m.phase===2&&open)m.cleared=1;
      const side=G.player.x<=b.x?1:-1;
      m.impacts.push({x:b.x-side*13,y:b.y-30,t:m.t,side,heavy:counter||dmg>=24});
      if(m.impacts.length>6)m.impacts.shift();
      m.recoil=side;m.recoilAt=m.t;
      emit('ridgeImpact',{strong:counter||dmg>=24});
      // 장비마다 남은 체력 한 칸을 방어한다. 갑옷이 깨지면 바로 반격 기회를 준다.
      
      const amount=Math.max(1,Math.ceil(dmg*(counter?2:open?1.25:.64)));
      const floor=m.index===13&&!m.round&&!open?1:m.floor;
      if(b.hp-amount<=floor&&!m.cracked){
        m.cracked=true;emit('reflect');
        if(m.state==='wind'&&m.left>14)m.left=14;
      }
      return Math.min(amount,Math.max(0,b.hp-floor));
    }
    function jump(i){
      const b=boss();if(!b||!ACTS[i])return;
      init(b);b.hp=Math.ceil(b.max*(14-i)/14);
      b.x=279;choose(b,i,false);G.player.invuln=45;
    }
    return {update,tick,takeHit,jump,locked:()=>false,lockedStep(){},filter:input=>input};
  }
  create.ACTS=ACTS;
  if(node)module.exports=create;else root.WILDS=create;
})(this);

