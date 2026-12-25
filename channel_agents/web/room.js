import * as THREE from './vendor/three.module.js';
import {makeInventory,createNightStudio} from './studio-scene.js';
import {createStudioRenderer} from './studio-renderer.js';
import {createStudioControls} from './studio-controls.js';

const clamp = THREE.MathUtils.clamp;
export function createRoom(onAgent) {
  const viewport = document.querySelector('#viewport');
  const canvas = document.querySelector('#room-canvas');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e6e8dd');
  scene.fog = new THREE.Fog('#e6e8dd', 42, 75);
  const camera = new THREE.PerspectiveCamera(44, 1, .06, 80);
  const world = new THREE.Group(); scene.add(world);
  const inventory=makeInventory(world),{register,capture}=inventory;
  const mats = new Map();
  function mat(color, extra={}) {
    if (Object.keys(extra).length) return new THREE.MeshStandardMaterial({color, roughness:.85, ...extra});
    if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({color, roughness:.85}));
    return mats.get(color);
  }
  function mesh(parent, geometry, material, x=0,y=0,z=0) {
    const m = new THREE.Mesh(geometry, typeof material === 'string' ? mat(material) : material);
    m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function box(parent,w,h,d,color,x=0,y=0,z=0,r=.025) {
    if (!r) return mesh(parent,new THREE.BoxGeometry(w,h,d),color,x,y,z);
    r = Math.min(r,w/3,h/3,d/3);
    const s = new THREE.Shape(), a=-w/2+r, b=-h/2+r, cw=w-2*r, ch=h-2*r;
    s.moveTo(a,b); s.lineTo(a+cw,b); s.lineTo(a+cw,b+ch); s.lineTo(a,b+ch); s.closePath();
    const g = new THREE.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:r,bevelThickness:r});
    g.translate(0,0,-(d-2*r)/2);
    return mesh(parent,g,color,x,y,z);
  }
  const sphereGeometry = new THREE.SphereGeometry(1,20,14);
  function ball(parent,color,x,y,z,sx,sy=sx,sz=sx) {
    const m=mesh(parent,sphereGeometry,color,x,y,z); m.scale.set(sx,sy,sz); return m;
  }
  function cylinder(parent,rt,rb,height,color,x,y,z,segments=24) {
    return mesh(parent,new THREE.CylinderGeometry(rt,rb,height,segments),color,x,y,z);
  }
  function rod(parent,a,b,r,color) {
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b), delta=end.clone().sub(start);
    const m=cylinder(parent,r,r,delta.length(),color,...start.clone().add(end).multiplyScalar(.5).toArray(),12);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()); return m;
  }
  function canvasTexture(w,h,draw) {
    const c=document.createElement('canvas'); c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=renderer.capabilities.getMaxAnisotropy(); return texture;
  }
  function textPanel(parent,text,w,h,x,y,z,bg='#f5f1e2',color='#52624a') {
    const texture=canvasTexture(512,128,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.fillStyle=color;c.font='500 38px Segoe UI';c.textAlign='center';c.textBaseline='middle';c.fillText(text,W/2,H/2);});
    return mesh(parent,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false}),x,y,z);
  }
  const colliders=[];
  function collision(x,z,w,d) {colliders.push({minX:x-w/2-.24,maxX:x+w/2+.24,minZ:z-d/2-.24,maxZ:z+d/2+.24});}

  // A cutaway studio with warm oak planks and two full height walls.
  const wood=canvasTexture(1024,1024,(c,W,H)=>{
    c.fillStyle='#c9ac83';c.fillRect(0,0,W,H);
    for(let row=0;row<16;row++) {
      c.fillStyle=['#d7bd99','#d5b994','#ceb18b','#dbc3a1'][row%4];c.fillRect(0,row*64,W,63);
      c.strokeStyle='#b5946a55';c.lineWidth=1;
      for(let j=0;j<5;j++){c.beginPath();c.moveTo(0,row*64+9+j*10);c.bezierCurveTo(300,row*64+4+j*10,600,row*64+17+j*10,1024,row*64+8+j*10);c.stroke();}
      for(let x=(row%3)*160;x<W;x+=480){c.fillStyle='#af916a66';c.fillRect(x,row*64,2,64);}
    }
  });wood.wrapS=wood.wrapT=THREE.RepeatWrapping;wood.repeat.set(2,2);
  box(world,12.3,.23,10.3,'#a68b67',0,-.17,0,.07);
  const floor=mesh(world,new THREE.PlaneGeometry(12,10),mat('#ffffff',{map:wood}),0,-.045,0);floor.rotation.x=-Math.PI/2;
  box(world,12.25,3.8,.16,'#e6e6d6',0,1.84,-5,.02);
  box(world,.16,3.8,10.2,'#dce1cf',-6,1.84,0,.02);
  box(world,12,.12,.09,'#b2b99c',0,.05,-4.88,.01);
  box(world,.09,.12,10,'#b2b99c',-5.89,.05,0,.01);
  box(world,.12,.55,10,'#dedfcf',6,.20,0,.02);
  box(world,12,.08,.08,'#e3d6b9',0,0,5,.01);
  const rugStart=world.children.length;
  const rug=cylinder(world,2.55,2.55,.025,'#b6c19e',.7,.005,1.5,80);rug.scale.z=.78;
  const rug2=mesh(world,new THREE.TorusGeometry(2.40,.016,6,80),mat('#d6d9bb'),.7,.026,1.5);rug2.rotation.x=Math.PI/2;rug2.scale.y=.78;
  capture(world,rugStart,'rug','Sage woven rug','rug').root.rotation.y=-.04;
  const night=createNightStudio({scene,world,mesh,box,ball,cylinder,rod,mat,canvasTexture,inventory,collision});
  const studioRenderer=createStudioRenderer(renderer,scene,camera,night.moonlight);

  function plant(x,z,scale=1) {
    const p=new THREE.Group();world.add(p);p.position.set(x,0,z);p.scale.setScalar(scale);
    cylinder(p,.23,.17,.4,'#bb8268',0,.2,0);cylinder(p,.235,.235,.055,'#cf9a7a',0,.41,0);
    cylinder(p,.20,.20,.01,'#665641',0,.44,0);
    for(let i=0;i<9;i++) {
      const a=i*2.4,y=.6+(i%4)*.23,xx=Math.cos(a)*.32,zz=Math.sin(a)*.32;
      rod(p,[0,.35,0],[xx,y,zz],.012,'#728b59');
      const leaf=ball(p,i%2?'#819b67':'#647e55',xx,y,zz,.11,.27,.035);leaf.rotation.set(.5*Math.sin(a),a,.5*Math.cos(a));
    }collision(x,z,.45*scale,.45*scale);register('plant-'+x+'-'+z,'Floor plant',p,'plant');
  }
  plant(-5.1,-4.15,1.15);plant(5.1,-4.25,1.3);plant(5.1,3.85,.9);

  // Planning board is a world-space canvas texture, updated with actual run state.
  const boardGroup=new THREE.Group();world.add(boardGroup);boardGroup.position.set(.15,2.67,-4.84);boardGroup.userData.action='board';
  box(boardGroup,4.35,1.68,.09,'#b99e76',0,0,0,.025);
  const boardTexture=canvasTexture(1536,576,()=>{});
  mesh(boardGroup,new THREE.PlaneGeometry(4.18,1.51),new THREE.MeshBasicMaterial({map:boardTexture,toneMapped:false}),0,0,.055);
  register('planning-board','Live planning board',boardGroup,'board');
  function wrap(c,text,x,y,width,lineHeight,max=3) {
    const words=text.split(' ');let line='',row=0;
    for(const word of words) {
      const next=line+word+' ';
      if(c.measureText(next).width>width&&line) {c.fillText(line,x,y+row*lineHeight);line=word+' ';row++;if(row>=max)return;}
      else line=next;
    }if(row<max)c.fillText(line,x,y+row*lineHeight);
  }
  function drawBoard(state) {
    const c=boardTexture.image.getContext('2d');c.fillStyle='#f4f0df';c.fillRect(0,0,1536,576);
    c.fillStyle='#475d40';c.font='bold 38px Segoe UI';c.fillText('THE SHARED PLAN',50,67);
    c.font='21px Segoe UI';c.fillStyle='#7d8b6d';c.fillText(state.label,50,108);
    state.cards.forEach((card,i)=>{
      const x=50+i*488;c.fillStyle=['#ece2b6','#dce7cf','#e6dbcf'][i];c.fillRect(x,145,460,326);
      c.fillStyle='#4a6042';c.font='bold 30px Segoe UI';c.fillText(card.name,x+24,193);
      c.font='bold 20px Segoe UI';c.fillText(card.status.toUpperCase(),x+24,235);
      c.font='25px Segoe UI';c.fillStyle='#6e775d';wrap(c,card.message,x+24,284,410,35,5);
    });
    c.font='23px Segoe UI';c.fillStyle='#738368';c.fillText(`${state.accepted} accepted changes   /   ${state.saved} saved lessons   /   ${state.events} events`,50,530);
    boardTexture.needsUpdate=true;
  }
  // Floating shelf and little books on the rear wall.
  register('bookshelf','Floating bookshelf',box(world,2.1,.09,.38,'#bda078',-3.9,2.45,-4.72,.02),'shelf');
  for(let i=0;i<7;i++)register('shelf-book-'+i,'Shelf book '+(i+1),box(world,.13,.35+(i%3)*.08,.22,['#a6b391','#c48b71','#d7c393'][i%3],-4.55+i*.17,2.67,-4.69,.009),'carry');
  register('wall-art','Make room for good ideas',textPanel(world,'MAKE ROOM FOR GOOD IDEAS',2.3,.36,3.8,3.12,-4.88),'art').root.rotation.z=-.025;
  const clockStart=world.children.length;
  const clockFace=cylinder(world,.28,.28,.045,'#f8f0dc',4.2,2.45,-4.8,48);clockFace.rotation.x=Math.PI/2;
  const ring=mesh(world,new THREE.TorusGeometry(.28,.035,10,48),mat('#8f9d7b'),4.2,2.45,-4.76);
  const hourHand=new THREE.Group(),minuteHand=new THREE.Group();world.add(hourHand,minuteHand);hourHand.position.set(4.2,2.45,-4.71);minuteHand.position.copy(hourHand.position);
  rod(hourHand,[0,0,0],[0,.13,0],.009,'#5d6c50');rod(minuteHand,[0,0,0],[0,.20,0],.007,'#5d6c50');
  capture(world,clockStart,'clock','Wall clock','clock',{hourHand,minuteHand});

  function mug(parent,x,z,color='#dbe4c7') {
    const start=parent.children.length;
    const cupBody=cylinder(parent,.065,.058,.13,color,x,.935,z);
    cylinder(parent,.054,.054,.006,'#88a85c',x,1.002,z);
    const handle=mesh(parent,new THREE.TorusGeometry(.047,.012,8,20),mat(color),x+.075,.94,z);handle.rotation.y=Math.PI/2;
    const steam=[];
    for(let i=0;i<3;i++) {const m=ball(parent,mat('#f7f8e9',{transparent:true,opacity:.18,depthWrite:false}),x+(i-1)*.023,1.08+i*.055,z,.014,.055,.014);m.castShadow=false;steam.push(m);}
    const cupItem=capture(parent,start,'mug-'+parent.userData.station,'Matcha mug · '+parent.userData.station,'carry');
    cupItem.aimLocal=cupItem.root.worldToLocal(cupBody.getWorldPosition(new THREE.Vector3()));
    steam.forEach(s=>s.userData.baseY=s.position.y);
    register('coaster-'+parent.userData.station,'Cork coaster · '+parent.userData.station,cylinder(parent,.065,.065,.009,'#baa57c',x,.866,z),'carry');
    return steam;
  }
  function curvedScreen(parent,texture,x,y,z) {
    const g=new THREE.PlaneGeometry(.575,.323,32,1),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++) {const xx=pos.getX(i);pos.setZ(i,.025-xx*xx*.65);}
    g.computeVertexNormals();
    const m=mesh(parent,g,new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false}),x,y,z);
    m.rotation.y=Math.PI;
    const shell=new THREE.PlaneGeometry(.611,.357,32,1),sp=shell.attributes.position;
    for(let i=0;i<sp.count;i++){const xx=sp.getX(i);sp.setZ(i,.025-xx*xx*.65);}
    shell.computeVertexNormals();const back=mesh(parent,shell,mat('#424e47',{side:THREE.DoubleSide}),x,y,z+.015);back.rotation.y=Math.PI;
    return m;
  }
  const catColors={creator:{fur:'#d5a16c',dark:'#ae774b',shirt:'#dfbba0',name:'Mochi'},reviewer:{fur:'#a1a8b4',dark:'#707c90',shirt:'#b0bda9',name:'Cleo'},manager:{fur:'#ddbd84',dark:'#b28b53',shirt:'#9daf87',name:'Jasper'}};
  const cats={},screens={},steam=[];
  function screenTexture(role,status='Ready for the next idea') {
    return canvasTexture(640,360,(c,W,H)=>{
      c.fillStyle='#243d36';c.fillRect(0,0,W,H);c.fillStyle='#7ba185';c.fillRect(0,0,W,38);
      c.fillStyle='#e6eed5';c.font='bold 20px monospace';c.fillText(`PAWSPACE / ${role.toUpperCase()}`,24,27);
      c.font='22px monospace';c.fillStyle='#d4dfb5';c.fillText(catColors[role].name+"'s workspace",25,80);
      c.font='17px monospace';c.fillStyle='#a4bfa7';wrap(c,status,25,123,580,25,3);
      for(let i=0;i<5;i++){c.fillStyle=['#789a7a','#b4c79c','#537f6d'][i%3];c.fillRect(26,228+i*19,110+((i*73)%370),7);}
    });
  }
  function workstation(role,x,z,angle=0) {
    const c=catColors[role],g=new THREE.Group();world.add(g);g.position.set(x,0,z);g.rotation.y=angle;
    g.userData.station=role;const chairStart=g.children.length;
    // Adjustable chair: five casters, gas lift, lumbar cushion, headrest, padded arms.
    cylinder(g,.047,.047,.38,'#4c5950',0,.25,0);
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5;rod(g,[0,.12,0],[Math.cos(a)*.35,.07,Math.sin(a)*.35],.024,'#59675b');ball(g,'#3c483e',Math.cos(a)*.35,.055,Math.sin(a)*.35,.055);}
    box(g,.58,.13,.56,'#788b71',0,.56,0,.06);
    box(g,.57,.70,.15,'#62775e',0,1.01,-.29,.065).rotation.x=-.1;
    box(g,.40,.18,.11,'#91a384',0,.85,-.17,.05);
    box(g,.33,.18,.15,'#7f9275',0,1.49,-.33,.06);
    for(const side of [-1,1]){rod(g,[side*.30,.59,-.12],[side*.32,.83,.04],.023,'#4c5c4c');box(g,.13,.065,.40,'#84967a',side*.32,.84,.05,.025);}
    const chair=capture(g,chairStart,'chair-'+role,c.name+'’s ergonomic chair','chair',{occupied:true});
    // Cat with a seated body, bent legs, forepaws resting toward the keyboard.
    const body=new THREE.Group();body.userData.role=role;g.add(body);
    ball(body,c.shirt,0,.94,.01,.25,.35,.21);ball(body,'#eee7d2',0,1.10,.17,.14,.13,.055);
    for(const side of [-1,1]) {
      ball(body,c.dark,side*.14,.63,.14,.13,.12,.19);
      rod(body,[side*.14,.62,.20],[side*.14,.32,.30],.072,c.fur);
      ball(body,c.dark,side*.14,.28,.35,.09,.06,.13);
      rod(body,[side*.23,1.09,.02],[side*.28,.91,.31],.075,c.shirt);
      rod(body,[side*.28,.91,.31],[side*.19,.91,.58],.057,c.fur);
    }
    const paws=[];for(const side of [-1,1])paws.push(ball(body,c.fur,side*.19,.92,.62,.08,.045,.095));
    const head=new THREE.Group();head.position.set(0,1.48,.025);body.add(head);
    ball(head,c.fur,0,0,0,.30,.265,.235);
    for(const side of [-1,1]) {
      const ear=mesh(head,new THREE.ConeGeometry(.125,.27,3),mat(c.fur),side*.21,.24,0);ear.rotation.y=side*.2;ear.rotation.z=-side*.20;
      const inner=mesh(head,new THREE.ConeGeometry(.073,.16,3),mat('#c98e87'),side*.215,.25,.055);inner.rotation.z=-side*.2;
      ball(head,'#f1e4cb',side*.085,-.087,.202,.105,.075,.055);
      const eye=ball(head,'#34453b',side*.12,.025,.212,.026,.038,.013);
      ball(head,'#fff8e9',side*.12-.006,.038,.224,.008);
      for(let j=0;j<2;j++)rod(head,[side*.16,-.07-j*.035,.21],[side*.33,-.06-j*.055,.23],.004,c.dark);
      if(role==='reviewer') {
        const glasses=mesh(head,new THREE.TorusGeometry(.078,.008,6,28),mat('#47544c'),side*.12,.02,.237);glasses.scale.y=.8;
      }
    }
    ball(head,'#b37c75',0,-.065,.258,.028,.018,.012);
    rod(head,[0,-.08,.258],[0,-.115,.255],.004,'#805f4d');
    for(const side of [-1,1])rod(head,[0,-.115,.255],[side*.035,-.127,.244],.004,'#805f4d');
    if(role==='reviewer')rod(head,[-.035,.02,.24],[.035,.02,.24],.008,'#47544c');
    for(let i=-1;i<=1;i++){const stripe=ball(head,c.dark,i*.075,.184,.13,.018,.057,.018);stripe.rotation.x=.6;}
    if(role==='manager'){box(body,.045,.17,.025,'#536b4d',0,1.02,.211,.01);}
    const tailCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(.15,.65,-.12),new THREE.Vector3(.43,.49,-.30),new THREE.Vector3(.58,.65,-.18),new THREE.Vector3(.55,.83,-.07)]);
    const tail=mesh(g,new THREE.TubeGeometry(tailCurve,20,.047,8,false),mat(c.fur));
    register('agent-'+role,c.name+' · '+role,body,'agent',{role,head});
    tail.userData.itemId='agent-'+role;
    chair.occupant=body;chair.tail=tail;
    cats[role]={body,head,paws,tail,working:false,phase:x+4};
    // Standing-desk style frame, compact 26-inch curved monitor and matcha mug.
    const deskStart=g.children.length;box(g,1.9,.095,.88,'#d2b38c',0,.81,.89,.04);
    for(const side of [-1,1]) {box(g,.065,.75,.065,'#7a8875',side*.77,.39,.88,.012);box(g,.36,.045,.6,'#7a8875',side*.77,.035,.88,.015);}
    box(g,1.55,.045,.055,'#84927b',0,.26,1.02,.01);
    capture(g,deskStart,'desk-'+role,c.name+'’s desk','desk');
    const monitorStart=g.children.length;
    cylinder(g,.035,.035,.19,'#59675c',0,.955,1.04);box(g,.29,.025,.20,'#59675c',0,.861,1.04,.02);
    const texture=screenTexture(role);screens[role]=curvedScreen(g,texture,0,1.19,1.07);
    capture(g,monitorStart,'monitor-'+role,c.name+'’s curved monitor','monitor',{screen:screens[role]});
    const keyboardStart=g.children.length;
    box(g,.55,.025,.18,'#728473',0,.878,.64,.015);
    for(let row=0;row<3;row++)for(let col=0;col<10;col++)box(g,.035,.008,.031,'#c5cdb6',-.235+col*.05,.895,.59+row*.044,.003);
    capture(g,keyboardStart,'keyboard-'+role,c.name+'’s keyboard','keyboard');
    register('mouse-'+role,c.name+'’s mouse',ball(g,'#82917b',.43,.89,.64,.045,.025,.065),'carry');
    steam.push(...mug(g,-.64,.77,role==='creator'?'#f0e0c4':role==='reviewer'?'#dddde3':'#d5dfbd'));
    const notebookStart=g.children.length;box(g,.25,.035,.32,'#b78870',.65,.875,1.00,.008);box(g,.23,.015,.30,'#efe6ce',.65,.897,1.00,.004);
    capture(g,notebookStart,'notebook-'+role,c.name+'’s notebook','carry');
    const label=textPanel(g,`${c.name}  /  ${role}`,1.3,.23,0,.62,1.34);label.rotation.x=-.15;
    register('nameplate-'+role,c.name+'’s nameplate',label,'nameplate',{role});
    const pc=box(g,.20,.35,.34,'#38434b',.62,.27,1.03,.025);register('computer-'+role,c.name+'’s computer',pc,'computer',{role});
    night.deskLamp(g,role);
    collision(x,z+.55,2.0,2.05);
  }
  workstation('creator',-3.45,-2.5,-.10);workstation('reviewer',0,-2.5,0);workstation('manager',3.45,-2.5,.10);

  // Soft couch and the visitor's seat, looking toward the working cats.
  const sofa=new THREE.Group();sofa.position.set(-3.25,0,2.9);world.add(sofa);sofa.userData.action='sit';
  register('couch','Visitor couch',sofa,'couch');
  for(const x of [-1.15,1.15])for(const z of [-.32,.32])cylinder(sofa,.045,.035,.2,'#997a59',x,.1,z);
  box(sofa,2.9,.40,.95,'#83977c',0,.39,0,.12);box(sofa,2.9,.72,.24,'#8fa285',0,.84,.40,.1);
  for(const side of [-1,1])box(sofa,.22,.48,1.03,'#92a486',side*1.38,.66,0,.08);
  for(let i=-1;i<=1;i++){box(sofa,.83,.18,.78,'#a2b294',i*.88,.65,-.055,.07);box(sofa,.81,.48,.15,'#9dae8e',i*.88,.96,.26,.065).rotation.x=.12;}
  const pillow=box(sofa,.48,.42,.18,'#d2af8c',-1.05,.93,-.02,.08);pillow.rotation.z=.26;register('pillow-1','Terracotta couch pillow',pillow,'carry');
  const pillow2=box(sofa,.44,.40,.16,'#e2d5ab',1.04,.95,-.02,.08);pillow2.rotation.z=-.2;register('pillow-2','Cream couch pillow',pillow2,'carry');
  register('throw','Woven couch throw',box(sofa,.62,.025,.70,'#c4c2a2',.6,.76,-.13,.025),'carry');
  collision(-3.25,2.9,2.9,1.15);
  const coffee=new THREE.Group();world.add(coffee);coffee.position.set(-2.6,0,1.45);
  register('coffee-table','Low coffee table',coffee,'table');
  const top=cylinder(coffee,.6,.6,.065,'#ba9870',0,.43,0,48);top.scale.z=.74;
  for(let i=0;i<3;i++){const a=i*2.1;rod(coffee,[Math.cos(a)*.32,.4,Math.sin(a)*.25],[Math.cos(a)*.40,.05,Math.sin(a)*.32],.032,'#957956');}
  const bookStart=coffee.children.length;box(coffee,.28,.03,.20,'#dbd3ac',.08,.48,0,.01);textPanel(coffee,'SLOW DAYS',.25,.09,.08,.50,.11);
  capture(coffee,bookStart,'coffee-book','Slow Days · coffee-table book','carry');
  collision(-2.6,1.45,1.2,.85);
  // Multi-level cat trees, sisal posts, hideaway cube and a suspended toy.
  const toys=[];
  function catTree(x,z,height) {
    const t=new THREE.Group();t.position.set(x,0,z);world.add(t);
    register('cat-tree-'+x,'Cat tree · '+(x<0?'window':'east'),t,'cat-tree');
    box(t,.93,.09,.85,'#c7b79a',0,.06,0,.05);
    const levels=[.66,height*.68,height];
    levels.forEach((y,i)=>{
      const xx=i%2?.23:-.14,zz=i%2?.12:-.1;
      cylinder(t,.065,.065,y-.12,'#b6a07c',xx,(y+.12)/2,zz);
      for(let k=.19;k<y;k+=.06){const r=mesh(t,new THREE.TorusGeometry(.066,.007,5,12),mat('#d6c9a7'),xx,k,zz);r.rotation.x=Math.PI/2;}
      box(t,.67,.09,.57,'#d8cdb2',xx,y,zz,.04);
      if(i===2){const rim=mesh(t,new THREE.TorusGeometry(.25,.05,10,28),mat('#e1d6bc'),xx,y+.10,zz);rim.rotation.x=Math.PI/2;}
    });
    box(t,.45,.40,.43,'#b0bb99',-.14,.89,-.1,.04);
    const hole=mesh(t,new THREE.CircleGeometry(.13,28),mat('#706e56'),-.14,.91,.122);
    rod(t,[.20,height-.03,.20],[.20,height-.33,.20],.004,'#9a8967');
    const toy=ball(t,'#bd886c',.20,height-.38,.20,.065);toys.push(toy);register('toy-'+x,'Hanging cat-tree toy',toy,'toy');
    collision(x,z,.95,.85);
  }
  catTree(4.9,.20,1.85);catTree(-5.1,.65,1.5);
  // Reading nook, storage and a glowing floor lamp.
  const storage=new THREE.Group();world.add(storage);storage.position.set(4.5,0,3.3);
  register('cabinet','Coffee-corner cabinet',storage,'cabinet');
  box(storage,1.55,.07,.5,'#c2a47d',0,.72,0,.02);box(storage,1.55,.07,.5,'#c2a47d',0,.08,0,.02);
  box(storage,1.55,.65,.035,'#a48d71',0,.36,-.24,.01);
  for(const side of [-1,1])box(storage,.06,.65,.5,'#c2a47d',side*.75,.36,0,.02);
  for(let i=0;i<3;i++) {const start=storage.children.length;box(storage,.43,.42,.025,'#a8b08b',-.5+i*.5,.40,.27,.015);ball(storage,'#e3d1ad',-.5+i*.5,.45,.294,.025);capture(storage,start,'cabinet-door-'+i,'Cabinet door '+(i+1),'open',{axis:'y',amount:1.0});}
  const potStart=storage.children.length;cylinder(storage,.14,.10,.22,'#b88269',-.4,.83,0);ball(storage,'#91a67d',-.4,1.03,0,.20);capture(storage,potStart,'cabinet-plant','Cabinet-top plant','plant');
  register('cabinet-book-1','Green cabinet book',box(storage,.35,.06,.28,'#70866b',.4,.74,0,.008),'carry');register('cabinet-book-2','Cream cabinet book',box(storage,.3,.05,.24,'#dfd2a7',.44,.80,0,.008),'carry');
  const drawer=box(storage,.40,.15,.30,'#b8a17c',0,.4,.1,.015);register('drawer','Stationery drawer',drawer,'drawer');
  collision(4.5,3.3,1.55,.55);
  const floorLampStart=world.children.length;cylinder(world,.22,.22,.035,'#827d60',-4.95,.03,3.7);rod(world,[-4.95,.05,3.7],[-4.95,2.05,3.7],.024,'#9a9376');
  cylinder(world,.19,.34,.36,'#e8dab4',-4.95,1.98,3.7);ball(world,night.glow,-4.95,1.81,3.7,.22,.03,.22);
  night.lamp(capture(world,floorLampStart,'floor-lamp','Reading floor lamp','light'),-4.95,1.78,3.7,10);
  collision(-4.95,3.7,.4,.4);
  const visitor=new THREE.Group();world.add(visitor);visitor.position.set(2.5,0,1.7);
  cylinder(visitor,.18,.23,.045,'#687566',0,.06,0);rod(visitor,[0,.1,0],[0,.55,0],.035,'#687566');
  box(visitor,.60,.14,.58,'#9aab8c',0,.57,0,.06);box(visitor,.60,.60,.13,'#819675',0,.95,.28,.06);
  for(const side of [-1,1])box(visitor,.10,.06,.40,'#819675',side*.32,.82,0,.025);
  register('visitor-chair','Visitor ergonomic chair',visitor,'chair',{occupied:false});collision(2.5,1.7,.7,.7);

  // Batch furniture by material while retaining independently animated cat parts.
  // This avoids a draw call for every keycap, caster, whisker and sisal ring.
  function batchMeshes(root,excluded=new Set()) {
    root.updateWorldMatrix(true,true);
    const inverse=root.matrixWorld.clone().invert(), buckets=new Map();
    root.traverse(object=>{
      if(!object.isMesh||object.material.map)return;
      let ancestor=object,action=null;
      while(ancestor){if(excluded.has(ancestor))return;if(ancestor.userData.action)action=ancestor.userData.action;if(ancestor===root)break;ancestor=ancestor.parent;}
      const key=`${object.material.uuid}/${action}/${object.castShadow}/${object.receiveShadow}`;
      if(!buckets.has(key))buckets.set(key,{material:object.material,action,cast:object.castShadow,receive:object.receiveShadow,objects:[]});
      buckets.get(key).objects.push(object);
    });
    for(const bucket of buckets.values()) {
      if(bucket.objects.length<2)continue;
      const geometries=bucket.objects.map(object=>{
        const geometry=object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone();
        geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,object.matrixWorld));return geometry;
      });
      const total=geometries.reduce((sum,g)=>sum+g.attributes.position.count,0),combined=new THREE.BufferGeometry();
      for(const [name,size] of [['position',3],['normal',3],['uv',2]]) {
        const values=new Float32Array(total*size);let offset=0;
        for(const geometry of geometries){const attribute=geometry.getAttribute(name);if(attribute)values.set(attribute.array,offset);offset+=geometry.attributes.position.count*size;}
        combined.setAttribute(name,new THREE.BufferAttribute(values,size));
      }
      combined.computeBoundingSphere();
      const merged=new THREE.Mesh(combined,bucket.material);merged.castShadow=bucket.cast;merged.receiveShadow=bucket.receive;
      if(bucket.action)merged.userData.action=bucket.action;root.add(merged);
      bucket.objects.forEach(object=>object.removeFromParent());geometries.forEach(g=>g.dispose());
    }
  }
  const moving=new Set([...steam,...toys,...Object.values(screens),...night.cutaways,...inventory.objects.map(i=>i.root),...inventory.objects.filter(i=>i.part).map(i=>i.part),hourHand,minuteHand]);
  Object.values(cats).forEach(cat=>{moving.add(cat.body);moving.add(cat.tail);});
  batchMeshes(world,moving);
  for(const item of inventory.objects){if(item.kind!=='agent'){const excluded=new Set(moving);excluded.delete(item.root);batchMeshes(item.root,excluded);}}
  Object.values(cats).forEach(cat=>{batchMeshes(cat.body,new Set([cat.head,...cat.paws]));batchMeshes(cat.head);});

  const keys=new Set(), raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
  let mode='overview',yaw=0,pitch=0,orbitTheta=.68,orbitPhi=.91,orbitRadius=18.7;
  let dragging=false,lastX=0,lastY=0,dragDistance=0,nearAction=null,activeRole=null;
  let transition=null,lastTime=performance.now(),frameId,connected=true,upgrade=null;
  const orbitTarget=new THREE.Vector3(0,.8,0);
  const interact=document.querySelector('#interact'),hint=document.querySelector('#room-hint');
  function orbitPosition(){const r=orbitRadius*Math.max(1,1.15/camera.aspect);return new THREE.Vector3(r*Math.sin(orbitPhi)*Math.sin(orbitTheta),orbitTarget.y+r*Math.cos(orbitPhi),r*Math.sin(orbitPhi)*Math.cos(orbitTheta));}
  camera.position.copy(orbitPosition());camera.lookAt(orbitTarget);
  function freeLook(){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);}
  function pointToward(target){const d=target.clone().sub(camera.position);yaw=Math.atan2(-d.x,-d.z);pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));freeLook();}
  function changeView(next) {
    keys.clear();dragging=false;mode=next;
    viewport.classList.toggle('walking',mode==='walk');viewport.classList.toggle('seated',mode==='sit');
    document.querySelectorAll('.view-tools button').forEach(b=>b.classList.toggle('active',b.id===({overview:'overview',walk:'walk',sit:'sit',board:'board-view'}[mode])));
    document.querySelector('#view-label').textContent={overview:'Dollhouse view',walk:'Walking in the studio',sit:'On the couch · watching the team',board:'The planning corner'}[mode];
    document.querySelector('#crosshair').hidden=mode!=='walk';
    hint.textContent={overview:'Drag to orbit · Scroll to zoom · Click a cat to say hello',walk:'WASD / arrows to walk · Drag to look · E to interact · Esc overview',sit:'You’re on the couch · Drag to look · E to stand up',board:'Actual workflow progress · Esc to return to the room'}[mode];
    const from=camera.position.clone();
    if(mode==='overview'){transition={from,to:orbitPosition(),target:orbitTarget.clone(),start:performance.now()};}
    if(mode==='walk'){camera.position.set(.8,1.65,3.8);pointToward(new THREE.Vector3(.8,1.2,-2));transition=null;}
    if(mode==='sit'){camera.position.set(-3.25,1.12,2.83);pointToward(new THREE.Vector3(.4,1.2,-2.1));transition=null;}
    if(mode==='board'){camera.position.set(.15,2.5,-4.84+Math.max(3.5,2.5/camera.aspect));pointToward(new THREE.Vector3(.15,2.67,-4.84));transition=null;}
    viewport.focus({preventScroll:true});updateInteraction();upgrade?.onView(next);
  }
  document.querySelector('#overview').onclick=()=>changeView('overview');
  document.querySelector('#walk').onclick=()=>changeView('walk');
  document.querySelector('#sit').onclick=()=>changeView(mode==='sit'?'walk':'sit');
  document.querySelector('#board-view').onclick=()=>changeView('board');
  document.querySelector('#fullscreen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await viewport.requestFullscreen();}catch{hint.textContent='Fullscreen is unavailable. You can still explore the room here.';}
  };
  function blocked(x,z){return x< -5.55||x>5.55||z< -4.55||z>4.55||colliders.some(b=>x>b.minX&&x<b.maxX&&z>b.minZ&&z<b.maxZ);}
  function move(dx,dz){const x=camera.position.x+dx,z=camera.position.z+dz;if(!blocked(x,camera.position.z))camera.position.x=x;if(!blocked(camera.position.x,z))camera.position.z=z;}
  function updateInteraction() {
    nearAction=null;
    if(mode==='sit'){nearAction='stand';interact.textContent='E · Stand up';}
    if(mode==='walk') {
      const p=camera.position;
      if(Math.hypot(p.x+3.25,p.z-2.9)<2.2){nearAction='sit';interact.textContent='E · Settle onto the couch';}
      if(p.z< -3.0&&Math.abs(p.x)<2.5){nearAction='board';interact.textContent='E · Read the planning board';}
    }
    interact.hidden=!nearAction;
  }
  function action(a){
    if(a==='sit')changeView('sit');
    if(a==='stand'){changeView('walk');camera.position.set(-1.15,1.65,2.9);pointToward(new THREE.Vector3(0,1.2,-2));}
    if(a==='board')changeView('board');
  }
  interact.onclick=()=>action(nearAction);
  viewport.addEventListener('keydown',e=>{
    if(upgrade?.blocksOriginal)return;
    if(document.querySelector('dialog[open]'))return;
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ','KeyE','Escape'].includes(e.code)) {
      if(e.target.closest('button'))return;
      e.preventDefault();keys.add(e.code);
      if(e.code==='Escape')changeView('overview');
      if(e.code==='KeyE'&&!e.repeat)action(nearAction);
    }
  });
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();dragging=false;});
  document.addEventListener('visibilitychange',()=>{keys.clear();dragging=false;});
  function releaseMovement(){keys.clear();}
  document.querySelectorAll('[data-move]').forEach(b=>{
    b.addEventListener('pointerdown',e=>{e.preventDefault();if(mode!=='walk')changeView('walk');b.setPointerCapture(e.pointerId);keys.add(b.dataset.move);});
    b.addEventListener('pointerup',()=>keys.delete(b.dataset.move));b.addEventListener('pointercancel',releaseMovement);b.addEventListener('lostpointercapture',releaseMovement);
  });
  document.querySelectorAll('[data-look]').forEach(b=>{
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.look==='left'?'LookLeft':'LookRight');});
    b.addEventListener('pointerup',releaseMovement);b.addEventListener('pointercancel',releaseMovement);b.addEventListener('lostpointercapture',releaseMovement);
  });
  canvas.addEventListener('pointerdown',e=>{viewport.focus({preventScroll:true});dragging=true;dragDistance=0;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(upgrade?.blocksOriginal&&mode==='walk')return;
    if(!dragging)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;dragDistance+=Math.abs(dx)+Math.abs(dy);
    if(mode==='overview'){transition=null;orbitTheta-=dx*.005;orbitPhi=clamp(orbitPhi+dy*.005,.3,1.45);camera.position.copy(orbitPosition());camera.lookAt(orbitTarget);}
    else if(mode!=='board'){yaw-=dx*.004;pitch=clamp(pitch-dy*.004,-1.1,1.1);freeLook();}
  });
  function objectAction(object){let p=object;while(p){if(p.userData.role)return {role:p.userData.role};if(p.userData.action)return {action:p.userData.action};p=p.parent;}return null;}
  canvas.addEventListener('pointerup',e=>{
    dragging=false;
    if(upgrade?.manual&&mode!=='overview')return;
    if(dragDistance>5)return;
    const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);
    const hits=raycaster.intersectObjects(world.children,true).filter(hit=>{let node=hit.object;while(node){if(!node.visible)return false;node=node.parent;}return true;});
    for(const hit of hits.slice(0,1)){const a=objectAction(hit.object);if(a?.role)onAgent(a.role);else if(a?.action)action(a.action);}
  });
  canvas.addEventListener('pointercancel',()=>dragging=false);
  canvas.addEventListener('wheel',e=>{if(mode==='overview'){e.preventDefault();transition=null;orbitRadius=clamp(orbitRadius+e.deltaY*.012,10,26);camera.position.copy(orbitPosition());camera.lookAt(orbitTarget);}},{passive:false});
  function resize(){
    const w=viewport.clientWidth,h=viewport.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    studioRenderer.resize(w,h);
    if(mode==='overview'){transition=null;camera.position.copy(orbitPosition());camera.lookAt(orbitTarget);}
    if(mode==='board'){camera.position.set(.15,2.5,-4.84+Math.max(3.5,2.5/camera.aspect));pointToward(new THREE.Vector3(.15,2.67,-4.84));}
  }
  new ResizeObserver(resize).observe(viewport);resize();
  upgrade=createStudioControls({camera,world,inventory,viewport,canvas,renderer,studioRenderer,changeView,getMode:()=>mode,pointToward,onAgent,legacyUse:()=>action(nearAction)});
  document.addEventListener('visibilitychange',()=>{lastTime=performance.now();});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frameId);const loading=document.querySelector('#loading');loading.hidden=false;loading.className='error';loading.textContent='The graphics context was interrupted. Reload the page to return to the room. The planning board still works.';});
  function tick(now) {
    frameId=requestAnimationFrame(tick);const dt=Math.max(0,(now-lastTime)/1000);lastTime=now;
    if(document.hidden)return;
    if(transition){const t=clamp((now-transition.start)/650,0,1),smooth=t*t*(3-2*t);camera.position.lerpVectors(transition.from,transition.to,reduced.matches?1:smooth);camera.lookAt(transition.target);if(t===1||reduced.matches)transition=null;}
    if(!upgrade.blocksOriginal&&mode==='walk'&&!document.querySelector('dialog[open]')) {
      let forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
      let side=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
      const norm=Math.hypot(forward,side)||1;forward/=norm;side/=norm;
      const speed=2.3*dt;move((-Math.sin(yaw)*forward+Math.cos(yaw)*side)*speed,(-Math.cos(yaw)*forward-Math.sin(yaw)*side)*speed);
    }
    if(!upgrade.blocksOriginal&&(mode==='walk'||mode==='sit')&&(keys.has('LookLeft')||keys.has('LookRight')||keys.has('KeyQ'))) {yaw+=(keys.has('LookRight')?-1:1)*dt*1.25;freeLook();}
    updateInteraction();
    upgrade.update(dt,now);night.update(dt,now,camera,mode,reduced.matches);
    canvas.dataset.cityParallax=night.cityMaterial.uniforms.view.value.toArray().map(v=>v.toFixed(3)).join(',');
    canvas.dataset.cityTime=night.cityMaterial.uniforms.time.value.toFixed(3);
    if(!reduced.matches) {
      Object.values(cats).forEach(c=>{
        const t=now/1000+c.phase,typing=c.working&&connected;
        c.head.rotation.y=c.head.userData.attendUntil>now?c.head.userData.lookYaw:Math.sin(t*.65)*.045;c.head.rotation.x=Math.sin(t*.9)*.025;
        c.body.position.y=Math.sin(t*1.7)*.007;c.tail.rotation.y=Math.sin(t*.8)*.045;
        c.paws.forEach((p,i)=>p.position.y=.92+(typing?Math.sin(t*13+i*2)*.018:Math.sin(t*1.7)*.004));
        const blink=Math.sin(t*1.8)> .993;
        // Quiet head motion and paws, with no fake progress generated by animation.
        c.head.scale.y=blink?.97:1;
      });
      steam.forEach((s,i)=>{s.position.y=s.userData.baseY+Math.sin(now*.001+i)*.02;s.material.opacity=.12+Math.sin(now*.0008+i)*.05;});
      toys.forEach((t,i)=>{if(!t.userData.moved)t.position.x=.2+Math.sin(now*.001+i)*.04;});
    }
    canvas.dataset.cameraPosition=camera.position.toArray().map(v=>v.toFixed(3)).join(',');
    canvas.dataset.drawCalls=studioRenderer.render();
  }
  tick(performance.now());document.querySelector('#loading').hidden=true;
  return {
    update(state) {
      upgrade.setState(state);
      drawBoard(state);connected=state.connected;
      activeRole=state.busy?state.activeRole:null;
      for(const [role,c] of Object.entries(cats))c.working=role===activeRole;
      state.cards.forEach(card=>{
        const screen=screens[card.role],content=`${card.status}: ${card.message}`;
        if(screen.userData.last===content)return;
        screen.material.map.dispose();screen.material.map=screenTexture(card.role,content);screen.material.needsUpdate=true;screen.userData.last=content;
      });
    },
  };
}
