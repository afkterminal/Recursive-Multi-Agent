import * as THREE from './vendor/three.module.js';
import {advanceWalker,blocked} from './studio-motion.js';

export function createStudioControls(api) {
  const {camera,world,inventory,viewport,canvas,renderer,studioRenderer,changeView,getMode,pointToward,onAgent}=api;
  const $=s=>document.querySelector(s),params=new URLSearchParams(location.search);
  const stage=Math.max(1,Math.min(3,Number(params.get('stage'))||3));
  $('#test-stage').value=String(stage);$('#test-stage').onchange=e=>{params.set('stage',e.target.value);location.search=params.toString();};
  const objects=inventory.objects,map=new Map(objects.map(i=>[i.id,i]));
  const ray=new THREE.Raycaster(),center=new THREE.Vector3(),direction=new THREE.Vector3(),keys=new Set();
  const walker={x:camera.position.x,z:camera.position.z,vx:0,vz:0};
  let mode=getMode(),yaw=0,pitch=0,drag=false,lastX=0,lastY=0,selected=null,held=null,preview=null,state=null,liveAgentPanel=null;
  let distance=0,stepDistance=0,lastMode=mode,musicPlaying=false,clockTimer=0,fpsTime=0,frames=0,seatExit=new THREE.Vector3(-1.15,1.65,2.9);
  const physics=[],music=new Audio('/audio/night-studio.wav');music.loop=true;music.volume=.12;
  const step=new Audio('/audio/step.wav');step.volume=.23;step.preload='auto';
  const panel=$('#object-panel'),prompt=$('#interact');
  const highlighter=new THREE.Box3Helper(new THREE.Box3(),0xf4cc87);highlighter.visible=false;highlighter.material.depthTest=true;world.add(highlighter);
  objects.forEach(item=>{
    item.startPosition=item.root.position.clone();item.startRotation=item.root.rotation.clone();item.on=item.on??true;item.used=0;
    if(item.part)item.partStart=item.part.rotation.clone();
  });
  function bounds(item){item.root.updateWorldMatrix(true,true);return new THREE.Box3().setFromObject(item.root);}
  function centerOf(item){return bounds(item).getCenter(new THREE.Vector3());}
  function boxes(ignore=null) {
    return objects.filter(i=>i!==ignore&&(['desk','chair','table','cabinet','cat-tree','agent','plant','couch'].includes(i.kind)||i.id==='door'||i.id==='floor-lamp')).map(i=>{
      const b=bounds(i);return {minX:b.min.x-.24,maxX:b.max.x+.24,minZ:b.min.z-.24,maxZ:b.max.z+.24,bounds:b,item:i};
    });
  }
  function say(message){$('#action-notice').textContent=message;}
  function unlock(){if(document.pointerLockElement===canvas)document.exitPointerLock();keys.clear();walker.vx=walker.vz=0;}
  function readAngles(){const e=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');yaw=e.y;pitch=e.x;}
  function look(){camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);}
  function moveCenter(item,to){const from=centerOf(item),pos=item.root.getWorldPosition(new THREE.Vector3()).add(to.clone().sub(from));item.root.position.copy(item.root.parent.worldToLocal(pos));item.root.updateWorldMatrix(true,true);}
  function extents(item){return bounds(item).getSize(new THREE.Vector3()).multiplyScalar(.5);}
  function validCenter(item,p) {
    const e=extents(item);
    if(p.x-e.x< -5.78||p.x+e.x>5.78||p.z-e.z< -4.78||p.z+e.z>4.78||p.y-e.y<-.025||p.y+e.y>3.68)return false;
    const box=new THREE.Box3(p.clone().sub(e).addScalar(.004),p.clone().add(e).addScalar(-.004));
    return !boxes(item).some(b=>b.item!==item.pickSupport&&box.intersectsBox(b.bounds));
  }
  function sweep(item,to) {
    const from=centerOf(item),count=Math.max(1,Math.ceil(from.distanceTo(to)/.025));let last=from;
    for(let i=1;i<=count;i++){const p=from.clone().lerp(to,i/count);if(!validCenter(item,p))break;last=p;}
    moveCenter(item,last);
  }
  function pick(item) {
    if(held)return say('Put down the item you are carrying first.');
    if(!['carry','toy'].includes(item.kind))return;
    physics.splice(0,physics.length,...physics.filter(p=>p.item!==item));
    item.pickSupport=objects.find(i=>i!==item&&['couch','cat-tree','cabinet','table'].includes(i.kind)&&i.root.getObjectById(item.root.id));
    item.root.userData.moved=true;held=item;world.attach(item.root);camera.getWorldDirection(direction);sweep(item,camera.position.clone().addScaledVector(direction,.85).add(new THREE.Vector3(0,-.1,0)));$('#carry-actions').hidden=false;closePanel();say('Carrying '+item.name+'. R rotates, G puts down, T throws gently.');
  }
  function release(throwIt=false) {
    if(!held)return;const item=held;held=null;$('#carry-actions').hidden=true;
    const e=extents(item),p=centerOf(item);
    if(!throwIt){
      let top=-.025;for(const b of boxes(item)){if(!['desk','table','cabinet','couch'].includes(b.item.kind))continue;if(p.x>b.bounds.min.x-e.x*.4&&p.x<b.bounds.max.x+e.x*.4&&p.z>b.bounds.min.z-e.z*.4&&p.z<b.bounds.max.z+e.z*.4&&b.bounds.max.y<=Math.max(p.y-e.y+.12,camera.position.y+.35))top=Math.max(top,b.bounds.max.y);}
      sweep(item,new THREE.Vector3(p.x,top+e.y+.008,p.z));
    }
    delete item.pickSupport;camera.getWorldDirection(direction);physics.push({item,velocity:throwIt?direction.clone().multiplyScalar(1.45).add(new THREE.Vector3(0,.55,0)):new THREE.Vector3()});say(throwIt?'A gentle throw.':'Put down '+item.name+'.');
  }
  function closePanel(){panel.hidden=true;preview=null;liveAgentPanel=null;}
  function rotateHeld(){if(!held)return;const previous=held.root.rotation.y;held.root.rotation.y+=Math.PI/8;if(!validCenter(held,centerOf(held)))held.root.rotation.y=previous;}
  function openPanel(item) {
    unlock();panel.replaceChildren();panel.hidden=false;liveAgentPanel=null;
    const heading=document.createElement('strong');heading.textContent=item.name;panel.append(heading);
    const description=document.createElement('p');description.textContent=item.description||('A '+item.kind+' in the shared studio.');panel.append(description);
    const close=document.createElement('button');close.textContent='Close';close.onclick=closePanel;panel.append(close);
    const actions=actionsFor(item);
    for(const [label,action] of actions){const b=document.createElement('button');b.textContent=label;b.onclick=()=>perform(item,action);panel.append(b);}
    if(['light','switch','accent'].includes(item.kind)) {
      const label=document.createElement('label');label.textContent='Brightness';const range=document.createElement('input');range.type='range';range.min=0;range.max=100;range.value=(item.level??.75)*100;
      range.oninput=()=>{item.level=Number(range.value)/100;if(item.light)item.light.intensity=item.on?item.power*item.level:0;item.lights?.forEach(light=>{light.userData.basePower??=light.intensity;light.intensity=item.on?light.userData.basePower*item.level:0;});item.materials?.forEach(m=>m.emissiveIntensity=item.on?2.3*item.level:0);};label.append(range);panel.append(label);
    }
    if(['agent','desk','nameplate','keyboard'].includes(item.kind)) {
      const role=item.role||item.id.split('-').at(-1);liveAgentPanel={role,node:description};const card=state?.cards.find(c=>c.role===role);description.textContent=card?`${card.name} / ${role} · ${card.status}. ${card.message}`:'The local agent is ready for its next task.';
    }
    if(item.kind==='clock')description.textContent=new Date().toLocaleString();
    if(item.kind==='shelf')description.textContent='Seven individual books. Look at a spine, press E to pick it up, and I to inspect it.';
    if(item.kind==='monitor'){const img=document.createElement('img');img.alt='Live workstation screen';panel.append(img);preview={item,img};refreshPreview();}
    if(item.kind==='carry')description.textContent=item.description||'Pick this item up, rotate it, inspect it, put it on a surface, or throw it gently.';
    return item;
  }
  function refreshPreview(){if(preview?.item.screen?.material.map?.image){preview.img.src=preview.item.screen.material.map.image.toDataURL();}if(liveAgentPanel){const card=state?.cards.find(c=>c.role===liveAgentPanel.role);if(card)liveAgentPanel.node.textContent=`${card.name} / ${liveAgentPanel.role} · ${card.status}. ${card.message}`;}}
  function actionsFor(item) {
    const table={
      carry:[['Pick up','pick'],['Inspect','inspect']],toy:[['Tap toy','tap'],['Pick up','pick']],light:[['On / off','toggle']],accent:[['On / off','toggle']],switch:[['Room lights on / off','toggle']],
      open:[['Open / close','open']],curtain:[['Open / close curtain','open']],blinds:[['Raise / lower blinds','open']],drawer:[['Open / close drawer','open']],
      chair:item.occupied?[['Pull chair','pull'],['Push chair','push']]:[['Sit down','sit'],['Pull chair','pull'],['Push chair','push']],
      couch:[['Sit down','sit']],monitor:[['Zoom into live screen','inspect'],['Power on / off','power']],computer:[['Power on / off','power'],['View live screen','screen']],
      agent:[['Say hello / view live task','hello']],board:[['Read planning board','board']],clock:[['Show real time','inspect']],speaker:[['Play / stop quiet music','music']],coffee:[['Make coffee','brew']],
      plant:[['Turn plant toward the window','turn']],rug:[['Straighten rug','straighten']],art:[['Straighten picture','straighten']],
      table:[['Slide table','slide']],cabinet:[['Inspect cabinet','inspect']],shelf:[['Browse books','inspect']],desk:[['View workstation plan','inspect']],nameplate:[['Read nameplate','inspect']],keyboard:[['Wake workstation','wake']],'cat-tree':[['Rock scratching tree','tap']],
    };return table[item.kind]||[['Inspect','inspect']];
  }
  function perform(item,action=actionsFor(item)[0][1]) {
    item.used++;say(item.name);
    if(action==='pick')return pick(item);
    if(action==='inspect')return openPanel(item);
    if(action==='screen')return openPanel(map.get('monitor-'+item.role));
    if(action==='toggle'){
      item.on=!item.on;
      if(item.light)item.light.intensity=item.on?item.power*item.level:0;
      if(item.kind==='switch')item.lights.forEach(l=>{if(l.userData.previous===undefined)l.userData.previous=l.intensity;l.intensity=item.on?l.userData.previous:0;});
      item.materials?.forEach(m=>m.emissiveIntensity=item.on?2.3:0);say(item.name+(item.on?' on.':' off.'));return;
    }
    if(action==='open'){
      item.open=!item.open;const part=item.part||item.root;
      if(item.kind==='blinds'){part.scale.y=item.open?1:.08;part.position.y=item.open?0:.92;}
      else if(item.kind==='curtain'){part.position.x=item.startPosition.x+(item.open?item.amount:0);part.scale.x=item.open?.5:1;}
      else if(item.kind==='drawer')part.position.z=item.startPosition.z+(item.open?.26:0);
      else part.rotation[item.axis||'y']=(item.part?item.partStart:item.startRotation)[item.axis||'y']+(item.open?(item.amount||.9):0);
      say(item.name+(item.open?' open.':' closed.'));return;
    }
    if(action==='power'||action==='wake'){
      const role=item.role||item.id.split('-').at(-1),monitor=item.kind==='monitor'?item:map.get('monitor-'+role);
      if(monitor){monitor.on=action==='wake'?true:!monitor.on;monitor.screen.visible=monitor.on;if(monitor.light)monitor.light.intensity=monitor.on?.65:0;const pc=map.get('computer-'+role);if(pc)pc.on=monitor.on;say(monitor.name+(monitor.on?' on.':' off.'));}return;
    }
    if(action==='music'){
      if(musicPlaying){music.pause();musicPlaying=false;say('Speaker stopped.');}
      else music.play().then(()=>{musicPlaying=true;say('Quiet original instrumental playing.');}).catch(()=>say('Click Play again to enable browser audio.'));
      item.on=musicPlaying;return;
    }
    if(action==='hello'){
      const local=item.root.worldToLocal(camera.position.clone());item.head.userData.lookYaw=THREE.MathUtils.clamp(Math.atan2(local.x,local.z),-1.2,1.2);item.head.rotation.y=item.head.userData.lookYaw;item.head.userData.attendUntil=performance.now()+6000;openPanel(item);return;
    }
    if(action==='sit'){
      if(item.kind==='couch')changeView('sit');
      else {changeView('sit');const p=centerOf(item);camera.position.set(p.x,1.15,p.z);pointToward(new THREE.Vector3(0,1.3,-2.5));seatExit.set(p.x+.75,1.65,Math.min(4.3,p.z));$('#view-label').textContent='In the visitor chair';}readAngles();return;
    }
    if(action==='board'){changeView('board');return;}
    if(action==='pull'||action==='push'){
      const delta=action==='pull'?-.14:.14,previous=item.root.position.clone();item.root.position.z+=delta;
      const b=bounds(item);if(b.min.z< -4.6||b.max.z>4.6||boxes(item).some(o=>o.item.kind==='desk'&&b.intersectsBox(o.bounds))){item.root.position.copy(previous);return say('The wall or desk stops the chair.');}
      if(item.occupant){item.occupant.position.z+=delta;item.tail.position.z+=delta;}say(item.name+(action==='pull'?' pulled back.':' pushed forward.'));return;
    }
    if(action==='tap'){item.swingUntil=performance.now()+4000;return;}
    if(action==='turn'){item.root.rotation.y+=Math.PI/8;say('Plant rotated toward the window.');return;}
    if(action==='straighten'){item.root.rotation.z=0;item.root.rotation.y=item.kind==='rug'?0:item.startRotation.y;item.root.rotation.x=item.startRotation.x;say(item.name+' straightened.');return;}
    if(action==='slide'){const p=centerOf(item);p.x+=item.slid?-.18:.18;sweep(item,p);item.slid=!item.slid;return;}
    if(action==='brew'){const cup=map.get('coffee-cup');cup.root.traverse(m=>{if(m.isMesh&&m.geometry.type==='CylinderGeometry'){m.material=m.material.clone();m.material.color.set('#a98354');}});say('Coffee prepared in the coffee-corner cup.');return;}
  }
  function hitFromRay() {
    const hits=ray.intersectObjects(world.children,true).filter(h=>{if(h.object===highlighter||isHeld(h.object))return false;let node=h.object;while(node){if(!node.visible)return false;node=node.parent;}return true;});
    const first=hits[0];if(!first||first.distance>2.35)return null;
    let root=first.object;while(root){if(map.has(root.userData.itemId))return map.get(root.userData.itemId);root=root.parent;}return null;
  }
  function isHeld(root){while(root){if(root===held?.root)return true;root=root.parent;}return false;}
  function findLook(){ray.setFromCamera(new THREE.Vector2(),camera);return hitFromRay();}
  function aimAt(item) {
    unlock();changeView('walk');const targets=[item.head?item.head.getWorldPosition(new THREE.Vector3()):item.aimLocal?item.root.localToWorld(item.aimLocal.clone()):centerOf(item)],obstacles=boxes();
    item.root.traverse(m=>{
      if(!m.isMesh||targets.length>12||!m.geometry.attributes.position)return;
      const pos=m.geometry.attributes.position,index=m.geometry.index;
      const point=new THREE.Vector3();for(let i=0;i<3;i++)point.add(new THREE.Vector3().fromBufferAttribute(pos,index?index.getX(i):i));
      targets.push(m.localToWorld(point.multiplyScalar(1/3)));
    });
    let candidate=null,target=targets[0];
    search:for(const p of targets)for(const radius of [1.2,1.6,1.9])for(let i=0;i<32;i++){
      const a=i*Math.PI/16,q=new THREE.Vector3(p.x+Math.sin(a)*radius,1.65,p.z+Math.cos(a)*radius);
      if(blocked(q.x,q.z,obstacles)||q.distanceTo(p)>2.3)continue;
      camera.position.copy(q);pointToward(p);ray.setFromCamera(new THREE.Vector2(),camera);
      if(hitFromRay()===item){candidate=q;target=p;break search;}
    }
    if(candidate)camera.position.copy(candidate);pointToward(target);readAngles();walker.x=camera.position.x;walker.z=camera.position.z;
    closePanel();say('Look for '+item.name+'. Press E to use; F for all actions.');
  }
  function objectList(){
    unlock();const dialog=$('#details');$('#dialog-role').textContent='ROOM INVENTORY';$('#dialog-name').textContent=objects.length+' objects';const body=$('#dialog-body');body.replaceChildren();
    objects.forEach(item=>{const row=document.createElement('p'),b=document.createElement('button');row.textContent=item.name+' · '+actionsFor(item)[0][0]+' ';b.textContent='Find';b.onclick=()=>{dialog.close();aimAt(item);};row.append(b);body.append(row);});dialog.showModal();
  }
  $('#room-objects').onclick=objectList;
  $('#more-actions').onclick=()=>selected&&openPanel(selected);
  $('#carry-rotate').onclick=rotateHeld;$('#carry-drop').onclick=()=>release();$('#carry-throw').onclick=()=>release(true);$('#carry-inspect').onclick=()=>held&&openPanel(held);
  function configure(){const low=$('#graphics').value==='low';studioRenderer.configure(low,$('#bloom').checked);localStorage.setItem('pawspace-graphics',low?'low':'balanced');canvas.dataset.graphics=low?'low':'balanced';}
  try{$('#graphics').value=localStorage.getItem('pawspace-graphics')||'balanced';}catch{}
  $('#graphics').onchange=configure;$('#bloom').onchange=configure;configure();
  $('#head-bob').disabled=$('#footsteps').disabled=stage<2;$('#room-objects').disabled=stage<3;
  $('#control-help').textContent=stage===1?'STEP 1 · Night setting. Original drag-to-look navigation.':stage===2?'STEP 2 · WASD / arrows · Shift faster · Click room to capture mouse · Esc releases it.':'WASD / arrows · Shift · Click to look · E use · F actions · R rotate · G put down · T gentle throw · Esc release';
  canvas.dataset.stage=stage;
  canvas.addEventListener('click',async e=>{
    if(stage<2||getMode()!=='walk')return;
    if(stage===3&&document.pointerLockElement===canvas&&selected){perform(selected);return;}
    if(e.pointerType==='touch'){if(stage===3){const rect=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const item=hitFromRay();if(item)perform(item);}return;}
    try{await canvas.requestPointerLock();}catch{say('Mouse capture unavailable. Drag to look, or use the touch look buttons.');}
  });
  canvas.addEventListener('pointerdown',e=>{if(stage<2)return;drag=true;lastX=e.clientX;lastY=e.clientY;});
  addEventListener('pointerup',()=>drag=false);
  addEventListener('mousemove',e=>{
    if(stage<2||getMode()!=='walk')return;
    if(document.pointerLockElement!==canvas&&!drag)return;
    const dx=document.pointerLockElement===canvas?e.movementX:e.clientX-lastX,dy=document.pointerLockElement===canvas?e.movementY:e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;
    yaw-=dx*.0025;pitch=THREE.MathUtils.clamp(pitch-dy*.0025,-1.30,1.30);look();
  });
  addEventListener('keydown',e=>{
    if(stage<2||document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    if(!viewport.contains(document.activeElement)&&document.pointerLockElement!==canvas)return;
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','KeyE','KeyF','KeyR','KeyG','KeyT','KeyI','Escape'].includes(e.code)){
      e.preventDefault();keys.add(e.code);if(e.repeat)return;
      if(e.code==='Escape'){unlock();closePanel();}
      if(e.code==='KeyE'&&getMode()==='sit'){const exit=seatExit.clone();changeView('walk');camera.position.copy(exit);pointToward(new THREE.Vector3(0,1.2,-2));readAngles();return;}
      if(stage===2&&e.code==='KeyE')api.legacyUse();
      if(stage===3){if(e.code==='KeyE'&&selected)perform(selected);if(e.code==='KeyF'&&selected)openPanel(selected);if(e.code==='KeyR')rotateHeld();if(e.code==='KeyG')release();if(e.code==='KeyT')release(true);if(e.code==='KeyI'&&held)openPanel(held);}
    }
  });
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();walker.vx=walker.vz=0;});
  document.addEventListener('visibilitychange',()=>{keys.clear();walker.vx=walker.vz=0;music.pause();musicPlaying=false;});
  for(const b of document.querySelectorAll('[data-move],[data-look]')){
    b.addEventListener('pointerdown',e=>{if(stage<2)return;e.preventDefault();if(getMode()!=='walk')changeView('walk');keys.add(b.dataset.move||('look-'+b.dataset.look));});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.clear());
  }
  prompt.addEventListener('click',e=>{if(stage===3&&selected){e.stopImmediatePropagation();perform(selected);}},true);
  const result={stage,get blocksOriginal(){return stage>=2;},get manual(){return stage>=3;},
    onView(next){mode=next;lastMode=next;unlock();closePanel();readAngles();walker.x=camera.position.x;walker.z=camera.position.z;if(next==='sit')seatExit.set(-1.15,1.65,2.9);if(stage>=2&&next==='walk')$('#room-hint').textContent='WASD / arrows · Shift faster · Click to look · Esc releases mouse';},
    setState(next){state=next;refreshPreview();},
    update(dt,now){
      mode=getMode();if(mode!==lastMode){unlock();closePanel();readAngles();walker.vx=walker.vz=0;lastMode=mode;}
      if(stage>=2&&mode==='walk'&&!document.querySelector('dialog[open]')&&panel.hidden){
        const forward=+(keys.has('KeyW')||keys.has('ArrowUp'))-+(keys.has('KeyS')||keys.has('ArrowDown'));
        const side=+(keys.has('KeyD')||keys.has('ArrowRight'))-+(keys.has('KeyA')||keys.has('ArrowLeft'));
        if(keys.has('look-left')||keys.has('look-right')){yaw+=(keys.has('look-left')?1:-1)*dt;look();}
        walker.x=camera.position.x;walker.z=camera.position.z;
        const traveled=advanceWalker(walker,{x:-Math.sin(yaw)*forward+Math.cos(yaw)*side,z:-Math.cos(yaw)*forward-Math.sin(yaw)*side,fast:keys.has('ShiftLeft')||keys.has('ShiftRight')},dt,boxes());
        camera.position.x=walker.x;camera.position.z=walker.z;distance+=traveled;stepDistance+=traveled;
        camera.position.y=1.65+($('#head-bob').checked&&!matchMedia('(prefers-reduced-motion: reduce)').matches?Math.sin(distance*8)*Math.min(.008,traveled*.8):0);
        if($('#footsteps').checked&&stepDistance>.72){stepDistance=0;const sound=step.cloneNode();sound.volume=.23;sound.play().catch(()=>{});}
      }
      if(stage===3){
        selected=(mode==='walk'||mode==='sit')&&!held?findLook():null;
        highlighter.visible=!!selected;$('#more-actions').hidden=!selected;
        if(selected){highlighter.box.copy(bounds(selected));prompt.textContent='E · '+selected.name+' — '+actionsFor(selected)[0][0];prompt.hidden=false;}else if(mode!=='sit')prompt.hidden=true;
      if(held){camera.getWorldDirection(direction);const p=camera.position.clone().addScaledVector(direction,.85);p.y-=.10;sweep(held,p);}
      }
      let remaining=Math.min(dt,.25);
      while(remaining>0){const delta=Math.min(remaining,1/120);remaining-=delta;
        for(let i=physics.length-1;i>=0;i--){const p=physics[i],position=centerOf(p.item),before=position.clone();p.velocity.y-=5*delta;
          for(const axis of ['x','y','z']){const next=position.clone();next[axis]+=p.velocity[axis]*delta;if(validCenter(p.item,next))position.copy(next);else {p.velocity[axis]*=axis==='y'?-.13:-.22;if(Math.abs(p.velocity[axis])<.08)p.velocity[axis]=0;}}
          moveCenter(p.item,position);p.velocity.x*=Math.exp(-delta*1.2);p.velocity.z*=Math.exp(-delta*1.2);
          if(position.distanceToSquared(before)<1e-10&&p.velocity.length()<.08)physics.splice(i,1);
        }
      }
      const time=new Date();for(const item of objects){if(item.kind==='clock'){item.hourHand.rotation.z=-(time.getHours()%12+time.getMinutes()/60)*Math.PI/6;item.minuteHand.rotation.z=-(time.getMinutes()+time.getSeconds()/60)*Math.PI/30;}if(item.swingUntil>now){item.swinging=true;item.root.rotation.z=Math.sin(now*.008)*(item.kind==='cat-tree'?.025:.24);}else if(item.swinging){item.root.rotation.z=item.startRotation.z;item.swinging=false;}}
      clockTimer+=dt;if(clockTimer>.5){clockTimer=0;refreshPreview();}
      frames++;fpsTime+=dt;if(fpsTime>=1){$('#performance').textContent=Math.round(frames/fpsTime)+' FPS';frames=0;fpsTime=0;}
      canvas.dataset.selectedObject=selected?.id||'';canvas.dataset.heldObject=held?.id||'';canvas.dataset.pointerLocked=String(document.pointerLockElement===canvas);
    },
  };
  if(params.get('test')==='1')window.__studioTest={objects,aimAt:id=>aimAt(map.get(id)),use:(id,action)=>perform(map.get(id),action),drop:release,close:closePanel,advance:dt=>result.update(dt,performance.now()),screenPoint:id=>{const item=map.get(id),p=(item.head?item.head.getWorldPosition(new THREE.Vector3()):centerOf(item)).project(camera);return {x:(p.x+1)*canvas.clientWidth/2,y:(1-p.y)*canvas.clientHeight/2};},snapshot:()=>({stage,selected:selected?.id,held:held?.id,objects:objects.map(i=>({id:i.id,name:i.name,kind:i.kind,actions:actionsFor(i).map(a=>a[0]),used:i.used,position:centerOf(i).toArray(),open:!!i.open,on:i.on})),camera:camera.position.toArray()})};
  return result;
}
