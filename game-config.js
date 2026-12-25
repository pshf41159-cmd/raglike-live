// 원화의 발 기준점은 (64,116). 손 좌표는 발 기준, 각도는 그려진 칸의 메타데이터다.
const ASSET_BASE_URL = './assets/';
// 아스트라의 규격표(asset_spec.json)와 망치 설계. 자르는 좌표와 피벗은 모두 이 수치를 쓴다.
const {ASSET_SPEC:SPEC,HEAVY_SPEC:HEAVY} = typeof module !== 'undefined' ? require('./asset-spec.js') : window;
const ASSET_MANIFEST = (() => {
  const actors={wilds:{}}, weapons={}, vfx={};
  const sheet=(path,size)=>({path:ASSET_BASE_URL+'sprites/'+path+'.png',sw:size,sh:size,cols:4,frames:8});
  function cut(name){
    const e=SPEC[name];
    return {path:ASSET_BASE_URL+name+'.png',sw:e.frameWidth,sh:e.frameHeight,cols:e.cols,frames:e.frames,
      fps:e.fps,loop:e.loop,anchorX:e.anchorX,anchorY:e.anchorY,groundOffsetY:e.groundOffsetY,
      weaponPivotX:e.weaponPivotX,weaponPivotY:e.weaponPivotY};
  }
  const handOf=cell=>({x:cell.hand[0],y:cell.hand[1]});
  // 손잡이를 원점으로 한 무기 윤곽. 한 줄 안의 빈 곳도 충돌에서 빠진다.
  function bladesOf(e,scale=1){
    const blades={};
    for(const [i,flat] of Object.entries(e.contour)){
      const spans=[];
      let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
      for(let n=0;n<flat.length;n+=3){
        const y=flat[n]*scale,l=flat[n+1]*scale,r=flat[n+2]*scale;
        spans.push([y,l,r]);
        left=Math.min(left,l);right=Math.max(right,r);
        top=Math.min(top,y);bottom=Math.max(bottom,y+1);
      }
      blades[i]={spans,left,right,top,bottom};
    }
    return blades;
  }
  const poses={
    // 초당 칸 수, 손잡이 x/y, 각도 칸, 앞 레이어 시작 칸
    idle:[10,[8,8,8,8,8,8,8,7],[-26,-27,-31,-34,-34,-31,-27,-23],'44444444',8],
    walk:[14,[8,8,5,8,6,7,9,10],[-29,-29,-29,-26,-27,-30,-31,-29],'44444444',8],
    windup:[12,[6,7,10,7,-4,-22,-25,-30],[-21,-23,-32,-37,-54,-57,-50,-44],'44322100',8],
    swing_active:[48,[-12,-12,8,13,13,12,13,12],[-53,-48,-30,-23,-18,-13,-9,-7],'00123444',3],
    recovery_groggy:[8,[8,8,7,5,8,8,8,9],[-14,-11,-6,-5,-5,-12,-17,-22],'44444444',5],
    hit:[24,[8,9,12,11,12,10,9,8],[-25,-27,-31,-34,-29,-27,-23,-23],'43322334',8],
    phase2_awaken:[6,[7,5,3,3,7,12,19,30],[-25,-19,-12,-6,-14,-24,-31,-37],'44444332',8],
    phase2_slash:[48,[-2,-14,8,15,20,13,3,-1],[-28,-23,-24,-26,-25,-24,-24,-25],'01234444',3],
    phase2_slam:[48,[8,12,20,24,30,20,16,16],[-20,-34,-44,-61,-55,-22,-9,-7],'00112344',4],
    joint_attack:[18,[7,8,8,9,25,28,26,12],[-22,-21,-18,-17,-19,-19,-20,-21],'22334444',3],
    dead:[9,[7,6,4,1,3,6,8,8],[-25,-22,-16,-10,-5,-5,-4,-4],'44444444',8]
  };
  const angles=[-135,-90,-45,-17,0,17,45,90];
  actors.sol={};
  for(const actor of ['rag','churang']) {
    const states=actors[actor]={};
    for(const [state,[fps,x,y,slots,front]] of Object.entries(poses)){
      const source=actor!=='wilds' && state.startsWith('phase2_') ?
        (state==='phase2_awaken'?'windup':'swing_active'):state;
      const attack=['phase2_slash','phase2_slam','swing_active','joint_attack'].includes(state);
      const onFrame=Array.from(slots,(slot,i)=>({
        anchor:{x:x[i],y:y[i],angle:angles[slot]},weaponFrame:+slot,z:i<front?'back':'front',
        tell:state==='windup', awaken:state==='phase2_awaken' && [2,4,6].includes(i),
        cue:state==='windup'?[0,4,6].indexOf(i):-1,
        smear:attack && i<6, slash:attack && i===0, active:attack && i>=(state==='phase2_slam'?5:3),
        impact:attack && i===(state==='phase2_slam'?6:5),
        release:state==='dead' && i>=2
      }));
      states[state]={...sheet(actor+'/'+source,128),fps,loop:state==='idle'||state==='walk',onFrame};
    }
  }
  // 기존 네 박자의 경계는 그대로 두고 각 박자 안에서 중간 그림으로 넘어간다.
  const hunterFrames={start:0,sweep:2,contact:4,impact:6,count:8,beats:4};
  const {start,sweep,contact,impact,count,beats}=hunterFrames;
  function attackFrame(age,duration){
    const beat=Math.min(beats-1,Math.floor(age*beats/duration));
    const first=Math.ceil(beat*duration/beats),end=Math.ceil((beat+1)*duration/beats);
    // 예비와 접촉은 길게, 스침은 한 틱, 마지막에는 눌린 자세 유지.
    const hold=beat*2===sweep?end-first-1:Math.ceil((end-first)*(beat*2===impact ? .55 : .62));
    return beat*2+Number(age>=Math.min(end-1,first+hold) && end-first>1);
  }
  // 설원 무기고. 손, 무기 칸, 앞뒤 순서는 규격표에서 읽는다.
  const strikes=['swing_active','phase2_slam','phase2_slash','joint_attack'];
  for(const state of ['idle','walk','windup','swing_active','recovery_groggy','hit','phase2_awaken','phase2_slash','phase2_slam','joint_attack','dead']){
    const attack=strikes.includes(state),{cells}=SPEC['hunter_'+state];
    const onFrame=cells.map((cell,i)=>({
      anchor:handOf(cell),weaponFrame:0,z:'back',
      tell:state==='windup',cue:state==='windup'?[start,contact,impact].indexOf(i):-1,
      awaken:state==='phase2_awaken' && ({[sweep]:'charge',[contact]:'pulse',[impact]:'burst'})[i],
      release:state==='dead' && i>=sweep,
      slash:attack && i===sweep,smear:attack && i>=sweep && i<impact,
      active:attack && i>=(state==='phase2_slam'?impact:contact),impact:attack && i===impact
    }));
    actors.wilds[state]={...cut('hunter_'+state),frameAt:attack?attackFrame:null,onFrame,
      activeFrames:attack?[state==='phase2_slam'?impact:contact,count-1]:null};
  }
  // 무기를 맞부딪쳐 튕기는 몸. 무기 칸은 맞았을 때(hit)의 순서를 쓴다.
  actors.wilds.clash={...cut('hunter_clash'),frameAt:null,activeFrames:null,
    onFrame:SPEC.hunter_clash.cells.map(cell=>({...actors.wilds.hit.onFrame[0],anchor:handOf(cell),z:'front'}))};
  // 힘겨루기로 버티는 몸과 져서 멍해진 몸. 멍한 몸은 무너진 뒤 숨 쉬는 다섯 칸만 되풀이한다.
  const bodyOf=(id,spare)=>SPEC['hunter_'+id]?'hunter_'+id:spare;
  const still=cell=>({...actors.wilds.hit.onFrame[0],anchor:handOf(cell),z:'front'});
  const grit=bodyOf('grit','hunter_joint_attack'),daze=bodyOf('dazed','hunter_recovery_groggy');
  actors.wilds.grit={...cut(grit),fps:9,loop:true,frameAt:null,activeFrames:null,onFrame:SPEC[grit].cells.map((c,i)=>({...still(c),cell:i}))};
  actors.wilds.dazed={...cut(daze),fps:9,frames:23,loop:false,frameAt:null,activeFrames:null,
    onFrame:Array.from({length:23},(_,i)=>{ const cell=i<4?i:4+(i-4)%4; return {...still(SPEC[daze].cells[cell]),cell,release:daze==='hunter_dazed'}; })};
  const bodyTracks={};
  for(const id of ['greatsword','dual-blades','bow','sword-shield','horn','lance','light-bowgun','switch-axe',
    'glaive','gunlance','longsword','charge-blade','heavy-bowgun','hammer']){
    const name=id.replace(/-/g,'_'),e=SPEC['hunter_weapon_'+name],use=SPEC['hunter_use_'+name];
    const ranged=['bow','light-bowgun','heavy-bowgun'].includes(id);
    const grip=[e.weaponPivotX,e.weaponPivotY];
    const w=weapons[id]={...cut('hunter_weapon_'+name),length:e.length,width:e.width,
      grips:e.cells.map(()=>grip),tips:e.cells.map(({tip})=>[grip[0]+tip[0],grip[1]+tip[1]]),
      blades:bladesOf(e),track:{}};
    const trackOf=(play,anchorAt)=>play.map(([weaponFrame,z],i)=>
      ({weaponFrame,z,anchor:{...anchorAt(i),angle:e.cells[weaponFrame].angle}}));
    for(const [state,body] of Object.entries(actors.wilds))
      w.track[state]=trackOf(e.play[state]||(state==='grit'?[2,2,2,2,2,2,2,2]:[3,3,2,1,1,2,3,3]).map(cell=>[cell,'front']),i=>ranged && state==='windup'?
        // 쏘는 무기는 예고 때 앞손으로 겨눈다.
        {x:[19,24,28,29,31,30,29,30][i],y:[-28,-33,-43,-47,-58,-60,-64,-65][i]}:body.onFrame[i].anchor);
    w.use=trackOf(e.play['use_'+name],i=>handOf(use.cells[i]));
    w.onFrame=w.grips.map((g,i)=>({grip:g,tip:w.tips[i],blade:w.blades[i]||null}));
    bodyTracks[id]={...cut('hunter_use_'+name),frameAt:attackFrame,
      onFrame:use.cells.map((cell,i)=>({anchor:handOf(cell),contactHand:handOf(use.cells[i-i%2])}))};
  }
  for(const id of ['frost','crest','duet','chord'])
    vfx[id]={...sheet('hunter-vfx/'+id,320),frames:4,fps:id==='duet'?12:16,loop:false};
  // 초원과 폭우의 네 겹 원화. 접지점은 패킹한 칸의 아래쪽 82% 위치다.
  for(const phase of ['meadow','squall']){
    for(const [layer,fps] of Object.entries({arc:24,ground:16,tell:6,flash:30})){
      const id=phase+'-'+layer;
      vfx[id]={...sheet('hunter-vfx/'+id,320),frames:4,fps,loop:false};
    }
  }
  for(const id of ['bow','light-bowgun','heavy-bowgun','unison'])
    vfx[id]={...sheet('hunter-vfx/'+id,320),frames:4,fps:id==='unison'?14:20,loop:false};

  for(const key of ['arc','tell','impact','flash','storm','charge','rift','burst','pulse','smear'])
    vfx[key]={...sheet('vfx/'+key,320),fps:30,loop:false};
  // 강탈한 뇌각추는 보스의 원화와 크기를 공유하고 라그 손 위치만 바꾼다.
  const maul=actors.maul={};
  function gripTrack(state,file,x,y,slots,front,order='01234567'){
    const base=actors.rag[state];
    maul[state]={...base,...sheet('rag/maul-'+file,128),
      onFrame:Array.from(order,(n,i)=>({...base.onFrame[i],cell:+n,
        anchor:{x:x[n],y:y[n],angle:angles[slots[i]]},weaponFrame:+slots[i],
        z:i<front?'back':'front'}))};
  }
  const sx=[-10,-10,19,19,9,4,2,-4],sy=[-31,-47,-42,-23,-16,-10,-3,-4];
  gripTrack('idle','idle',[8,8,8,8,9,9,9,8],[-15,-16,-17,-16,-14,-13,-14,-15],'33333333',8);
  gripTrack('walk','walk',[10,10,11,11,10,10,11,11],[-18,-16,-18,-19,-18,-16,-18,-19],'33333333',8);
  gripTrack('windup','windup',[9,10,10,12,9,-10,-14,-16],[-15,-18,-24,-31,-47,-45,-38,-29],'33322100',8);
  gripTrack('swing_active','swing',sx,sy,'01234444',3);
  // 손잡이 좌표는 원화 발 기준. 앞뒤 전환과 접촉은 아래 칸에서 함께 바뀐다.
  function ragTrack(state,fps,x,y,slots,front=8) {
    const base=actors.rag[state]||actors.rag.idle;
    maul[state]={...sheet('rag/'+state,128),fps,loop:false,
      onFrame:Array.from(slots,(slot,i)=>({...base.onFrame[i],cell:i,
        anchor:{x:x[i],y:y[i],angle:angles[slot]},weaponFrame:+slot,z:i<front?'back':'front'}))};
  }
  ragTrack('jump',18,[11,10,8,9,10,10,9,10],[-16,-21,-15,-14,-18,-18,-19,-14],'33222333');
  ragTrack('dash',48,[8,7,10,15,14,9,8,6],[-15,-17,-12,-15,-16,-13,-15,-14],'30000023');
  ragTrack('crouch',52,[5,6,4,2,2,1,1,1],[-23,-19,-16,-12,-9,-6,-3,-3],'44444444');
  ragTrack('hit',40,[8,8,11,5,-14,6,8,7],[-20,-14,-22,-21,-17,-18,-19,-19],'43210123');
  ragTrack('dead',20,[10,9,9,7,9,11,12,12],[-22,-16,-6,-2,-2,-2,-2,-2],'33444444');
  ragTrack('joint_attack',30,[8,13,15,9,6,15,19,18],[-17,-24,-33,-46,-49,-36,-26,-21],'32100234',5);
  ragTrack('phase2_awaken',16,[4,5,5,6,8,10,6,2],[-4,-8,-13,-18,-21,-29,-42,-51],'44332211');
  ragTrack('phase2_slash',40,[10,10,14,14,-14,-4,15,19],[-19,-21,-25,-26,-26,-21,-19,-20],'32100034',6);
  ragTrack('phase2_slam',36,[9,11,11,6,15,12,6,1],[-18,-23,-34,-46,-33,-16,-5,-3],'32112344',4);
  ragTrack('air_slam',36,[11,16,19,12,17,13,4,2],[-17,-22,-34,-36,-31,-12,-4,-4],'32101234',5);
  ragTrack('recovery_groggy',22,[5,4,3,4,4,3,3,2],[-3,-4,-6,-10,-12,-15,-19,-21],'44444433');
  maul.walk.fps=20; // 빨라진 걸음에 맞춰 발을 바꾸는 속도도 올린다.
  for(const [name,track] of Object.entries(maul)){
    const contact={swing_active:3,phase2_slash:6,phase2_slam:5,joint_attack:6,air_slam:5}[name];
    track.contact=contact;
    track.onFrame.forEach((e,i)=>{
      e.active=i>=contact;
      e.tell=e.tell || i<contact-1;
      e.slash=i===contact-1;
      e.impact=i===contact;
      e.ground=i>=contact && e.weaponFrame===4 && (i===contact || track.onFrame[i-1].weaponFrame!==4);
      e.smear=i>=contact-2 && i<=contact+1;
    });
    actors.rag[name]=track;
  }
  // 솔의 몸, 피리 칸, 앞뒤 순서와 타격 칸.
  for(const state of ['idle','walk','windup','swing_active','recovery_groggy','hit','phase2_awaken','phase2_slash','phase2_slam','joint_attack','dead']){
    const strike=['swing_active','phase2_slash','phase2_slam'].includes(state);
    actors.sol[state]={...cut('sol_'+state),onFrame:SPEC['sol_'+state].cells.map((cell,i)=>({
      cell:i,weaponFrame:cell.horn??0,z:cell.z,anchor:handOf(cell),strike:cell.strike,
      smear:strike && i>=sweep && i<impact,tell:state==='windup',cue:i%2?-1:i/2,
      release:cell.horn==null || state==='dead' && i>=contact}))};
  }
  for(const id of ['churang']){
    const group=actors[id];
    for(const [key,track] of Object.entries(group)){
      const move=({phase2_awaken:'windup',phase2_slash:'swing_active',phase2_slam:'swing_active',
        joint_attack:'swing_active',hit:'hit',dead:'dead'})[key]||key;
      const file=move+'-troop';
      Object.assign(track,sheet(id+'/'+file,128));
      track.onFrame.forEach((e,i)=>{
        e.cell=i;
        e.strike=key==='swing_active' && i===0;
        if(key==='swing_active'){
          e.impact=e.strike;
          e.active=true;
        }
        e.anchor={x:move==='swing_active'?[8,9,11,14,16,15,12,9][i]:9,
          y:move==='windup'?-10+i:move==='dead'?-10+Math.min(i,6):-10,angle:0};
        e.weaponFrame=key==='swing_active'?Math.min(7,4+i):key==='windup'?Math.floor(i/2):
          key==='recovery_groggy'?7-i:0;
        e.z='front';
      });
    }
  }
  vfx.resonance={...sheet('vfx/resonance',320),fps:30,loop:false};
  // 8종 망치의 칸 크기와 자루 중심. 뇌각추는 보스의 256칸 그대로 쓴다.
  const hammerMasks={"rag-bastion":{"3":"22575823565d24565f2557642657642757632857622957602a575a2b575a2c575a2c62642d545c2d60652e535d2e5f662f4d66304c67314b67324b67334b67344b67354b67364b66374c67384c67394c673a4b673b4a673c48683d43443d46683e42683f4169404069413e69423b6a43376b44346b45316b462d4a464d6b472a4747506b48263d48434648516a49233a49506a4a1a1e4a20364a50694b19334b50694c17304c51684d152d4d52674e13294e53634f13264f545f50122350575a51122052122053121f54131a55141a561618","4":"25515326505527505a28515c2951602a51602b515f2c515e2d51562d595c2e50562f4a4e2f50572f5a5e3045623144633244643344643444643544643644643744643844633945633a46623b46613c46613d1d203d22243d40423d44613e1b293e2d393e3e613f1961401861411761421761431761441861451a25452d36453e61461c204645614746624846634945634a45644b45644c45634d45634e46634f4762504761514860524a5e"},"rag-blade":{"3":"24666a25666b26666c27676d28686e29676e2a666f2b5f6f2c5a6f2d566e2e546e2f536d30536c31526d32526d33526e34536e35536e36546e37556f3855703955703a53703b526f3c506f3d4c703e4b703f4a70404870414470424171433e72443b7345385345567446344f465974473247474d4e475974482f44485974492b414959744a293d4a59734b213b4b59724c20384c59724d1e354d5a674d6c714e1c324e5b634e6c704f1b2f4f6d6f501a2b511a29521a27531a27541a26551a22561b21571d20","4":"2864672965692a656a2b666b2c666c2d656c2e556d2f536d30526d31526d32516c33516c34506b35506a36506a37516b38526b39526b3a516b3b506b3c4f6c3d22273d484b3d4e6c3e20293e2f6c3f1f6c401d6c411d6c421c6c431c6c441c6c451c2945303945476c461b2746506c471a2147516c481a2148526c491a2149526c4a1a214a526d4b19214b526e4c19214c526e4d19214d526e4e1a214e526d4f1b204f526d501d1f50536d51546c52556c53656b546569556567"},"rag-ember":{"3":"1a555b1b545c1c575d1d585e1e595f1f595f205a60206465215254215a60216365225254225a6122646523596124566125566125676926556026636426686a27546027626427686b284f5028546428686c294f5129546429686c2a4f642a686c2b4e632b676c2c4c632c656c2d4a6b2e496b2f486a2f6d6e30476a306d6e31476a316c6e32466d33466c34466a354669364768366c6d374868376b6c38496c39476c3a466b3b456a3c42693d41673e40663f3d66403a66413767423467433168442e68452b46454a6846283e464c6847202347253b474d68481e38484d67491c35494d674a19324a4c664b182f4b4d654c172c4c4d654d17284d4d644e16264e4e634f16254f4f6250162550505f51162451525b52171f52545653181e541a1c","4":"215d5e225b60235a6124595a245d62255e63265e63275e64285d64295457295c642a53572a5c632b53572b5b632b67682c52632c67682d51632d67692e51632e67692f4d632f6669304b6330666931496331656932486232646933486934476935476a36476a37476a3847693948693a1d203a47683b1b223b46673c1a283c42653d19293d40643e19643f1868401867411866421866431963441a2a44303b443f62451a28454263461c22464563471e1f4746634847634948634a48634b48634c48634d48634e48634f4862504962514a61524a60534b60544c5f554d5d564e52"},"rag-frost":{"3":"21595c22585c23575c24565c25555c26545c27535b28525b29515b295f612a51612b51602b66672c51602c64692d4e602d64682e4d5f2e63682f4b5f2f6367304a5f306466314a5f324961334864336a6c34486c35486c36486b37486a38486a3947693a47683b43683c41673d3e6c3e3d6d3f3c663f686c403a6640696b413767423468433069442d6a452a6b46274346486c47243a47486c48213648486c491a1b491e3449486d4a18314a486c4b152e4b49634c142a4c4a504c53644d13264d4b504d55644e13234e4c504e57654f13204f4d504f596550131e504e50505d6651131d514f50515f6652141a526366531519","4":"25585a26565a27545a28535a29535a2a535a2a5f612b525a2b5e612c52592c5d612d52592d5d602e52572e5d5f2f46482f5056304649304f55305c5f31464b314e54315a5f32465f32636833465f33626834465f3461683546673646673748663848643948633a47643b1c203b40433b46663c1a253c3f683d19273d30313d3e693e18693f1869401868411867421866431865441927442e37443f66451a25454067461c204641434646684746694844684943634a43634b43644c42644d42644e43644f486550485c505f6551485d51626552485d53485e54485754595e554850555456555b5e56494f565556565c5d574a4e584a4d594b4c"},"rag-gong":{"3":"2558612655632753652852672951682a50692b4f6a2c4f6a2d4e6b2e4e6c2f4d6c304d6d314c6e324c6f334c6f344c6f354c70364c70374c70384b70394a703a496f3b466f3c456f3d446f3e426b3e6d703f3f6a3f6d71403c69406c72413869416c72423568426c73433169436c73442e4b444e4f445169446c73452b4245474b455364456669456b7346222446283f465663466769466b7347213c475962476769476b72482039486062486672491d36495f6249666a496c714a1b334a5e634a656a4a6d6e4b1b2f4b5d634b656a4c1a2c4c5c6b4d1a294d5c6b4e1a284e5b6b4f1a274f5b6b501a26505a6b511b21515b6a521c20525b69535d61536368","4":"2d565c2e535f2f5161305062314f64324e65334d65344c66354c67364b67374a68384a68394a683a49693b46693c1f273c45693d1e293d303b3d436a3e1d6b3f1c6b401c6b411c6b421c6b431d6b441e2844303a44456c451f2645466c464b6b474c6b484d6648686c494e6549686c4a4e644a676c4b4f634b676c4c51634c676d4d53634d666d4e555e4e60634e666d4f585c4f60634f656d50585c50606350656c51585c51606351656c52575c52606352666c53565c535f6353676a54545c545f6355535c555e6356535b565e6457535b575d645853645954645a56585a5b635b5c635c5d625d5e61"},"rag-reed":{"3":"21565a22555b23545c24535d25535d26535d27545c28545c29555b295f632a565a2a5e642b5e652c5e652d5e652e54572e5e642f505a2f5f63304d5c306162314c5e324a5f334a603449613548623648633747633847643948653a47653b46663c45673d44673e43683f4068403f68413e69423d69433a6a44386a453469463169472e69482b6849283e494145494b674a20214a253a4a51664b1e374b52654c1a344c4e504c53644d18314d4d524d54644e172e4e4c524e57614f172b4f4b534f5b5f501628504b53511625514b53521624524c52531623534d5154171e544e5055181e56191c","4":"25575a26555c27555d28545d29545d2a545d2b545d2c555c2d555c2e565b2e61652f6066305258306067314748314f5a315f6732464a324d5c325f6733465d335f673447673547663648653748603848613948613a47623b47623c41633d1e263d40633e1d633f1c64401b64411b64421b64431b64441c64451c28453039454065461e234641654746654847654947654a48644b49644c4a644d4a634e49634f486250476151466052464e52505f53464e53525d54464e54555b55474d56484c"},"rag-storm":{"3":"285054285e60294f55295d612a4e572a5e632b4e5b2b60642c4d5d2c61652d4c672e4b622e64682f4b622f6568304a62306568314a6832496733486734486835486b36486436666c37496437686c384a6438696c394a6439696c3a49653a686b3b486a3c47693d45693e43693f3f69403d69413c6b423a6c43366c44336c45306c462c6b472943474c6a48263c483f4148506a4923394950694a1a354a50684b19324b50684c162f4c4f674d142c4d50664e14284e50634f13254f526350132250566251132051596152131f525c6053141d54151a551718","4":"2d51542e50552e595a2f4f562f595c304e61314d62324c61334a603445463449603543613644623744623845623946633a46653b45663c1f223c44663d1e263d41653e1d293e2f3a3e3d643f1c63401b62411a62421a62431b62441c62451d27452f38454062461e26464262471f224746634846634946644a46634b46624c45614d45604e485f4f4a5d504b5a514f5a525159535259545258555357565456"},"rag-wilds":{"3":"1e5d611f5b63205a65215a66225c67235e68245f6825606926555726606927505127545827606a284f5828606a294b58295f6a2a4a6a2b4a6a2c4a6a2d4b692e4b692f4868304767314766324765334865344966354b66364a663749673846683942693a416a3b40693c3f683d3e663e3b663f3766403567413167422e67432b47434d6744283e444247444f6745253b454445455067461c1d462238465067471a35474f66481932484f5d48606449162f494e5d4a142e4a4e5e4b142e4b4e5e4c13254c2b2d4c4e5e4d13224d4e5e4e13214e4e5e4f13204f4e534f565e50131f504f5250565e51141b514f5151565e52141a524f5052575e53161853575d54575d55585d56585c57585b58585a595859","4":"26555c27545e28545f294d4f2955612a4c502a53552a59612b4c552b5a622c47482c4c562c5a622d47562d5a632e46632f476430466431456432446433446334456335486236476237456138446039435f3a44603b45603b62633c1b1e3c22243c3f433c45643d19263d2e323d3e643e18633f1764401765411766421766431865441927442d37443e62451a1f452225453f434548614649614749614848614947614a47604b475f4c4a5e4d4b5c4e4b5d4f4a5e504a5e514a5e524a5c534a5a544a5a55495b56494d564f5b574f5b584f5b5951585a52575b53575c53565d5456"}};
  const hammers={};
  for(const id of 'blade reed storm bastion gong ember frost wilds'.split(' ')){
    hammers[id]={...sheet('weapons/rag-'+id,128),
      grips:[[82,82],[64,92],[44,84],[35,73],[39,65],[41,57],[45,43],[64,34]],
      tips:[[31,31],[64,18],[96,31],[103,52],[104,65],[103,76],[96,96],[64,111]]};
  }
  // 설계의 크기 배율은 그림, 손잡이, 끝점, 충돌 윤곽에 똑같이 한 번만 곱한다.
  // 일반 망치도 보스와 똑같이 손잡이 기준으로 원화의 유효 행을 읽는다.
  for(const [id,tool] of Object.entries(hammers)){
    tool.blades={};
    for(const i of [3,4]){
      const data=hammerMasks['rag-'+id][i],[gx,gy]=tool.grips[i],spans=[];
      for(let k=0;k<data.length;k+=6){
        const y=parseInt(data.slice(k,k+2),16)-gy;
        const l=parseInt(data.slice(k+2,k+4),16)-gx;
        const r=parseInt(data.slice(k+4,k+6),16)+1-gx;
        if(r>0) spans.push([y,Math.max(0,l),r]);
      }
      tool.blades[i]={spans};
    }
    const scale=HEAVY.scale[id],zoom=xy=>xy.map(n=>n*scale);
    Object.assign(tool,{length:HEAVY.length[id],size:tool.sw*scale,grips:tool.grips.map(zoom),tips:tool.tips.map(zoom)});
    for(const blade of Object.values(tool.blades)) blade.spans=blade.spans.map(zoom);
  }
  // 강탈한 뇌각추는 라그 손에 맞춘 전용 그림을 쓴다. 보스의 해머는 그대로 둔다.
  const taken=SPEC.rag_maul,hold=[taken.weaponPivotX,taken.weaponPivotY];
  hammers.maul={...cut('rag_maul'),length:taken.length,size:taken.frameWidth,grips:taken.cells.map(()=>hold),
    tips:taken.cells.map(({tip})=>[hold[0]+tip[0],hold[1]+tip[1]]),blades:bladesOf(taken)};
  // 들어 올리고, 넘기고, 찍고, 눌러앉고, 되찾는 열두 칸. 시간은 HEAVY.swing의 ticks가 정한다.
  const heavy={...cut('rag_heavy_swing'),contact:7,activeFrames:[7,7],
    onFrame:SPEC.rag_heavy_swing.cells.map((cell,i)=>({cell:i,anchor:{...handOf(cell),angle:cell.angle},
      weaponFrame:cell.hammer,z:cell.z,tell:false,awaken:false,cue:-1,release:false,
      slash:i===5,smear:i===5||i===6,active:i===7,impact:i===7,ground:i===7}))};
  actors.rag.overhead=heavy; maul.overhead=heavy;
  // 라그의 전신 동작 여섯 장. 망치 칸은 손을 따라 한 방향으로만 넘어가게 정한다.
  const swingFrame=(cell,i)=>({slash:i===5,smear:i===5||i===6,active:i===7,impact:i===7,ground:false});
  const ragMotion=(file,slots,mark)=>({...cut('rag_'+file),
    onFrame:SPEC['rag_'+file].cells.map((cell,i)=>({cell:i,anchor:{...handOf(cell),angle:angles[slots[i]]},
      weaponFrame:+slots[i],z:cell.z,tell:false,awaken:false,cue:-1,release:false,
      slash:false,smear:false,active:false,impact:false,ground:false,...mark?.(cell,i)}))});
  const strike={contact:7,activeFrames:[7,7]};
  const motions={
    heavy:{...ragMotion('slam','321102343433',(cell,i)=>({...swingFrame(cell,i),ground:i===7})),...strike},
    whirl:{...ragMotion('whirl','000001344443',swingFrame),...strike},
    lunge:{...ragMotion('lunge','321002344443',swingFrame),...strike},
    walk:{...ragMotion('run','00000000'),fps:21},
    clash:ragMotion('clash','33211233'),
    grit:{...ragMotion(SPEC.rag_grit?'grit':'clash','22222222'),fps:SPEC.rag_grit?9:1,loop:true},
    jump:ragMotion('leap','32122234'),
    // 웅크린 칸은 건너뛰고 땅을 스치는 칸을 가장 오래 보여 준다.
    dash:{...ragMotion('dodge','30003333'),frameAt:(age,time)=>[1,2,3,3,3,3,4,4,5,6][Math.min(9,Math.floor(10*age/time))]}
  };
  for(const [name,old] of [['walk','stride'],['jump','hop'],['dash','slide']]) actors.rag[old]=maul[old]=maul[name];
  for(const [name,track] of Object.entries(motions)) actors.rag[name]=maul[name]=track;
  for(const id of ['arc','flash','ground']) vfx['rag-'+id]=cut('vfx_rag_'+id);
  for(const id of ['clash','read']) vfx[id]=cut('vfx_'+id);
  if(SPEC.vfx_footmark) vfx.footmark={...cut('vfx_footmark'),fps:11}; // 예고가 끝날 때까지 남는 속도
  // 새로 그린 장면 시트와 부적. 모두 있을 때만 장면을 튼다.
  const film={};
  for(const [id,name] of [['in','hunter_film_in'],['duel','hunter_film_duel'],['blade','hunter_film_blade'],
    ['save','sol_film_save'],['play','sol_film_play'],['rag','rag_film'],['grass','prop_grass'],['burst','vfx_filmburst']])
    if(SPEC[name]) film[id]=cut(name);
  if(film.rag) film.rag.cells=SPEC.rag_film.cells;
  Object.defineProperty(film,'ready',{value:Object.keys(film).length===8});
  // 등장 장면용으로 두 배 크게 그린 그림. k는 화면에 놓을 배율이다. 라그는 망치 없이 그려져 있고 손잡이 자리만 적는다.
  // 0 올려다봄 1 맞바람 2 납작 3 빼꼼 4 무표정 5 갸웃 6 물벼락 7 털기 8 눈부심 9 하품 10 재채기 11 툭 12 뒤로 피함 13 밀려남 14 망치 내림 15 전투
  if(film.in) film.in={...film.in,path:ASSET_BASE_URL+'ch/gate/boss_in.webp',sw:768,sh:576,groundOffsetY:40,k:.5};
  film.scene={path:ASSET_BASE_URL+'film/rag_scene.png',sw:256,sh:256,cols:4,frames:16,fps:60,anchorX:.5,anchorY:1,groundOffsetY:24,k:.5,cells:[
      {hand:[2,-12.5],hammer:2,z:'front'},{hand:[4,-12],hammer:1,z:'front'},{hand:[12,-3],hammer:3,z:'front'},{hand:[12,-3],hammer:3,z:'front'},
      {hand:[2,-11],hammer:3,z:'front'},{hand:[3.5,-13],hammer:3,z:'front'},{hand:[3,-11],hammer:3,z:'front'},{hand:[3.5,-12.5],hammer:2,z:'front'},
      {hand:[2.5,-13.5],hammer:3,z:'front'},{hand:[3,-13.5],hammer:3,z:'front'},{hand:[5,-14.5],hammer:2,z:'front'},{hand:[-2,-13.5],hammer:3,z:'front'},
      {hand:[6,-18.5],hammer:1,z:'front'},{hand:[4.5,-12],hammer:1,z:'front'},{hand:[11,-26.5],hammer:0,z:'back'},{hand:[19.5,-16],hammer:3,z:'front'}]};
  const claw={};
  if(SPEC.item_claw) claw.item=cut('item_claw');
  if(SPEC.item_clawtied) claw.tied=cut('item_clawtied');
  if(SPEC.vfx_crit) vfx.crit={...cut('vfx_crit'),fps:20};
  vfx.clash.fps=24; // 정지가 풀린 뒤 조각과 연기가 흩어지는 속도
  const shadow=cut('shadow_soft');
  const gear={};
  gear.sol={...cut('sol_horn'),length:SPEC.sol_horn.length};
  for(const id of ['guard','shieldy','bow','runner','noter','carrier']) gear[id]={...sheet('weapons/gear-'+id,128),
    size:{bow:34,runner:32,noter:40,carrier:44}[id]||24};
  return {actors,weapons,vfx,bodyTracks,hammers,gear,shadow,hunterFrames,film,claw};
})();

