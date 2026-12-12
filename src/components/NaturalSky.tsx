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
void main(){
  vDirection=position;
  // Rotation only: camera translation (including the player's late frame update)
  // cannot move the sky. A one-frame lag on a unit sphere caused visible shaking.
  vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);
  gl_Position=clip.xyww;
}`;
const fragmentShader = `
uniform sampler2D cloudMap;
uniform vec3 sunDirection;
uniform float skyTime;
uniform float wetness;
varying vec3 vDirection;
float hashStar(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float crater(vec2 uv,vec2 center,float radius) {
  float d=length(uv-center)/radius;
  return -.22*(1.0-smoothstep(.65,1.0,d))+.09*exp(-pow((d-1.0)*9.0,2.0));
}
void main() {
  vec3 ray=normalize(vDirection);
  float sunHeight=sunDirection.y;
  float daylight=smoothstep(-.16,.25,sunHeight);
  float elevation=max(ray.y,0.0);
  float horizon=pow(1.0-elevation,4.0);
  float sunset=exp(-abs(sunHeight)*9.0);
  float facing=pow(max(dot(ray,normalize(vec3(sunDirection.x,.08,sunDirection.z))),0.0),6.0);
  // A soft, luminous morning blue, fading into the deeper afternoon palette.
  // Positive sun X distinguishes morning from an equally high afternoon sun.
  float morning=smoothstep(.1,.5,sunHeight)*smoothstep(-.05,.3,sunDirection.x);
  vec3 dayZenith=mix(vec3(.025,.28,.72),vec3(.19,.43,.66),morning);
  vec3 dayRim=mix(vec3(.40,.65,.86),vec3(.48,.70,.85),morning);
  vec3 zenith=mix(vec3(.002,.004,.014),dayZenith,daylight);
  vec3 rim=mix(vec3(.015,.027,.06),dayRim,daylight);
  rim=mix(rim,vec3(.95,.22,.065),sunset*facing*.85);
  vec3 sky=mix(zenith,rim,horizon);
  sky+=vec3(.48,.09,.035)*sunset*facing*pow(1.0-elevation,2.0);
  vec3 overcastDay=mix(vec3(.19,.24,.28),vec3(.32,.49,.62),morning);
  sky=mix(sky,mix(vec3(.015,.025,.04),overcastDay,daylight),wetness*mix(.85,.4,morning));
  float sunDot=max(dot(ray,sunDirection),0.0);
  float sunRadius=.018;
  float sunDistance=length(ray-sunDirection);
  float sunAA=max(fwidth(sunDistance),.0002);
  float sunDisc=(1.0-smoothstep(sunRadius-sunAA,sunRadius+sunAA,sunDistance))*smoothstep(-.05,.02,sunHeight);
  float sunLimb=sqrt(max(0.0,1.0-pow(sunDistance/sunRadius,2.0)));
  vec3 sunColor=mix(vec3(1.0,.32,.08),vec3(1.0,.94,.76),smoothstep(.02,.35,sunHeight));
  sky+=sunColor*(sunDisc*(1.25+.65*sunLimb)+exp(-sunDistance*32.0)*.28+pow(sunDot,80.0)*.1)*(1.0-wetness);
  vec3 moonDirection=-sunDirection;
  float moonDot=dot(ray,moonDirection);
  vec3 moonRight=normalize(cross(moonDirection,vec3(0.0,1.0,0.0)));
  vec3 moonUp=cross(moonRight,moonDirection);
  vec2 moonUv=vec2(dot(ray,moonRight),dot(ray,moonUp))/.027;
  float moonRadius=length(moonUv);
  float moonAA=max(fwidth(moonRadius),.003);
  float moonDisc=(1.0-smoothstep(1.0-moonAA,1.0+moonAA,moonRadius))*step(0.0,moonDot)*(1.0-daylight);
  float moonRelief=texture2D(cloudMap,moonUv*.45+.24).r*.22;
  moonRelief+=crater(moonUv,vec2(-.35,.3),.23)+crater(moonUv,vec2(.3,-.2),.3)+crater(moonUv,vec2(-.25,-.5),.14)+crater(moonUv,vec2(.5,.4),.12);
  vec3 moonNormal=vec3(moonUv,sqrt(max(0.0,1.0-dot(moonUv,moonUv))));
  float lunarShade=.15+.85*max(dot(moonNormal,normalize(vec3(-.4,.18,1.0))),0.0);
  sky=mix(sky,vec3(.85,.89,.96)*(.8+moonRelief)*lunarShade,moonDisc*(1.0-wetness));
  sky+=vec3(.04,.06,.10)*pow(max(moonDot,0.0),220.0)*(1.0-daylight)*(1.0-wetness);
  // Antialiased star discs, anchored to viewing direction rather than screen pixels.
  vec2 starGrid=vec2(atan(ray.z,ray.x)/6.2831853+.5,asin(clamp(ray.y,-1.0,1.0))/3.1415927+.5)*vec2(240.0,120.0);
  vec2 starCell=floor(starGrid);
  float starSeed=hashStar(starCell);
  vec2 starCenter=.2+.6*vec2(hashStar(starCell+17.0),hashStar(starCell+43.0));
  float starDistance=length(fract(starGrid)-starCenter);
  float starAA=max(length(fwidth(starGrid)),.025);
  float star=(1.0-smoothstep(.025,.075+starAA,starDistance))*step(.965,starSeed);
  vec3 starColor=mix(vec3(1.0,.84,.68),vec3(.72,.84,1.0),hashStar(starCell+29.0));
  sky+=starColor*star*(.65+.35*sin(skyTime*.6+starSeed*80.0))*(1.0-daylight)*smoothstep(.02,.2,ray.y)*(1.0-wetness)*(1.0-moonDisc);
  vec2 uv=ray.xz/(elevation+.18)*.13+vec2(skyTime*.0014,skyTime*.0006);
  float cloud=texture2D(cloudMap,uv).r*.8+texture2D(cloudMap,uv*2.7).r*.2;
  float coverage=smoothstep(mix(.44,.22,wetness),mix(.65,.49,wetness),cloud)*smoothstep(-.02,.08,ray.y);
  float shading=clamp((cloud-texture2D(cloudMap,uv+sunDirection.xz*.016).r)*4.0+.6,0.0,1.0);
  vec3 cloudColor=mix(vec3(.018,.025,.045),mix(vec3(.42,.49,.58),vec3(.95,.97,1.0),shading),daylight);
  cloudColor=mix(cloudColor,vec3(.9,.34,.16),sunset*facing*.65);
  cloudColor=mix(cloudColor,mix(vec3(.62,.73,.80),vec3(.96,.98,1.0),shading),morning*.55);
  cloudColor*=1.0-wetness*mix(.55,.18,morning);
  sky=mix(sky,cloudColor,coverage*mix(.94,.76,morning));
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
  useFrame(({clock},delta)=>{
    if(!mesh.current)return;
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
