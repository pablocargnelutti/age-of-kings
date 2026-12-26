import * as THREE from 'three';
import type { MapSummary } from '../api/mapApi.ts';
import { DEEPEST, SHALLOWEST, type WetArea } from './groundData.ts';
import { SEA_LEVEL } from './GroundShape.ts';
import type { Ground } from './terrainMesh.ts';

/** How far the open sea goes beyond the map, in tiles. */
const OPEN_SEA = 2000;

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vMapPosition;

  void main() {
    vec4 mapPosition = modelMatrix * vec4(position, 1.0);
    vMapPosition = mapPosition.xz;
    gl_Position = projectionMatrix * viewMatrix * mapPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float time;
  uniform sampler2D waterNormal;
  uniform sampler2D shapeTexture;
  uniform vec4 chunkArea;
  uniform vec2 mapSize;
  uniform vec3 toSun;
  uniform vec3 toCamera;
  varying vec2 vMapPosition;

  vec2 waves(vec2 scale, vec2 speed) {
    return texture2D(waterNormal, vMapPosition * scale + speed * time).xy * 2.0 - 1.0;
  }

  void main() {
    vec2 size = vec2(textureSize(shapeTexture, 0));
    vec2 position = (vMapPosition - chunkArea.xy) / chunkArea.zw;
    float ground = texture2D(shapeTexture, (position * (size - 1.0) + 0.5) / size).a;
    float depth = max(0.0, ${SEA_LEVEL.toFixed(2)} - mix(${DEEPEST.toFixed(1)}, ${SHALLOWEST.toFixed(1)}, ground));
    // Close to the edge of the map the water gets as deep as the open sea, so the edge is not seen.
    vec2 toEdge = min(vMapPosition, mapSize - vMapPosition);
    depth *= mix(4.0, 1.0, smoothstep(0.0, 25.0, min(toEdge.x, toEdge.y)));

    // Waves of several sizes that move in different directions never look repeated.
    vec2 swell = waves(vec2(0.017, 0.021), vec2(0.0021, 0.0013));
    vec2 ripples =
      waves(vec2(0.071), vec2(0.009, 0.004)) +
      waves(vec2(0.113, -0.113), vec2(-0.006, 0.011)) +
      waves(vec2(0.29), vec2(0.014, -0.017)) * 0.6;
    float strength = mix(0.35, 1.0, smoothstep(0.1, 1.5, depth)) * (0.75 + swell.x);
    vec2 tilt = swell * 0.16 + ripples * 0.13 * strength;
    vec3 normal = normalize(vec3(tilt.x, 1.0, tilt.y));

    vec3 shallow = vec3(0.045, 0.235, 0.235);
    vec3 deep = vec3(0.006, 0.040, 0.085);
    vec3 color = mix(shallow, deep, 1.0 - exp(-depth * 1.5));
    color *= 1.0 + swell.y * 0.5;
    float opacity = 1.0 - exp(-depth * 2.6);

    vec3 mirrored = reflect(-toCamera, normal);
    vec3 sky = mix(vec3(0.62, 0.72, 0.80), vec3(0.16, 0.33, 0.58), clamp(mirrored.y, 0.0, 1.0));
    float mirror = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(normal, toCamera)), 5.0);
    color = mix(color, sky, clamp(mirror * 1.6, 0.0, 1.0));

    float glint = pow(max(0.0, dot(normal, normalize(toSun + toCamera))), 260.0);
    color += vec3(1.0, 0.86, 0.62) * glint * 1.4 * smoothstep(0.1, 0.8, depth);

    // Lines of foam that travel to the shore and break there.
    float noise = ripples.x * 0.6 + ripples.y * 0.4;
    float line = sin(depth * 15.0 + time * 0.9 + swell.x * 7.0 + noise * 1.5);
    float foam = smoothstep(0.75, 1.0, line + noise * 0.35) * (1.0 - smoothstep(0.12, 0.62, depth)) * 0.6;
    foam = max(foam, 1.0 - smoothstep(0.015, 0.10, depth + noise * 0.05));
    foam *= smoothstep(0.0, 0.02, depth);
    color = mix(color, vec3(0.80, 0.86, 0.86), foam * 0.8);
    opacity = max(opacity, foam * 0.85);

    gl_FragColor = vec4(color, opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface WaterOptions {
  map: MapSummary;
  waterNormal: THREE.Texture;
  /** Directions from the water. `toCamera` can change later: the water follows it. */
  toSun: THREE.Vector3;
  toCamera: THREE.Vector3;
}

/** The sea and the rivers. Each chunk has its own piece, which knows how deep its water is. */
export class Water {
  /** The sea around the map. */
  readonly openSea: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly time = { value: 0 };
  private readonly options: WaterOptions;
  private readonly bottomlessTexture: THREE.DataTexture;
  private readonly square = new THREE.PlaneGeometry(1, 1)
    .rotateX(-Math.PI / 2)
    .translate(0.5, 0, 0.5);

  constructor(options: WaterOptions) {
    this.options = options;
    this.bottomlessTexture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    this.bottomlessTexture.needsUpdate = true;

    const { width, height } = options.map;
    this.openSea = new THREE.Mesh(
      createFrame(width, height),
      this.createMaterial(this.bottomlessTexture, new THREE.Vector4(0, 0, width, height)),
    );
    this.openSea.position.y = SEA_LEVEL;
  }

  /** Moves the waves. */
  update(seconds: number): void {
    this.time.value = seconds;
  }

  /** The water of one chunk, only as big as its wet area. */
  createMesh(ground: Ground, wetArea: WetArea): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
    const { left, top, right, bottom } = wetArea;
    const mesh = new THREE.Mesh(this.square, this.createMaterial(ground.shapeTexture, ground.area));
    mesh.scale.set(right - left, 1, bottom - top);
    mesh.position.set(left, SEA_LEVEL, top);
    return mesh;
  }

  dispose(): void {
    this.openSea.geometry.dispose();
    this.openSea.material.dispose();
    this.bottomlessTexture.dispose();
    this.square.dispose();
  }

  private createMaterial(shapeTexture: THREE.Texture, area: THREE.Vector4): THREE.ShaderMaterial {
    const { map, waterNormal, toSun, toCamera } = this.options;
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      uniforms: {
        time: this.time,
        waterNormal: { value: waterNormal },
        shapeTexture: { value: shapeTexture },
        chunkArea: { value: area },
        mapSize: { value: new THREE.Vector2(map.width, map.height) },
        toSun: { value: toSun },
        toCamera: { value: toCamera },
      },
    });
  }
}

/** A huge rectangle with a hole in the place of the map. */
function createFrame(width: number, height: number): THREE.BufferGeometry {
  const frame = new THREE.Shape([
    new THREE.Vector2(-OPEN_SEA, -OPEN_SEA),
    new THREE.Vector2(width + OPEN_SEA, -OPEN_SEA),
    new THREE.Vector2(width + OPEN_SEA, height + OPEN_SEA),
    new THREE.Vector2(-OPEN_SEA, height + OPEN_SEA),
  ]);
  frame.holes.push(
    new THREE.Path([
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0, height),
      new THREE.Vector2(width, height),
      new THREE.Vector2(width, 0),
    ]),
  );
  // The shape is drawn facing away from the ground, so it is turned over to be seen from above.
  const geometry = new THREE.ShapeGeometry(frame).rotateX(Math.PI / 2);
  geometry.index!.array.reverse();
  return geometry;
}
