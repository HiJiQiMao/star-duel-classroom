// Authored source for storm.min.js. See scripts/bundle-storm.cjs.
// Positions are expressed in half-heights, camera looks along the negative Z axis.
// Each side submits one ribbon mesh and one instanced cloud. No texture downloads.
import { WebGLRenderer, PerspectiveCamera, Scene, BufferGeometry, Float32BufferAttribute,
  ShaderMaterial, AdditiveBlending, DoubleSide, Mesh, InstancedBufferGeometry,
  InstancedBufferAttribute, Vector3, Vector2 } from 'three';

const glsl=`
uniform float uTime, uEnergy, uDirection, uScale, uBurst, uDrive, uKit;
uniform vec2 uCenter;
uniform vec3 uColor, uLight;
varying vec3 vTint;
varying float vPower;
const float tau=6.2831853;
vec3 tint(float f){return mix(uColor,uLight,smoothstep(.25,.97,f));}
`;
const fragment=glsl+`
void main(){
 float p=max(0.,vPower);
 gl_FragColor=vec4(vTint,min(p,1.));
}`;
const filament=glsl+`
attribute vec3 params;
void main(){
 float u=position.x, edge=position.y, lane=position.z;
 float alpha=params.x, rate=params.y, width=params.z;
 float wave=uTime*rate*4.3+alpha;
 float beat=sin(wave+u*9.);
 float radius=uScale*(.09+.22*params.y+.055*beat);
 float flare=pow(clamp(uBurst,0.,1.),.66);
 float a=wave+u*(3.4+params.y*2.)+flare;
 float v=u*(1.-u)*4.;
 float band=width*edge*v*(1.+uDrive*.65);
 vec3 p;
 if(uBurst<=0.){
   // Corkscrews gather at the moving point, stretching into streamers on launch.
   float x= -(1.-u)*(.34+.54*rate+uDrive*1.05);
   float r=(radius+band)*(.12+pow(1.-u,.7));
   p=vec3(x,cos(a)*r,sin(a)*r);
   p.y+=.038*beat*sin(u*6.+uTime*5.)*uScale;
   p.x+=cos(a)*(.22-uDrive*.13)*uScale;
   if(lane<.26){
     p=vec3(cos(a)*radius*.56+band, sin(a)*(radius*1.23+band),sin(a-.45)*radius*.77);
     p.x+=p.z*.34;
   }
 }else{
   float r=(.16+flare*(.36+rate*.46)+band)*uScale;
   p=vec3(r*cos(a),r*sin(a)*(.63+params.x*.056),r*sin(a)*.62);
   p.y+=p.x*sin(alpha)*.59;
   p.z+=.39*flare;
 }
 p.x*=uDirection;
 p.xy+=uCenter*(1.-p.z/3.0);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 vPower=v*uEnergy*(.32+params.z*16.)*(1.-flare*.9);
 vTint=tint(.38+u*.5+.14*beat);
}`;
const scatter=glsl+`
attribute vec4 seed;
void main(){
 float a=seed.x*tau;
 float v=fract(seed.z+uTime*(.26+seed.y*.24));
 float r=seed.y;
 float z=seed.w*2.-1.;
 bool fired=uBurst>0.;
 float u=fired?pow(uBurst,.68):v;
 float phi=a+uTime*(fired?.23:1.9)+u*1.2;
 vec3 axis=normalize(vec3(cos(phi),sin(phi),z));
 vec3 p;
 float spark=step(.83,seed.z);
 float wide=.003+pow(seed.y,4.)*.019;
 float len=wide*(1.8+seed.w*3.);
 if(fired){
   p=axis*(.05+u*(.4+r*1.95));
   p.y-=u*u*.45;
   p.z+=u*.43;
   len*=1.+(1.-u)*1.88;
 }else{
   float q=(.035+.65*r*r)*(1.-u*.81);
   p=vec3(-(1.-v)*(.48+uDrive*1.47)+sin(phi)*.12,cos(phi)*q,sin(phi)*q);
   axis=normalize(vec3(1.,sin(phi)*.29,cos(phi)*.47));
 }
 float spin=seed.x*21.+uTime*5.;
 vec3 side=normalize(cross(axis,vec3(.17,.06,1.)));
 vec3 normal=cross(axis,side);
 vec3 part=position.x*len*axis+(position.y*(side*cos(spin)+normal*sin(spin))+position.z*(normal*cos(spin)-side*sin(spin)))*wide;
 p=(p+part)*uScale;p.x*=uDirection;
 p.xy+=uCenter*(1.-p.z/3.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 vTint=mix(tint(.5+.47*cos(spin+position.z)),vec3(1.,.95,.84),spark*.75);
 vPower=uEnergy*(fired?1.-u*u:sin(v*3.14159))*(.42+.5*abs(position.y)+spark*.5);
}`;
function spiral(){
 const geom=new BufferGeometry(),coords=[],params=[],idx=[];
 for(let j=0;j<14;j++){
  const a=coords.length/3;
  for(let i=0;i<=56;i++){
   for(const sign of [-1,1]){
    coords.push(i/56,sign,j/14);
    params.push(j*2.4%6.283,.64+(j*127%13)*.073,j%4===0?.024:.005+(j%3)*.0021);
   }
   if(i){const n=a+i*2;idx.push(n-2,n-1,n,n-1,n,n+1)}
  }
 }
 geom.setAttribute('position',new Float32BufferAttribute(coords,3));
 geom.setAttribute('params',new Float32BufferAttribute(params,3));
 geom.setIndex(idx);return geom;
}
function facets(){
 const g=new InstancedBufferGeometry();
 g.setAttribute('position',new Float32BufferAttribute([-1,0,0,1,0,0,.14,1,0,.14,-1,0,.14,0,1,.14,0,-1],3));
 g.setIndex([0,2,4,0,4,3,0,3,5,0,5,2,1,4,2,1,3,4,1,5,3,1,2,5]);
 const seeds=new Float32Array(4*360);
 let seed=439025;
 for(let i=0;i<seeds.length;i++){seed=Math.imul(seed,1664525)+1013904223>>>0;seeds[i]=seed/4294967296}
 g.setAttribute('seed',new InstancedBufferAttribute(seeds,4));
 g.instanceCount=360;return g;
}
export function createStorm(canvas,context){
 const renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:false,powerPreference:'high-performance'});
 renderer.setClearColor(0x000000,0);
 const scene=new Scene(),cam=new PerspectiveCamera(36.86989765,1,.1,15);
 cam.position.set(0,0,3);
 const ribbons=spiral(),crystals=facets();
 const materials=[],channels=[];
 for(let i=0;i<2;i++){
  const uniforms={
   uTime:{value:0},uEnergy:{value:0},uDirection:{value:i?-1:1},uScale:{value:1},
   uCenter:{value:new Vector2()},uBurst:{value:0},uDrive:{value:0},uKit:{value:0},
   uColor:{value:new Vector3()},uLight:{value:new Vector3()}
  };
  const meshes=[];
  for(const [geom,vs] of [[ribbons,filament],[crystals,scatter]]){
   const m=new ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fragment,transparent:true,
     side:DoubleSide,depthWrite:false,depthTest:false,blending:AdditiveBlending});
   m.forceSinglePass=true;
   const mesh=new Mesh(geom,m);mesh.frustumCulled=false;scene.add(mesh);meshes.push(mesh);materials.push(m);
  }
  channels.push({uniforms,meshes});
 }
 function rgb(v,s){const n=parseInt(s.slice(1),16);v.set(((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255)}
 return {
  resize(w,h,scale){
   cam.aspect=w/h;cam.updateProjectionMatrix();renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
  },
  prepare(){renderer.compileAsync(scene,cam).catch(()=>{})},
  draw(states,time,w,h){
   for(let i=0;i<2;i++){
    const a=states[i],{uniforms:u,meshes}=channels[i];
    meshes[0].visible=meshes[1].visible=a.power>.01;
    if(!meshes[0].visible)continue;
    u.uTime.value=time;u.uEnergy.value=a.power;
    u.uDrive.value=a.drive;u.uBurst.value=a.burst;u.uScale.value=a.radius*2/h;
    u.uCenter.value.set((a.x*2-w)/h,1-a.y*2/h);
    rgb(u.uColor.value,a.k.color);rgb(u.uLight.value,a.k.light);
   }
   renderer.render(scene,cam);
  },
  dispose(){materials.forEach(m=>m.dispose());crystals.dispose();ribbons.dispose();renderer.dispose()}
 };
}