// 틱 사이에 건너간 프레임도 순서대로 발행한다. DOM과 그림 로딩에 의존하지 않는다.
function spriteTick(owner,actor,state,age,duration,emit,sequence=state) {
  const def=ASSET_MANIFEST.actors[actor][state],last=owner.sprite;
  const fps=duration?60*def.frames/duration:def.fps;
  const tick=Math.max(0,duration && def.frameAt?def.frameAt(age,duration):
    Math.floor(duration?age*def.frames/duration:age*fps/60));
  const cursor=def.loop?tick:Math.min(def.frames-1,tick);
  let start=last && last.actor===actor && last.state===state && last.sequence===sequence && last.age<=age?last.cursor+1:0;
  for(;start<=cursor;start++){
    const frame=start%def.frames;
    owner.sprite={actor,state,sequence,age,cursor:start,frame,fps,...def.onFrame[frame]};
    if(emit) emit(owner.sprite);
  }
  return owner.sprite;
}
function spriteRect(sheet,frame) {
  const {sw,sh,cols}=sheet;
  return {sx:frame%cols*sw,sy:Math.floor(frame/cols)*sh,sw,sh};
}
// 소리 열 가지. 파일이 있으면 파일을 쓰고, 없을 때만 합성음을 쓴다.
const SFX_MANIFEST = {
  windup:{file:ASSET_BASE_URL+'sfx_windup.wav',volume:0.56,pitch:0.03,cooldownMs:160},
  swing_heavy:{file:ASSET_BASE_URL+'sfx_swing_heavy.wav',volume:0.79,pitch:0.045,cooldownMs:120},
  hit_light:{file:ASSET_BASE_URL+'sfx_hit_light.wav',volume:0.54,pitch:0.085,cooldownMs:48},
  hit_heavy:{file:ASSET_BASE_URL+'sfx_hit_heavy.wav',volume:0.88,pitch:0.05,cooldownMs:96},
  ground_slam:{file:ASSET_BASE_URL+'sfx_ground_slam.wav',volume:0.91,pitch:0.035,cooldownMs:190},
  phase2_awaken:{file:ASSET_BASE_URL+'sfx_phase2_awaken.wav',volume:0.84,pitch:0.012,cooldownMs:1600},
  groggy:{file:ASSET_BASE_URL+'sfx_groggy.wav',volume:0.63,pitch:0.04,cooldownMs:410},
  joint_attack:{file:ASSET_BASE_URL+'sfx_joint_attack.wav',volume:0.81,pitch:0.025,cooldownMs:290},
  dodge:{file:ASSET_BASE_URL+'sfx_dodge.wav',volume:0.48,pitch:0.075,cooldownMs:105},
  weapon_swap:{file:ASSET_BASE_URL+'sfx_weapon_swap.wav',volume:0.58,pitch:0.046,cooldownMs:135},
  // 라그의 망치: 들기, 넘기기, 첫 접촉, 되찾기
  rag_lift:{file:HEAVY.sound.lift.file,volume:0.5,pitch:0.04,cooldownMs:120},
  rag_wind:{file:HEAVY.sound.wind.file,volume:0.7,pitch:0.04,cooldownMs:120},
  rag_contact:{file:HEAVY.sound.contact.file,volume:0.9,pitch:0.04,cooldownMs:90},
  rag_drag:{file:HEAVY.sound.drag.file,volume:0.44,pitch:0.05,cooldownMs:150},
  clash_hit:{file:ASSET_BASE_URL+'sfx_clash_hit.wav',volume:0.95,pitch:0.05,cooldownMs:80},
  clash_win:{file:ASSET_BASE_URL+'sfx_clash_win.wav',volume:0.9,pitch:0.02,cooldownMs:300},
  read_clash:{file:ASSET_BASE_URL+'sfx_read_clash.wav',volume:0.6,pitch:0.02,cooldownMs:120},
  read_avoid:{file:ASSET_BASE_URL+'sfx_read_avoid.wav',volume:0.6,pitch:0.02,cooldownMs:120},
  grit_push:{file:ASSET_BASE_URL+'sfx_grit_push.wav',volume:0.7,pitch:0.05,cooldownMs:200},
  grit_win:{file:ASSET_BASE_URL+'sfx_grit_win.wav',volume:0.95,pitch:0.02,cooldownMs:300},
  film_rustle:{file:ASSET_BASE_URL+'sfx_film_rustle.wav',volume:0.7,pitch:0.05,cooldownMs:200},
  film_draw:{file:ASSET_BASE_URL+'sfx_film_draw.wav',volume:0.85,pitch:0.02,cooldownMs:300},
  film_slam:{file:ASSET_BASE_URL+'sfx_film_slam.wav',volume:1,pitch:0.02,cooldownMs:400},
  film_drum:{file:ASSET_BASE_URL+'sfx_film_drum.wav',volume:0.9,pitch:0.01,cooldownMs:400},
  horn_low:{file:ASSET_BASE_URL+'sfx_horn_low.wav',volume:0.8,pitch:0.02,cooldownMs:200},
  horn_toot:{file:ASSET_BASE_URL+'sfx_horn_toot.wav',volume:0.7,pitch:0.02,cooldownMs:200},
  crit:{file:ASSET_BASE_URL+'sfx_crit.wav',volume:1,pitch:0.05,cooldownMs:60},
  loot_drop:{file:ASSET_BASE_URL+'sfx_loot_drop.wav',volume:0.7,pitch:0.04,cooldownMs:100},
  loot_land:{file:ASSET_BASE_URL+'sfx_loot_land.wav',volume:0.7,pitch:0.06,cooldownMs:100},
  loot_take:{file:ASSET_BASE_URL+'sfx_loot_take.wav',volume:0.8,pitch:0.03,cooldownMs:100},
  note:{file:ASSET_BASE_URL+'sfx_note.wav',volume:0.6,pitch:0.04,cooldownMs:120},
  notify:{file:ASSET_BASE_URL+'sfx_notify.wav',volume:0.7,pitch:0.01,cooldownMs:300}
};
// 내려찍기의 시간(초). 들기는 짧게, 낙하는 순식간에, 무게는 히트스톱으로만 낸다.
const SLAM = {windup:[.17,.215],drop:[.067,.084],contact:.05,sink:.05,hitstop:[.067,.084],recovery:[.22,.29],chain:.017};
// 망치마다의 무게 차이는 설계표의 순서를 그대로 두고 위 범위 안으로만 옮긴다.
function snapRow(row) {
  const tick=s=>Math.round(s*60),unit=(v,a,b)=>Math.max(0,Math.min(1,(v-a)/(b-a)));
  const pick=([a,b],k)=>tick(a+(b-a)*k);
  const lift=pick(SLAM.windup,unit(row.lift,9,18)),fall=pick(SLAM.drop,unit(row.fall,6,10));
  const active=tick(SLAM.contact),sink=tick(SLAM.sink);
  const recover=pick(SLAM.recovery,unit(row.sink+row.recover,12,22))-sink;
  // 들기 다섯 칸, 낙하 두 칸, 접촉 한 칸, 눌림 두 칸, 되찾기 두 칸. 정점에서 가장 오래 멈춘다.
  const ticks=[1,2,2,2,lift-7,Math.floor(fall/2),Math.ceil(fall/2),active,1,sink-1,Math.ceil(recover/2),Math.floor(recover/2)];
  return {...row,lift,fall,active,sink,recover,ticks,frameDurations:ticks.map(n=>n/60),
    chainAt:lift+fall+active+sink+tick(SLAM.chain),hitstop:pick(SLAM.hitstop,unit(row.hitstop,4,7))};
}
const snapSwing=table=>Object.fromEntries(Object.entries(table).map(([id,rows])=>
  [id,id==='skills'?rows:Array.isArray(rows)?rows.map(snapRow):snapRow(rows)]));
