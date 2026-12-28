import * as THREE from 'three';
import type { MapSummary } from '../../api/mapApi.ts';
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
  uniform sampler2D shapeTexture;
  uniform vec4 chunkArea;
  uniform vec2 mapSize;
  varying vec2 vMapPosition;

  vec2 randomAt(vec2 place) {
    place = vec2(dot(place, vec2(127.1, 311.7)), dot(place, vec2(269.5, 183.3)));
    return fract(sin(place) * 43758.5453);
  }

  float smoothRandomAt(vec2 place) {
    vec2 cell = floor(place);
    vec2 inside = fract(place);
    inside = inside * inside * (3.0 - 2.0 * inside);
    return mix(
      mix(randomAt(cell).x, randomAt(cell + vec2(1.0, 0.0)).x, inside.x),
      mix(randomAt(cell + vec2(0.0, 1.0)).x, randomAt(cell + vec2(1.0, 1.0)).x, inside.x),
      inside.y
    );
  }

  /** Distance to the lines of a net that never stops moving, like light on the water. */
  float distanceToNet(vec2 place) {
    vec2 cell = floor(place);
    vec2 inside = fract(place);
    float closest = 9.0;
    float second = 9.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 neighbor = vec2(x, y);
        vec2 point = 0.5 + 0.38 * sin(time * 0.7 + 6.28 * randomAt(cell + neighbor));
        float distance = length(neighbor + point - inside);
        if (distance < closest) {
          second = closest;
          closest = distance;
        } else if (distance < second) {
          second = distance;
        }
      }
    }
    return second - closest;
  }

  void main() {
    vec2 size = vec2(textureSize(shapeTexture, 0));
    vec2 position = (vMapPosition - chunkArea.xy) / chunkArea.zw;
    float ground = texture2D(shapeTexture, (position * (size - 1.0) + 0.5) / size).a;
    float depth = max(0.0, ${SEA_LEVEL.toFixed(2)} - mix(${DEEPEST.toFixed(1)}, ${SHALLOWEST.toFixed(1)}, ground));
    // Close to the edge of the map the water gets as deep as the open sea, so the edge is not seen.
    vec2 toEdge = min(vMapPosition, mapSize - vMapPosition);
    depth = mix(4.0, depth, smoothstep(0.0, 25.0, min(toEdge.x, toEdge.y)));

    float ripples =
      smoothRandomAt(vMapPosition * 0.5 + time * 0.1) * 0.6 +
      smoothRandomAt(vMapPosition * 1.7 - time * 0.2) * 0.4;

    // Three flat colors, from the shore to the deep water, with wavy edges.
    float paintedDepth = depth + (ripples - 0.5) * 0.35;
    vec3 color = mix(vec3(0.22, 0.55, 0.50), vec3(0.055, 0.335, 0.42), smoothstep(0.12, 0.75, paintedDepth));
    color = mix(color, vec3(0.018, 0.215, 0.40), smoothstep(0.9, 2.3, paintedDepth));
    float bigSpots = smoothRandomAt(vMapPosition * 0.13 + 20.0);
    color *= 0.88 + 0.24 * bigSpots;

    float net = 1.0 - smoothstep(0.02, 0.10, distanceToNet(vMapPosition * 0.62 + ripples * 0.5));
    color += vec3(0.08, 0.13, 0.12) * net * smoothstep(0.35, 0.7, bigSpots + ripples * 0.3) * 0.8;

    // White foam on the shore, and a thin line that goes away from it again and again.
    float shoreDepth = depth + (ripples - 0.5) * 0.16;
    float foam = 1.0 - smoothstep(0.10, 0.13, shoreDepth);
    float progress = fract(time * 0.12 + ripples * 0.15);
    float line = 1.0 - smoothstep(0.018, 0.035, abs(shoreDepth - 0.15 - progress * 0.45));
    line *= (1.0 - progress) * step(0.32, smoothRandomAt(vMapPosition * 1.1 + 7.0));
    color = mix(color, vec3(0.93, 0.985, 0.96), max(foam, line * 0.85));

    float opacity = 0.42 + smoothstep(0.0, 0.5, depth) * 0.5 + smoothstep(0.8, 1.6, depth) * 0.08;
    gl_FragColor = vec4(color, max(opacity, max(foam, line) * 0.95));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** The sea and the rivers. Each chunk has its own piece, which knows how deep its water is. */
export class Water {
  /** The sea around the map. */
  readonly openSea: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly time = { value: 0 };
  private readonly map: MapSummary;
  private readonly bottomlessTexture: THREE.DataTexture;
  private readonly square = new THREE.PlaneGeometry(1, 1)
    .rotateX(-Math.PI / 2)
    .translate(0.5, 0, 0.5);

  constructor(map: MapSummary) {
    this.map = map;
    this.bottomlessTexture = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    this.bottomlessTexture.needsUpdate = true;

    const { width, height } = map;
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
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      uniforms: {
        time: this.time,
        shapeTexture: { value: shapeTexture },
        chunkArea: { value: area },
        mapSize: { value: new THREE.Vector2(this.map.width, this.map.height) },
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
