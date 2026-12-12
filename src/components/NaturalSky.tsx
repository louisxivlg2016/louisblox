import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useQueryFirst } from 'koota/react';
import { BackSide, DataTexture, LinearFilter, RepeatWrapping, RGBAFormat, ShaderMaterial, Vector3 } from 'three';
import type { Mesh } from 'three';
import { Environment } from '../game/traits';

let cloudTexture: DataTexture | undefined;
function clouds() {
  if (cloudTexture) return cloudTexture;
  const size = 128, data = new Uint8Array(size * size * 4);
  const hash = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
  const noise = (x: number, y: number, period: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const at = (dx: number, dy: number) => hash((ix + dx) % period, (iy + dy) % period);
    return (at(0, 0) * (1-u) + at(1, 0) * u) * (1-v) + (at(0, 1) * (1-u) + at(1, 1) * u) * v;
  };
  for (let y=0;y<size;y++) for(let x=0;x<size;x++) {
    let value=0, weight=.55;
    for(let octave=0;octave<4;octave++) { const period=4*2**octave;value+=noise(x/size*period,y/size*period,period)*weight;weight*=.5; }
    const index=(y*size+x)*4;data[index]=data[index+1]=data[index+2]=Math.round(value*255);data[index+3]=255;
  }
  cloudTexture = new DataTexture(data,size,size,RGBAFormat);
  cloudTexture.wrapS=cloudTexture.wrapT=RepeatWrapping;
  cloudTexture.magFilter=cloudTexture.minFilter=LinearFilter;
  cloudTexture.needsUpdate=true;
  return cloudTexture;
}

const vertexShader = `varying vec3 vDirection;
void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position.z=gl_Position.w;}`;
const fragmentShader = `
uniform sampler2D cloudMap;
uniform vec3 sunDirection;
uniform float skyTime;
uniform float wetness;
varying vec3 vDirection;
void main() {
  vec3 ray=normalize(vDirection);
  float sunHeight=sunDirection.y;
  float daylight=smoothstep(-.16,.25,sunHeight);
  float elevation=max(ray.y,0.0);
  float horizon=pow(1.0-elevation,4.0);
  float sunset=exp(-abs(sunHeight)*9.0);
  float facing=pow(max(dot(ray,normalize(vec3(sunDirection.x,.08,sunDirection.z))),0.0),6.0);
  vec3 zenith=mix(vec3(.002,.004,.014),vec3(.025,.22,.54),daylight);
  vec3 rim=mix(vec3(.015,.027,.06),vec3(.45,.64,.76),daylight);
  rim=mix(rim,vec3(.95,.22,.065),sunset*facing*.85);
  vec3 sky=mix(zenith,rim,horizon);
  sky+=vec3(.48,.09,.035)*sunset*facing*pow(1.0-elevation,2.0);
  sky=mix(sky,mix(vec3(.015,.025,.04),vec3(.19,.24,.28),daylight),wetness*.85);
  float sunDot=max(dot(ray,sunDirection),0.0);
  float sunDisc=smoothstep(.99975,.9999,sunDot)*smoothstep(-.05,.02,sunHeight);
  sky+=mix(vec3(1.0,.28,.08),vec3(1.0,.9,.65),smoothstep(.02,.35,sunHeight))*(sunDisc*2.0+pow(sunDot,80.0)*.22)*(1.0-wetness);
  vec3 moonDirection=-sunDirection;
  float moonDot=dot(ray,moonDirection);
  float moonDisc=smoothstep(.9995,.99965,moonDot)*(1.0-daylight);
  vec3 moonRight=normalize(cross(moonDirection,vec3(0.0,1.0,0.0)));
  vec3 moonUp=cross(moonRight,moonDirection);
  vec2 moonUv=vec2(dot(ray,moonRight),dot(ray,moonUp))*27.0;
  float craters=texture2D(cloudMap,moonUv*.8+.24).r;
  float lunarShade=smoothstep(-.82,.15,moonUv.x);
  sky+=vec3(.65,.72,.83)*moonDisc*(.45+craters*.55)*lunarShade*(1.0-wetness);
  sky+=vec3(.055,.075,.12)*pow(max(moonDot,0.0),220.0)*(1.0-daylight)*(1.0-wetness);
  vec2 starCell=floor(ray.xz/(abs(ray.y)+.2)*650.0);
  float star=fract(sin(dot(starCell,vec2(127.1,311.7)))*43758.5453);
  sky+=vec3(.7,.8,1.0)*smoothstep(.9985,1.0,star)*(1.0-daylight)*smoothstep(.04,.3,ray.y)*(1.0-wetness);
  vec2 uv=ray.xz/(elevation+.18)*.13+vec2(skyTime*.0014,skyTime*.0006);
  float cloud=texture2D(cloudMap,uv).r*.8+texture2D(cloudMap,uv*2.7).r*.2;
  float coverage=smoothstep(mix(.44,.22,wetness),mix(.65,.49,wetness),cloud)*smoothstep(-.02,.08,ray.y);
  float shading=clamp((cloud-texture2D(cloudMap,uv+sunDirection.xz*.016).r)*4.0+.6,0.0,1.0);
  vec3 cloudColor=mix(vec3(.018,.025,.045),mix(vec3(.42,.49,.58),vec3(.95,.97,1.0),shading),daylight);
  cloudColor=mix(cloudColor,vec3(.9,.34,.16),sunset*facing*.65);
  cloudColor*=1.0-wetness*.55;
  sky=mix(sky,cloudColor,coverage*.94);
  gl_FragColor=vec4(sky,1.0);
  #include <colorspace_fragment>
}`;

// One sky draw and a shared 128px cloud texture; no volumetric ray marching,
// extra lights or full-screen postprocessing on the laptop GPU.
export function NaturalSky({ visible }: { visible: boolean }) {
  const environment=useQueryFirst(Environment), mesh=useRef<Mesh>(null);
  const material=useMemo(()=>new ShaderMaterial({
    uniforms:{cloudMap:{value:clouds()},sunDirection:{value:new Vector3(0,1,0)},skyTime:{value:0},wetness:{value:0}},
    vertexShader,fragmentShader,side:BackSide,depthWrite:false,toneMapped:false,
  }),[]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({camera,clock},delta)=>{
    if(!mesh.current)return;
    mesh.current.position.copy(camera.position);
    const state=environment?.get(Environment);
    if(!state)return;
    const angle=(state.dayProgress-.25)*Math.PI*2;
    material.uniforms.sunDirection.value.set(Math.cos(angle),Math.sin(angle),-.5).normalize();
    material.uniforms.skyTime.value=clock.elapsedTime;
    material.uniforms.wetness.value+=((state.weather==='clear'?0:1)-material.uniforms.wetness.value)*(1-Math.exp(-delta*.7));
  });
  return <mesh ref={mesh} name="natural-sky" visible={visible} renderOrder={-1000} frustumCulled={false} material={material}>
    <sphereGeometry args={[1,32,16]} />
  </mesh>;
}
