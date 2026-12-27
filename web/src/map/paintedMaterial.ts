import * as THREE from 'three';

/** Light on the outline, which separates each model from what is behind. */
const OUTLINE_LIGHT = /* glsl */ `
  float outline = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
  outgoingLight += diffuseColor.rgb * (vec3(0.05, 0.04, 0.095) + vec3(0.34, 0.34, 0.42) * outline);
  #include <opaque_fragment>
`;

/** Brush strokes over the colors of the model. */
export function createPaintedMaterial(brushes: THREE.Texture, tint = new THREE.Color('white')): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ map: brushes, vertexColors: true, color: tint });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', OUTLINE_LIGHT);
  };
  material.customProgramCacheKey = () => 'painted';
  return material;
}
