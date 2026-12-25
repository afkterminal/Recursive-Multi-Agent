// Pure motion functions: exact exponential acceleration and short collision sweeps.
export function blocked(x,z,boxes) {
  return x< -5.55||x>5.55||z< -4.55||z>4.55||boxes.some(b=>x>b.minX&&x<b.maxX&&z>b.minZ&&z<b.maxZ);
}
export function advanceWalker(state,input,dt,boxes=[]) {
  const tau=(input.x||input.z) ? .14 : .09;
  const decay=Math.exp(-dt/tau),speed=input.fast?3.9:2.25;
  const length=Math.hypot(input.x,input.z)||1,tx=input.x/length*speed,tz=input.z/length*speed;
  const dx=tx*dt+(state.vx-tx)*tau*(1-decay),dz=tz*dt+(state.vz-tz)*tau*(1-decay);
  state.vx=tx+(state.vx-tx)*decay;state.vz=tz+(state.vz-tz)*decay;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.035)),oldX=state.x,oldZ=state.z;
  for(let i=0;i<steps;i++) {
    if(!blocked(state.x+dx/steps,state.z,boxes))state.x+=dx/steps;
    if(!blocked(state.x,state.z+dz/steps,boxes))state.z+=dz/steps;
  }
  return Math.hypot(state.x-oldX,state.z-oldZ);
}
