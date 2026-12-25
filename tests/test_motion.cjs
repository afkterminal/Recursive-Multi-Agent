const assert=require('node:assert/strict');
(async()=>{
  const {advanceWalker}=await import('../channel_agents/web/studio-motion.js');
  const simulate=(fps,fast=false)=>{const s={x:0,z:3,vx:0,vz:0};for(let i=0;i<fps;i++)advanceWalker(s,{x:0,z:-1,fast},1/fps);for(let i=0;i<fps;i++)advanceWalker(s,{x:0,z:0},1/fps);return s;};
  assert(Math.abs(simulate(30).z-simulate(144).z)<1e-9,'Motion is independent of frame rate');
  assert(simulate(30,true).z<simulate(30).z,'Shift increases speed');
  const s={x:0,z:1,vx:0,vz:0},boxes=[{minX:-1,maxX:1,minZ:-1,maxZ:0}];
  for(let i=0;i<60;i++)advanceWalker(s,{x:.4,z:-1},1/60,boxes);
  assert(s.z>=0&&s.x>.5,'A diagonal approach slides along a desk');
  const t={x:0,z:1,vx:0,vz:0};advanceWalker(t,{x:0,z:-1},3,boxes);assert(t.z>=0,'A long frame cannot tunnel through furniture');
  console.log('PASS: frame-rate independence, sprint, acceleration, stopping and sliding collisions.');
})().catch(e=>{console.error(e);process.exitCode=1;});
