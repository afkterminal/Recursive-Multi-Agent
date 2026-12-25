import * as THREE from './vendor/three.module.js';

// Quarter-resolution, separable bloom. Low graphics uses the original direct renderer.
export function createStudioRenderer(renderer,scene,camera,moonlight) {
  let enabled=true,bloom=true,w=1,h=1;
  const pointLights=[];scene.traverse(o=>{if(o.isPointLight)pointLights.push(o);});
  const target=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType});
  const a=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false}),b=a.clone();
  const quadScene=new THREE.Scene(),quadCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const vertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const threshold=new THREE.ShaderMaterial({uniforms:{image:{value:target.texture}},vertexShader:vertex,fragmentShader:'varying vec2 vUv;uniform sampler2D image;void main(){vec3 c=texture2D(image,vUv).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.6,l),1.);}',depthTest:false,depthWrite:false});
  const blur=new THREE.ShaderMaterial({uniforms:{image:{value:a.texture},direction:{value:new THREE.Vector2()}},vertexShader:vertex,fragmentShader:'varying vec2 vUv;uniform sampler2D image;uniform vec2 direction;void main(){vec3 c=texture2D(image,vUv).rgb*.227027;c+=(texture2D(image,vUv+direction*1.384615).rgb+texture2D(image,vUv-direction*1.384615).rgb)*.316216;c+=(texture2D(image,vUv+direction*3.230769).rgb+texture2D(image,vUv-direction*3.230769).rgb)*.070270;gl_FragColor=vec4(c,1.);}',depthTest:false,depthWrite:false});
  const composite=new THREE.ShaderMaterial({uniforms:{image:{value:target.texture},glow:{value:a.texture},strength:{value:.13}},vertexShader:vertex,fragmentShader:`varying vec2 vUv;uniform sampler2D image,glow;uniform float strength;
    void main(){vec3 c=texture2D(image,vUv).rgb+texture2D(glow,vUv).rgb*strength;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));gl_FragColor=vec4(c,1.);}`,depthTest:false,depthWrite:false,toneMapped:false});
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),threshold);quadScene.add(quad);
  function pass(material,destination){quad.material=material;renderer.setRenderTarget(destination);renderer.render(quadScene,quadCamera);}
  const result={
    resize(width,height){w=width;h=height;const ratio=renderer.getPixelRatio();target.setSize(Math.max(1,w*ratio),Math.max(1,h*ratio));a.setSize(Math.max(1,w*ratio/4),Math.max(1,h*ratio/4));b.setSize(a.width,a.height);},
    configure(low,useBloom=true){enabled=!low;bloom=useBloom;pointLights.length=0;scene.traverse(o=>{if(o.isPointLight)pointLights.push(o);});renderer.setPixelRatio(low?1:Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=!low;moonlight.shadow.mapSize.set(low?512:1536,low?512:1536);renderer.setSize(w,h,false);result.resize(w,h);},
    render(){
      if(!enabled){const nearest=pointLights.filter(l=>l.intensity>0).sort((a,b)=>a.getWorldPosition(new THREE.Vector3()).distanceToSquared(camera.position)-b.getWorldPosition(new THREE.Vector3()).distanceToSquared(camera.position)).slice(0,3);pointLights.forEach(light=>light.visible=nearest.includes(light));}
      else pointLights.forEach(light=>light.visible=true);
      if(!enabled||!bloom){renderer.setRenderTarget(null);renderer.render(scene,camera);return renderer.info.render.calls;}
      renderer.setRenderTarget(target);renderer.render(scene,camera);const calls=renderer.info.render.calls;
      pass(threshold,a);blur.uniforms.image.value=a.texture;blur.uniforms.direction.value.set(1/a.width,0);pass(blur,b);
      blur.uniforms.image.value=b.texture;blur.uniforms.direction.value.set(0,1/a.height);pass(blur,a);pass(composite,null);return calls+4;
    },
  };return result;
}
