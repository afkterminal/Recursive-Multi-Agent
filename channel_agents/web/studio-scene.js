import * as THREE from './vendor/three.module.js';

// A room object is an assembly (a mug includes its handle), not an individual triangle.
export function makeInventory(world) {
  const objects=[];
  function register(id,name,root,kind='inspect',options={}) {
    if(objects.some(item=>item.id===id))throw Error('Duplicate room object: '+id);
    const item={id,name,root,kind,...options};root.userData.itemId=id;objects.push(item);return item;
  }
  function capture(parent,start,id,name,kind='inspect',options={}) {
    const parts=parent.children.slice(start),group=new THREE.Group();parent.updateWorldMatrix(true,true);
    const bounds=new THREE.Box3();parts.forEach(part=>bounds.union(new THREE.Box3().setFromObject(part)));
    const center=bounds.getCenter(new THREE.Vector3());group.position.copy(parent.worldToLocal(center));parent.add(group);
    parts.forEach(part=>group.attach(part));
    return register(id,name,group,kind,options);
  }
  return {objects,register,capture};
}

export function createNightStudio(api) {
  const {scene,world,mesh,box,ball,cylinder,rod,mat,canvasTexture,inventory,collision}=api;
  const {register,capture}=inventory;
  scene.background=new THREE.Color('#0d1425');scene.fog=new THREE.Fog('#0d1425',42,85);
  scene.add(new THREE.HemisphereLight('#a4b9ec','#6d5740',.95));
  const moonlight=new THREE.DirectionalLight('#9bb7ff',1.7);moonlight.position.set(-8,10,-1);moonlight.castShadow=true;
  Object.assign(moonlight.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.1,far:35});
  moonlight.shadow.mapSize.set(1536,1536);moonlight.shadow.normalBias=.035;moonlight.shadow.bias=-.0002;moonlight.shadow.radius=4;scene.add(moonlight);
  const softFill=new THREE.DirectionalLight('#ffd6a3',.8);softFill.position.set(3,6,6);scene.add(softFill);
  const glow=mat('#ffcc83',{emissive:'#ffb05f',emissiveIntensity:2.3});
  const lights=[];
  function lamp(item,x,y,z,power=8) {
    const light=new THREE.PointLight('#ffc481',power,5,2);light.position.set(x,y,z);world.add(light);lights.push(light);
    item.light=light;item.power=power;item.level=.75;item.on=true;item.materials=[];
    item.root.traverse(m=>{if(m.isMesh&&m.material.emissiveIntensity>1){m.material=m.material.clone();item.materials.push(m.material);}});return light;
  }
  // Layered skyline textures shift at different rates relative to the visitor.
  function skyline(seed,bg) {
    return canvasTexture(1024,512,(c,W,H)=>{
      let n=seed;const rand=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296;};
      c.clearRect(0,0,W,H);
      for(let x=0;x<W;) {
        const w=24+rand()*65,h=80+rand()*230;c.fillStyle=bg;c.fillRect(x,H-h,w,h);
        c.fillStyle='#f2cf90';for(let yy=H-h+12;yy<H-8;yy+=16)for(let xx=x+8;xx<x+w-5;xx+=13)if(rand()>.43)c.fillRect(xx,yy,3,5);
        x+=w+7;
      }
    });
  }
  const far=skyline(719,'#222c49'),near=skyline(925,'#131d32');far.wrapS=near.wrapS=THREE.RepeatWrapping;
  const stars=canvasTexture(1024,512,(c,W,H)=>{
    c.clearRect(0,0,W,H);let n=391;
    for(let i=0;i<160;i++){n=(n*16807)%2147483647;const x=n%W;n=(n*16807)%2147483647;const y=n%340;c.fillStyle=i%3?'#a8bae1':'#e6e9f1';c.fillRect(x,y,i%4?1:2,i%4?1:2);}
    c.fillStyle='#e3e6ef';c.beginPath();c.arc(770,98,27,0,7);c.fill();c.fillStyle='#c9cedf';c.beginPath();c.arc(762,91,6,0,7);c.fill();c.beginPath();c.arc(782,110,9,0,7);c.fill();
  });
  const clouds=canvasTexture(512,256,(c,W,H)=>{
    c.clearRect(0,0,W,H);for(let i=0;i<5;i++){const x=40+i*103,y=65+(i%3)*35,g=c.createRadialGradient(x,y,1,x,y,75);g.addColorStop(0,'#b7c4de55');g.addColorStop(1,'#b7c4de00');c.fillStyle=g;c.fillRect(x-75,y-75,150,150);}
  });clouds.wrapS=THREE.RepeatWrapping;
  const windowGroup=new THREE.Group();windowGroup.position.set(-5.88,2.2,-.7);windowGroup.rotation.y=Math.PI/2;world.add(windowGroup);
  // Thin frame leaves the visible city inset open; it is deliberately an optical portal.
  for(const x of [-1.9,1.9])box(windowGroup,.10,2.2,.12,'#8690a3',x,0,0,.015);
  for(const y of [-1.1,1.1])box(windowGroup,3.9,.10,.12,'#8690a3',0,y,0,.015);
  const cityMaterial=new THREE.ShaderMaterial({uniforms:{farCity:{value:far},nearCity:{value:near},stars:{value:stars},clouds:{value:clouds},time:{value:0},view:{value:new THREE.Vector2()}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 vUv;uniform sampler2D farCity,nearCity,stars,clouds;uniform float time;uniform vec2 view;
      void main(){vec2 uv=vUv;vec3 color=mix(vec3(.13,.15,.25),vec3(.025,.045,.115),uv.y);
      vec4 sky=texture2D(stars,uv+view*.08);color=mix(color,sky.rgb,sky.a);
      vec4 cloud=texture2D(clouds,vec2(uv.x+time*.003+view.x*.10,uv.y));color+=cloud.rgb*cloud.a*.45;
      vec4 a=texture2D(farCity,uv+vec2(view.x*.20,view.y*.10));color=mix(color,a.rgb,a.a);
      vec4 b=texture2D(nearCity,uv+vec2(view.x*.52,view.y*.23-0.15));color=mix(color,b.rgb,b.a);
      gl_FragColor=vec4(color,1.);}`,side:THREE.DoubleSide,toneMapped:false});
  mesh(windowGroup,new THREE.PlaneGeometry(3.7,2.0),cityMaterial,0,0,-.005);
  const sash=new THREE.Group();windowGroup.add(sash);sash.position.x=-1.83;
  box(sash,.045,2,.08,'#a4adbb',1.83,0,.05,.008);box(sash,3.65,.045,.08,'#a4adbb',1.83,0,.05,.008);
  const windowItem=register('window','Panoramic city window',windowGroup,'open',{part:sash,axis:'y',amount:.14,description:'Layered skyline, lit windows, moon and stars. Open the inner sash for a little night air.'});
  box(windowGroup,4,.10,.40,'#aa967e',0,-1.15,.13,.02);
  for(const side of [-1,1]){const start=windowGroup.children.length;box(windowGroup,.26,2.5,.16,'#72788c',side*2,-.08,.08,.06);capture(windowGroup,start,'curtain-'+side,side<0?'Left window curtain':'Right window curtain','curtain',{amount:side*.35});}
  const blind=new THREE.Group();windowGroup.add(blind);
  for(let i=0;i<12;i++)box(blind,3.67,.035,.09,'#a4a0a0',0,.97-i*.165,.09,.005);
  register('blinds','Window blinds',blind,'blinds',{closed:false});blind.scale.y=.08;blind.position.y=.92;
  // Emissive accent strips supply restrained bloom; lights supply actual illumination.
  const stripStart=world.children.length;
  box(world,11.5,.025,.025,glow,0,.17,-4.84,.006);box(world,.025,.025,9.5,glow,-5.83,.17,0,.006);
  capture(world,stripStart,'accent-strips','Warm accent light strips','accent',{materials:[glow]});
  // Coffee corner added beside the existing cabinet, without obstructing the walkway.
  const coffee=new THREE.Group();coffee.position.set(4.4,0,3.25);world.add(coffee);
  const machineStart=coffee.children.length;
  box(coffee,.42,.48,.32,'#3d454a',.14,.98,0,.04);box(coffee,.32,.055,.29,'#8c918d',.14,.78,.09,.015);
  box(coffee,.15,.07,.09,'#c8c9bb',.14,.97,.20,.01);ball(coffee,glow,.27,1.08,.17,.018);
  capture(coffee,machineStart,'coffee-machine','Coffee machine','coffee');
  const jarStart=coffee.children.length;cylinder(coffee,.09,.09,.19,'#aa825d',-.55,.86,0);cylinder(coffee,.10,.10,.04,'#dbc6a0',-.55,.98,0);
  capture(coffee,jarStart,'matcha-tin','Matcha tin','carry',{description:'A tin of ceremonial matcha for the team.'});
  const cupStart=coffee.children.length;cylinder(coffee,.065,.05,.12,'#c8d2ae',-.30,.83,.14);cylinder(coffee,.054,.054,.007,'#72975c',-.30,.894,.14);
  capture(coffee,cupStart,'coffee-cup','Coffee-corner cup','carry');
  const speakerStart=coffee.children.length;box(coffee,.26,.32,.20,'#545d67',.64,.88,0,.035);ball(coffee,'#222c35',.64,.88,.105,.08,.08,.012);
  capture(coffee,speakerStart,'speaker','Quiet music speaker','speaker');
  const boardLamp=new THREE.PointLight('#ffdeb2',5,8,2);boardLamp.position.set(0,3.2,-2.5);scene.add(boardLamp);lights.push(boardLamp);
  const switchStart=world.children.length;box(world,.14,.23,.055,'#b9b6a8',5.3,1.35,-4.88,.015);box(world,.05,.10,.04,'#e0dac8',5.3,1.35,-4.84,.01);
  capture(world,switchStart,'light-switch','Room light switch','switch',{lights});
  // Full room boundaries in first person; retain the established cutaway overview.
  const front=box(world,12,3.8,.12,'#414c5e',0,1.84,5,.01);
  const right=box(world,.12,3.8,10,'#414c5e',6,1.84,0,.01);
  const ceiling=box(world,12,.08,10,'#4b5260',0,3.77,0,.01);
  const door=new THREE.Group();door.position.set(5.86,0,2.0);door.rotation.y=-Math.PI/2;world.add(door);
  box(world,.025,2.32,1.10,'#111b29',5.90,1.16,2.525,.005);
  box(door,1.05,2.3,.09,'#817463',.525,1.15,0,.025);ball(door,'#d8b875',.86,1.05,.07,.04);
  register('door','Studio door',door,'open',{axis:'y',amount:-Math.PI*.4,description:'The studio door opens inward. The room boundary remains in place.'});
  const skyLocal=new THREE.Vector3();
  return {moonlight,lights,lamp,glow,cityMaterial,windowItem,cutaways:[front,right,ceiling],
    update(dt,now,camera,mode,reduced){
      windowGroup.updateWorldMatrix(true,false);skyLocal.copy(camera.position);windowGroup.worldToLocal(skyLocal);
      cityMaterial.uniforms.view.value.set(skyLocal.x*.11,skyLocal.y*.04);
      if(!reduced)cityMaterial.uniforms.time.value+=dt;
      front.visible=right.visible=ceiling.visible=mode!=='overview';
    },
    deskLamp(parent,role){
      const start=parent.children.length;
      cylinder(parent,.10,.10,.025,'#5b635d',.70,.87,.68);rod(parent,[.70,.88,.68],[.70,1.25,.68],.013,'#93947a');
      cylinder(parent,.06,.12,.13,'#b6aa88',.70,1.27,.68);ball(parent,glow,.70,1.21,.68,.075,.018,.075);
      const item=capture(parent,start,'lamp-'+role,role+' desk lamp','light');
      const p=new THREE.Vector3(.70,1.18,.68);parent.updateWorldMatrix(true,false);parent.localToWorld(p);lamp(item,p.x,p.y,p.z,3.8);
      const monitor=inventory.objects.find(i=>i.id==='monitor-'+role),cool=new THREE.PointLight('#a9cbff',.65,2.2,2);
      cool.position.set(0,1.24,.75);parent.add(cool);monitor.light=cool;
    },
  };
}