const GAME_CONFIG = {
  slam:SLAM,
  DEBUG_MODE:false, // 직접 true로 바꾸면 히트박스와 피벗이 보인다.
  // 가상 화면 1280x720. 규칙과 그림의 좌표 한 칸(unit)은 가상 화면의 2px이고 바닥은 높이의 86.7%다.
  view:{width:1280,height:720,unit:2,groundY:624,maxScale:1.5},
  engine:{
    maxDt:.05,          // 한 화면에서 흐를 수 있는 최대 시간(초)
    preloadMs:20000,    // 핵심 시트를 기다리는 최대 시간(ms). 온라인에서는 받는 데 몇 초 걸린다
    inputLockMs:600,    // 각성, 클리어, 계약, 사망 직후 입력 보호(ms)
    maxFx:72, maxNumbers:12, maxLayers:20, // 살아 있는 이펙트, 숫자, 보스 VFX의 상한
    numberFade:14, numberSpread:[13,9],    // 숫자가 사라지는 시간(틱)과 가로세로 분산(px)
    sweepStep:6,        // 연속 충돌을 나누는 간격(px)
    separate:42, separateSpeed:2.4 // 라그와 보스의 발 사이 최소 거리(px)와 한 틱에 밀어내는 양(px)
  },
  recovery_groggy:[48,72], // 마지막 타 뒤 보스가 서 있는 반격 틈(틱, 0.8~1.2초)
  dodge:{frames:11,iFrameWindow:[0,13]}, // 대시 틱과 무적 구간(틱)
  // 폭우의 악보. -1 빙뢰, -2 잔광. 무거운 수는 중간에도 회수하며 반격을 허용한다.
  rain:{
    // 한 연계는 무기 둘. 날리는 파동은 종장에만 남겨 칼과 망치의 결투가 보이게 한다.
    chains:[[0,5],[2,11],[4,3],[6,1],[8,9],[10,13],[12,7]],
    finale:[2,1,0,-1,13,5], heavy:[0,4,7,8,11,13],
    names:['설산의 잔광','얼음 덫','종 밑의 천둥','총성 뒤의 발톱','낙뢰 꼬리','발밑의 뇌관','포성의 메아리'],
    beats:[45,31,47,34,46,38,43],finalAfter:3,join:18, hornSwing:8, hornContact:6,
    // 두 번의 공명 뒤 모아치기가 솔의 피리와 맞물리면 남은 한 수를 봉쇄한다.
    seal:2, pull:175, pullSpeed:5, splitSpeed:8, splitDamage:14
  },
  // 설원 결투. 책 순서대로 준비·공격·회수 틱, 접촉 시 목표와의 간격.
  hunter:{
    PLAYER_SIZE:1,BOSS_HEIGHT:1,height:91,bladeLength:205/91,bladeWidth:45/91,
    pairs:[[0,5],[1,13],[2,8],[3,10],[4,9],[6,7],[11,12]],
    wind:[47,32,36,33,43,39,31,46,42,37,35,44,48,48],
    swing:[16,14,19,12,16,12,15,16,14,13,12,15,22,18],
    rest:[66,51,48,50,59,56,48,65,60,57,52,61,55,66],
    gap:[127,88,249,78,107,133,267,141,95,129,108,124,280,154],
    // 놓친 짝을 다음 두 수 뒤로 보낸다. 무기를 놓친 동안 최대 1.2초 정지.
    defer:2,open:72,run:0.66,shotScale:1.55,
    // 무기별 체중 이동이 끝나는 공격 진행률.
    brake:[.69,.96,0,.62,.75,.64,0,.72,.75,.65,.88,.76,0,.74]
  },
  ANIM_STATES:ASSET_MANIFEST.actors,
  // 주인공 동작 시간(틱), 보조 배우의 고정 출력 칸(px)
  // 받아적이가 적는 시간, 대시를 기다리는 시간, 수첩을 줍는 시간(틱), 발목 높이. 상자의 속도와 반지름(px)
  noter:{write:44,near:230,wait:50,fumble:64,low:14,lead:100}, crate:{speed:4.6,r:18},
  actorTiming:{jump:27,crouch:8,hit:11,plunge:10,joint:16,sol:88,troop:48,flash:16,
    hornLead:6,arrowRelease:10,land:5,
    solRecover:12,troopRecover:16,swap:12}, // 피리·일반 추랑이의 회수와 망치 교체 시간
  sprites:ASSET_MANIFEST, spriteTick, spriteRect,
  // 읽고 치고받기. 신호(cue)는 첫 판정 몇 틱 전에 뜨고, 보고 바로 치면 망치가 날과 만난다.
  // early, perfect, late: 망치가 닿은 뒤/닿기 전 몇 틱까지 맞부딪친 것으로 볼지. win: 페이즈별로 이겨야 하는 횟수.
  clash:{styles:['cleave','skim','brace'],cue:34,pose:42,settle:6,walk:[[10,26],[6,20]],pace:9,stepIn:24,turn:40,adjust:14,
    early:9,perfect:3,late:2,tolerance:12,safe:8,
    soon:{stop:5,push:16,size:128},good:{stop:7,push:9,size:172},damage:28,
    body:12,free:6,flinch:8,counter:['skim','cleave'],after:[44,40],approach:18,
    win:[2,3],winDamage:110,bonus:60,groggy:66,knock:38,cooldown:150,range:110,
    markTicks:[2,7,11,14],markSize:[74,54]},
  // 와일즈 난이도는 이 표에서만 바꾼다. 모든 시간은 틱(60틱=1초).
  // 무기마다 첫 수 뒤가 두 갈래로 갈린다. '!'은 망치로 못 받는 붉은 수, '~'은 들고 더 버티는 엇박, '*'은 받아치면 바로 이기는 수.
  // wait: 지난번 대시가 끝난 자리를 먼저 벤다. air: 지난번 점프 높이를 찌른다. grit: 맞부딪친 채 힘겨루기.
  fury:{
    strings:{
      greatsword:[['grit','~cleave'],['!skim','cleave','grit']],
      'dual-blades':[['skim','~skim','brace'],['skim','!skim','wait','cleave*']],
      bow:[['high','~high'],['skim','~high']],
      'sword-shield':[['cleave','brace'],['skim','~brace','!cleave']],
      horn:[['cleave','~drop'],['drop','!skim']],
      lance:[['skim','air','brace*'],['~brace','!cleave']],
      'light-bowgun':[['~high','high'],['skim','high','high']],
      'switch-axe':[['!cleave','~cleave'],['cleave','skim','drop']],
      glaive:[['skim','drop'],['drop','air','~cleave']],
      gunlance:[['brace','!cleave'],['~brace','air','brace']],
      longsword:[['wait','cleave*'],['~skim','!cleave','cleave']],
      'charge-blade':[['cleave','~cleave'],['!skim','brace']],
      'heavy-bowgun':[['~high','high'],['brace','high']],
      hammer:[['cleave','drop'],['~drop','brace','grit']]
    },
    span:{cleave:40,skim:37,brace:38,drop:42,high:36}, // 이어지는 수의 예고
    quick:[1,.88,.86], min:32,   // 평소, 1페이즈 분노, 2페이즈의 예고 배율과 가장 짧은 예고
    hold:20, bounce:40,          // 엇박으로 더 버티는 시간, 맞부딪친 뒤 다음 수까지의 최소 예고
    lunge:70, gap:.7, far:125,   // 이어 칠 때 따라붙는 거리, 날 길이 중 겨누는 지점, 이보다 멀면 돌진으로 바꾼다
    warmup:2,                    // 처음 두 무기는 한 수만 잇는다
    damage:[1.3,1.45], mercy:34, // 페이즈별 피해 배율과 맞은 뒤 무적
    face:{time:46,walk:30,gap:176}, sky:.55, last:.3, // 연계 사이 물러나 노려보는 시간과 거리, 공중 협공과 마지막 승부가 나오는 체력
    rage:.5, roar:38, clean:72, tired:52, // 분노하는 체력, 포효 시간, 다 받아냈을 때와 맞았을 때의 빈틈
    heal:8, second:30,           // 주고받기에서 이겼을 때와 2페이즈에 들어갈 때의 회복
    wait:{half:46,slide:7,gap:58,least:60}, // 예상 자리의 반폭, 미끄러지는 시간, 칼끝까지의 거리, 기억할 최소 대시 거리
    jump:[52,150], crest:120,    // 기억할 점프 높이의 범위와 찌르기 그림 크기
    // 힘겨루기: 신호가 뜬 뒤 late 안에 한 번 누르면 민다. 신호 early 틱 전부터 섣불리 누르거나 놓치면 밀린다.
    grit:{gaps:[34,26,22],spread:20,early:14,late:25,sharp:17,need:3,fail:2,press:.3,push:27,ease:.24,gap:56,damage:30,win:130,toss:17,open:88}
  },
  // 와일즈가 받는 피해. 맨망치는 살짝 흠집만 내고, 흘린 물건을 주워 벼린 망치만 크게 깎는다.
  // chip, crit: 원래 피해에 곱하는 배율. *Cap: 한 방이 깎을 수 있는 최대 체력 비율. charges: 하나를 주웠을 때 치명타 횟수.
  // film: 협공 마지막 한 방이 깎는 체력 비율.
  blow:{slash:[2,7,12,15,18,20,22,24],film:.09,chip:.2,chipCap:.012,crit:1.15,critCap:.08,charges:3,most:6,stop:8,
    flight:34,rise:92,throwTo:128,life:560,fade:100,reach:30},
  filmRate:.26, // 협공에서 공격을 기다리는 동안의 시간 배율
  sol:{back:96,near:60,slack:46,speed:2.4,warn:26}, // 솔이 라그 뒤에 서는 거리, 걷는 속도(px/틱), 피리로 알리는 시간
  heavy:{...HEAVY,swing:snapSwing(HEAVY.swing)}, // 라그의 망치 설계: 칸별 시간, 피해, 정지, 전진, 선입력
  huntDamage:{hit:1.7,finish:1.5,charge:2.1}, // 와일즈에게 주는 직격 피해 배율
  // 대검 205×45px / 몸 91px = 2.25배 × 0.49배. 강타 정지 5/60초.
  sword:{gap:195,activeTicks:10,staggerTicks:12,stop:5,lock:20,death:53,echoDelay:11,
    arc:1.4,ground:1.4,flash:1.4,storm:1.4,ragArc:2.3,ragGround:1.9,
    opacity:HEAVY.opacity.boss,ragOpacity:HEAVY.opacity.rag}, // 거리(px), 시간(틱), 이펙트 길이 배율

  // 타격점과 전조, 각성 후속파 시간은 게임 틱 기준. 길이는 무기 대비 배율.
  maulTiming:{lead:3,tail:2,reach:64}, // 휘두르기 전후 칸과 자루에서 망치 끝까지의 거리
  // 정지는 질량에 따라 4~7틱. 잔상은 이동 속도에 따라 흐려진다.
  huntFX:{minStop:4,maxStop:7,blur:1.3,lead:3,groundBase:.82,shotHead:.9,
    phases:['meadow','squall'],pulseDelay:5,pulse:1.6,charge:1.4,tell:1.4,maxSpan:2.8,light:.32,bright:.74,
    falloff:12,vertical:.85,low:.32,dropGap:128,rushGap:160,shotGap:274,
    bladeGap:148,edge:224,aim:2,fire:ASSET_MANIFEST.hunterFrames.start,chain:8,smear:1.4,smearAlpha:HEAVY.opacity.boss.smear},
  PLAYER_SIZE: 38,       // 라그가 서 있을 때의 판정 높이(px), 전투 크기의 기준
  inputMs: 150,          // 행동을 미리 눌러 둘 수 있는 시간(ms)
  playerSpeed: 4.4,      // 묵철 망치 기준 한 틱 이동 거리(px)
  // 라그의 발놀림: 가속, 낙하 배율과 상한, 대시 간격(틱), 드는 동안과 모으는 동안의 이동 비율,
  // 내려치며 뛰어드는 거리 배율과 달리던 힘의 보탬(px), 되찾기 중 이어 치기까지의 틱
  // rest: 이보다 느리면 완전히 선다. walkOut: 키를 뗀 뒤 이보다 느리면 걷는 그림을 끝낸다(한 틱 이동 px).
  footwork:{rest:.5,walkOut:1.4,accel:1.2,fall:1.45,maxFall:9.6,dashCd:27,lift:.85,hold:.7,plunge:13,ease:.34,leap:2.8,runLeap:18,air:.62,chain:3,cancel:1},
  dashSpeed: 11.2,       // 대시 한 틱 이동 거리(px)
  arc: 1.48,             // 망치 타격부 지름 배율
  wave: 1.12,            // 지면 충격파 크기 배율
  projectile: 1,         // 화살과 탄환 지름 배율
  runnerMs: 550,         // 돌진 추랑이의 몸 낮추기(ms)
  archerMs: 650,         // 활 추랑이의 시위 당기기(ms)
  huntMs: 650,           // 와일즈 기본 예고 시간(ms), 기술별 차이 포함 500~800으로 제한
  rainMs: 650,           // 각성 연계의 기본 전조(ms)
  huntHP: [1700,1900],   // 들판과 각성의 독립 체력, 본편 배율은 양쪽에 적용
  recover: {cleave:62,skim:52,high:48,brace:56,drop:64}, // 마지막 타 뒤 반격 시간(틱)
  homerBrake: 15,        // 홈런으로 날아갈 때만 쓰는 감속 시간(틱)
  motion: {
    // 사냥 도감 순서. 무게가 클수록 뒤로 깊이 앉고 앞으로 길게 딛는다.
    mass: [1.28,.76,.74,.86,1.08,1.06,.81,1.19,.93,1.18,.97,1.14,1.23,1.34],
    angle: 1.18, load: .32, // 기준 회전각(라디안), 예고 중 뒷발을 딛는 비율
    back: 13, step: 36, shotStep: 22, rush: 157, // 후퇴·전진·발사·난무 거리(px)
    gap: {cleave:79,skim:105,high:202,brace:82,drop:0}, // 전조 기준 간격(px)
    sweep: .42,          // 근접 첫 타에서 열린 날의 비율, 내딛는 동안 전부 펼친다
    muzzle: 24, range: 570, // 사격 시작점과 수평 비행 거리(px)
    release: 6,           // 사격과 파동 발사 직전 내딛는 시간(틱)
    inertia: .22, // 각속도가 발의 이동에 미치는 영향
    pace: .64, roll: .056, // 키 대비 한 걸음 거리, 지지발 쪽 기울기
    juggle: 24,          // 바닥에 꽂힌 뒤 다시 띄울 수 있는 시간(틱)
    hammer: {blade:1,reed:.72,storm:.88,bastion:1.13,ember:1.18,frost:1.21,wilds:.79,gong:1.09,maul:1.27},
    // 망치별 무게에 막타·모아치기의 힘을 더한다. 이동량은 기존 기술의 전진 계수를 반영한다.
    heavy:.12, charge:.06, maxMass:1.5, strideBase:11, strideGain:3, rushBonus:10,
    swingTicks:8, hold:5, castHold:9, quick:10, // 휘두르는 시간, 착지 제동과 보조 기술 준비(틱)
    chargeStart:6, chargeFull:18, // 모아치기의 뒷발 준비 구간
    horn:1.06, hornStep:23, // 솔의 피리 무게와 보폭(px)
    foe:{guard:1,shieldy:1.2,runner:.9,noter:.9,carrier:1.15,bow:.73,titan:1.38,pillow:1.12,blink:.85,roller:1.17},
    light:.68, advance:{guard:25,shieldy:92,runner:154,noter:104}, // 일반 공격 기본 무게와 돌진 총거리(px)
    act:{guard:10,shieldy:22,runner:28,noter:18}, // 돌진별 판정 시간(틱)
    rushSkill:{reed:9,bastion:7}, // 보조 돌진의 전진 계수
    rollTicks:80, rollerSpeed:4.2, // 구르기 시간(틱)과 최고 속도(px/틱)
    minWind:2, // 가장 빠른 평타도 한 칸은 뒷발 자세를 보여 준다.
    inset:6, // 손 안쪽부터 시작하는 망치 판정과 궤적의 공통 여백(px)
    flurryGap:8, flurryHits:4, // 몰아치기 간격(틱)과 타수
    grip:.5, // 발판 끝에서 발 중심을 남겨 두는 거리(px)
    footBand:.22, alpha:96, // 걷기 원화의 발 탐색 폭과 불투명도 하한
  },
  fallHeight: 106,       // 급습 정점 높이(px)
  peakAt: .4,            // 이륙부터 착지까지 정점에 도달하는 시점
  retreat: 86,           // 각성 파동을 장전하며 물러설 거리(px)
  offbeatMs: 140,        // 두 번째 무기를 늦추거나 당길 시간(ms)
  knee: 32, roar: 31, refill: 46, // 무릎, 포효, 체력 충전 순서(틱)
  sceneRate: .58,        // 무릎과 포효 동안만 시간 배율
  landKick: .85, roarKick: 1.65, // 착지와 각성의 카메라 진동
  surgeMs: 760, edgeMs: 510, // 지면파와 검기 예고(ms)
  surgeSpeed: 9, edgeSpeed: 12, // 파동 이동 거리(px/틱)
  returnDamage: 140, chargedReturn: 240, // 반사 기본·모아치기 피해
  surgeDamage: 14, edgeDamage: 12, // 각성 파동 피해
  solStride: 7,          // 솔이 다음 협공 위치로 달리는 속도(px/틱)
  solGap: 56,            // 피리 끝이 보스에 닿는 발 간격(px)
  solWind: 14,           // 마지막 공격 뒤 피리를 내려칠 때까지(틱)
  solWindow: 44,         // 공명장 지속 상한(틱), 다음 전조 전에 닫힘
  solHit: 12,            // 피리 타격은 체력 1을 남긴다
  solLink: 105, solCharge: 155, // 라그의 직격·모아치기로 터뜨린 공명 피해
  solBurst: 22,          // 합동 음파 잔향(틱)
  maulSwapMs: 300,       // 뇌각추 획득 후 망치 교체 간격(ms)
  maulReach: 1.12,       // 뇌각추 첫 타의 거리(라그 키 배율)
  maulPull: 48,          // 전류가 적을 모으는 지점까지의 거리(px)
  follow: .026,          // 사냥 중 두 인물을 따라갈 때 최대 확대 비율
  damping: 12,           // 카메라가 목표로 수렴하는 속도(초당)
  trail: .26,            // 빠른 동작의 첫 잔상 불투명도
  shake: .64             // 타격 카메라 반동 배율
};
const PLAYER_SIZE = GAME_CONFIG.PLAYER_SIZE;
function combatSize(kind) {
  return PLAYER_SIZE * Math.max(.9, Math.min(1.6, GAME_CONFIG[kind]));
}
function tellTicks(ms) {
  return Math.max(30, Math.min(48, Math.round(ms * .06)));
}
// load와 swing은 각각 0~1. 무기 중심의 수평 투영과 각속도로 발의 목표와 자세를 함께 구한다.
function weaponMotion(mass, load, swing, travel=GAME_CONFIG.motion.step) {
  const c=GAME_CONFIG.motion;
  const smooth=t=>t*t*(3-2*t);
  const arc=c.angle*Math.sqrt(mass);
  const angle=arc*(2*smooth(swing)-smooth(load));
  const speed=arc*12*swing*(1-swing);
  const projected=Math.sin(angle)/Math.sin(arc);
  const momentum=speed*c.inertia;
  // 각속도가 빠를수록 중심이 앞서되 끝점은 넘지 않는다.
  const center=projected+(1-projected*projected)*momentum/(2*(1+momentum));
  // 준비 중에는 전진분이 섞이지 않도록 뒷발과 같은 투영값을 쓴다.
  const rear=Math.sin(arc*smooth(load))/Math.sin(arc);
  const drive=(center+rear)/2;
  return {angle,speed,center,drive,
    offset:mass*(travel*drive-c.back*(rear-drive))};
}
// 정지·공중에서는 보폭을 소모하지 않는다. 한 걸음 안에서 양 끝은 수직이다.
function groundStride(actor,dx,height) {
  const c=GAME_CONFIG.motion;
  if(!dx || !actor.onGround) return 0;
  const phase=actor.stride=((actor.stride||0)+Math.abs(dx)/(height*c.pace))%2;
  const u=phase%1;
  return (phase<1?1:-1)*4*u*(1-u)*c.roll;
}
if (typeof module !== 'undefined') module.exports={ASSET_BASE_URL,ASSET_MANIFEST,SFX_MANIFEST,spriteTick,spriteRect,GAME_CONFIG,PLAYER_SIZE,combatSize,tellTicks,weaponMotion,groundStride};
else Object.assign(window,{ASSET_BASE_URL,SFX_MANIFEST,ASSET_MANIFEST,spriteTick,spriteRect,GAME_CONFIG,PLAYER_SIZE,combatSize,tellTicks,weaponMotion,groundStride});
