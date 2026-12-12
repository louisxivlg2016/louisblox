import { MeshLambertMaterial } from 'three';
import type { MeshLambertMaterialParameters } from 'three';

const waterTime = { value: 0 };
export function updateWaterTime(seconds: number) { waterTime.value = seconds; }

// Animate light on the existing water faces, never their positions. Shorelines,
// voxel collisions and the calm-water simulation therefore stay exactly fixed.
export function createWaterMaterial(parameters: MeshLambertMaterialParameters = {}) {
  const material = new MeshLambertMaterial({ ...parameters, transparent: true, opacity: 0.78, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.waterTime = waterTime;
    shader.vertexShader = `varying vec3 vWaterPosition; varying float vWaterTop;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vWaterPosition = (modelMatrix * vec4(position, 1.0)).xyz;
      vWaterTop = max(normal.y, 0.0);
    `);
    shader.fragmentShader = `uniform float waterTime; varying vec3 vWaterPosition; varying float vWaterTop;\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float ripple = sin(vWaterPosition.x * 2.1 + vWaterPosition.z * 1.3 - waterTime * 1.15);
      float crossing = sin(vWaterPosition.z * 3.6 - vWaterPosition.x * 0.7 + waterTime * 0.8);
      float crest = smoothstep(0.72, 1.0, ripple * 0.75 + crossing * 0.25);
      diffuseColor.rgb *= 1.0 + vWaterTop * (ripple * 0.055 + crossing * 0.025);
      diffuseColor.rgb += vWaterTop * crest * vec3(0.018, 0.035, 0.04);
    `);
  };
  material.customProgramCacheKey = () => 'contained-water-ripples-v1';
  return material;
}
