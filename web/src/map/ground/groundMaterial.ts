import * as THREE from 'three';
import { PAVING_MARGIN, PAVING_TEXELS_PER_TILE } from '../buildings/paving.ts';
import type { MapAssets } from '../shared/mapAssets.ts';

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vMapPosition;
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D brushes;
  uniform sampler2D shapeTexture;
  uniform sampler2D coverTexture;
  uniform sampler2D pavingTexture;
  uniform vec4 chunkArea;
  uniform vec3 toSun;
  varying vec3 vMapPosition;

  /** The textures of a chunk have a texel on each border, shared with the next chunk. */
  vec2 chunkTexturePosition(vec2 size) {
    vec2 position = (vMapPosition.xz - chunkArea.xy) / chunkArea.zw;
    return (position * (size - 1.0) + 0.5) / size;
  }

  /** How much the ground bends: positive on the edges and negative in the hollows. */
  float readBend(vec2 position, vec2 texel) {
    return
      texture2D(shapeTexture, position + vec2(texel.x, 0.0)).x -
      texture2D(shapeTexture, position - vec2(texel.x, 0.0)).x +
      texture2D(shapeTexture, position + vec2(0.0, texel.y)).y -
      texture2D(shapeTexture, position - vec2(0.0, texel.y)).y;
  }

  /** How much a place belongs to a stone path. */
  float readPaving(vec2 place) {
    vec2 texel = (place - chunkArea.xy + float(${PAVING_MARGIN})) * float(${PAVING_TEXELS_PER_TILE}) + 0.5;
    return texture2D(pavingTexture, texel / vec2(textureSize(pavingTexture, 0))).r;
  }

  /** Two numbers from 0 to 1 for each stone. */
  vec2 randomStone(vec2 cell) {
    return fract(sin(vec2(dot(cell, vec2(12.71, 31.17)), dot(cell, vec2(26.95, 18.33)))) * 4375.85);
  }
`;

const GROUND_COLOR = /* glsl */ `
  const float STONES_PER_TILE = 2.7;
  vec2 shapeSize = vec2(textureSize(shapeTexture, 0));
  vec2 shapePosition = chunkTexturePosition(shapeSize);
  vec4 shape = texture2D(shapeTexture, shapePosition);
  vec4 cover = texture2D(coverTexture, chunkTexturePosition(vec2(textureSize(coverTexture, 0))));
  vec2 slope = shape.xy * 2.0 - 1.0;
  vec3 groundNormal = vec3(slope.x, sqrt(max(0.02, 1.0 - dot(slope, slope))), slope.y);
  float prominence = shape.z * 2.0 - 1.0;
  float steepness = 1.0 - groundNormal.y;
  float height = vMapPosition.y;
  vec2 place = vMapPosition.xz;

  // Brush strokes, from -0.5 to 0.5. Those of the rock come from three sides, so they do not
  // stretch on the cliffs.
  float grassStroke = texture2D(brushes, place * 0.12).r - 0.5;
  float bigSpots = texture2D(brushes, place * 0.034).b - 0.5;
  float smallSpots = texture2D(brushes, place.yx * 0.09 + 0.3).b - 0.5;
  vec3 sides = pow(abs(groundNormal), vec3(3.0));
  sides /= sides.x + sides.y + sides.z;
  float rockStroke =
    texture2D(brushes, vMapPosition.zy * 0.115).g * sides.x +
    texture2D(brushes, vMapPosition.xz * 0.115).g * sides.y +
    texture2D(brushes, vMapPosition.xy * 0.115).g * sides.z - 0.5;

  // Grass in three greens, with the edges of a brush stroke between them.
  float tone = bigSpots * 1.5 + smallSpots * 0.5 + grassStroke * 0.35;
  vec3 ground = mix(vec3(0.165, 0.285, 0.075), vec3(0.265, 0.385, 0.095), smoothstep(-0.16, -0.04, tone));
  ground = mix(ground, vec3(0.42, 0.47, 0.145), smoothstep(0.17, 0.30, tone));
  ground *= 1.0 + grassStroke * 0.75;

  // The ground of a forest is dark. A pass is half forest and half shore: a path of bare earth.
  float woods = smoothstep(0.30, 0.62, cover.w + smallSpots * 0.35) * (1.0 - smoothstep(0.05, 0.3, cover.z));
  ground = mix(ground, vec3(0.115, 0.235, 0.085) * (1.0 + grassStroke * 0.8), woods * 0.88);
  float path = cover.w * min(1.0, cover.z * 2.0) + smallSpots * 0.35 + grassStroke * 0.2;
  float pathEdge = smoothstep(0.40, 0.56, path) * (1.0 - smoothstep(0.56, 0.64, path));
  vec3 earth = mix(vec3(0.50, 0.315, 0.15), vec3(0.66, 0.45, 0.235), smoothstep(-0.1, 0.2, smallSpots + rockStroke * 0.4));
  ground = mix(ground * (1.0 - pathEdge * 0.4), earth * (1.0 + grassStroke * 0.25), smoothstep(0.56, 0.64, path));

  // Light sand next to the water.
  float beach = smoothstep(0.62, 0.72, cover.z + smallSpots * 0.4);
  beach = max(beach, smoothstep(0.32, 0.22, height + smallSpots * 0.35) * (1.0 - smoothstep(0.4, 0.6, cover.x)));
  vec3 sand = mix(vec3(0.80, 0.63, 0.33), vec3(0.93, 0.80, 0.50), smoothstep(-0.15, 0.2, smallSpots + grassStroke * 0.3));
  ground = mix(ground, sand, beach);

  // Light and shade are painted in flat tones, which makes the big planes of the mountains clear.
  float sunlight = dot(groundNormal, toSun) + rockStroke * 0.42;
  vec3 snow = mix(vec3(0.50, 0.63, 0.85), vec3(0.95, 0.97, 1.0), smoothstep(0.40, 0.56, sunlight));
  // Soft blue spots, so that a flat field of snow is not empty.
  float snowSpots = smoothstep(0.02, 0.10, bigSpots + smallSpots * 0.4 + grassStroke * 0.15);
  vec3 snowField = mix(snow, snow * vec3(0.84, 0.90, 0.98), snowSpots);
  ground = mix(ground, snowField, smoothstep(0.46, 0.54, cover.x + smallSpots * 0.5 + grassStroke * 0.2));

  // The stone path of a city. Whole stones are missing at its edges, so they never show the grid of tiles.
  float paving = readPaving(place);
  if (paving > 0.02) {
    vec2 point = place * STONES_PER_TILE;
    vec2 corner = floor(point);
    float closest = 9.0;
    float next = 9.0;
    vec2 stone = point;
    vec2 chance = vec2(0.0);
    for (int down = -1; down <= 1; down++) {
      for (int right = -1; right <= 1; right++) {
        vec2 cell = corner + vec2(right, down);
        vec2 random = randomStone(cell);
        vec2 center = cell + 0.5 + (random - 0.5) * 0.62;
        float away = distance(point, center);
        if (away < closest) {
          next = closest;
          closest = away;
          stone = center;
          chance = random;
        } else {
          next = min(next, away);
        }
      }
    }
    // Worn earth between the stones, which fades into the grass or the snow.
    vec3 joint = vec3(0.26, 0.20, 0.13) * (1.0 + grassStroke * 0.5);
    ground = mix(ground, joint, smoothstep(0.35, 0.75, paving + grassStroke * 0.4) * 0.9);

    float isLaid = step(0.5, readPaving(stone / STONES_PER_TILE) + (chance.x - 0.5) * 0.5);
    float blur = max(0.07, length(fwidth(point)) * 0.7);
    float inside = next - closest;
    vec3 slab = mix(vec3(0.40, 0.355, 0.30), vec3(0.62, 0.56, 0.47), chance.y);
    slab = mix(slab, vec3(0.44, 0.43, 0.46), step(0.78, chance.x) * 0.7);
    slab *= 1.0 + rockStroke * 0.55;
    // The side that looks at the sun has a light edge, and the other a dark one.
    float facing = dot(normalize(point - stone + 0.0001), normalize(toSun.xz));
    slab *= 1.0 + facing * 0.28 * (1.0 - smoothstep(0.1, 0.36, inside));
    ground = mix(ground, slab, isLaid * smoothstep(0.05, 0.05 + blur, inside));
  }

  // Rock always means that nobody can cross, so it covers all the mountain and nothing else.
  float mountain = smoothstep(0.44, 0.56, cover.y + rockStroke * 0.35);
  if (mountain > 0.0) {
    float bend = readBend(shapePosition, 1.0 / shapeSize);
    vec3 rock = mix(vec3(0.215, 0.20, 0.235), vec3(0.345, 0.315, 0.305), smoothstep(0.20, 0.30, sunlight));
    rock = mix(rock, vec3(0.50, 0.44, 0.385), smoothstep(0.55, 0.66, sunlight));
    rock *= 1.0 + rockStroke * 0.9;
    // Edges are worn and light. Hollows are dark.
    rock = mix(rock, vec3(0.72, 0.63, 0.52), smoothstep(0.16, 0.45, bend + rockStroke * 0.3) * 0.75);
    rock = mix(rock, vec3(0.09, 0.085, 0.135), smoothstep(-0.16, -0.5, bend + rockStroke * 0.2) * 0.55);
    rock *= 1.0 + clamp(prominence, -0.5, 0.3) * 0.7;

    // Thick snow with a clean edge and a blue shade below. It does not hold on the cliffs.
    float snowDepth =
      height + bigSpots * 3.5 + smallSpots * 2.0 + rockStroke * 3.0 + prominence * 2.5 - steepness * 9.0;
    rock = mix(rock, vec3(0.30, 0.36, 0.56), smoothstep(8.5, 9.0, snowDepth) * 0.55);
    rock = mix(rock, snow, smoothstep(9.0, 9.2, snowDepth));

    float mountainEdge = mountain * (1.0 - mountain) * 4.0;
    ground = mix(ground, rock, mountain) * (1.0 - mountainEdge * 0.25);
  }

  // The bottom gets greener as the water gets deeper.
  ground = mix(ground, vec3(0.30, 0.50, 0.42), smoothstep(-0.12, -1.0, height));
  diffuseColor.rgb = ground;
`;

const GROUND_NORMAL = /* glsl */ `
  normal = normalize((viewMatrix * vec4(groundNormal, 0.0)).xyz);
`;

/** Shadows keep some cold light, so they never get black. */
const SHADOW_COLOR = /* glsl */ `
  outgoingLight += diffuseColor.rgb * vec3(0.035, 0.03, 0.075);
  #include <opaque_fragment>
`;

export interface ChunkTextures {
  /** Direction the ground faces (x and z), how much it stands out from its surroundings, and height. */
  shape: THREE.Texture;
  /** How much snow, blocked mountain, shore and forest or pass there is. The rest is grass. */
  cover: THREE.Texture;
  paving: PavingUniform;
}

/** Where the stone paths are. Its texture is replaced when a city changes. */
export interface PavingUniform {
  value: THREE.Texture;
}

/** The ground of one chunk, painted in the graphics card with brush strokes and few, flat colors. */
export function createGroundMaterial(
  assets: MapAssets,
  chunk: ChunkTextures,
  area: THREE.Vector4,
  toSun: THREE.Vector3,
): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.brushes = { value: assets.groundBrushes };
    shader.uniforms.shapeTexture = { value: chunk.shape };
    shader.uniforms.coverTexture = { value: chunk.cover };
    shader.uniforms.pavingTexture = chunk.paving;
    shader.uniforms.chunkArea = { value: area };
    shader.uniforms.toSun = { value: toSun };
    shader.vertexShader =
      VERTEX_SHADER +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMapPosition = (modelMatrix * vec4(position, 1.0)).xyz;',
      );
    shader.fragmentShader =
      FRAGMENT_SHADER +
      shader.fragmentShader
        .replace('#include <map_fragment>', GROUND_COLOR)
        .replace('#include <normal_fragment_maps>', GROUND_NORMAL)
        .replace('#include <opaque_fragment>', SHADOW_COLOR);
  };
  // All the chunks share one program, and each has its own textures.
  material.customProgramCacheKey = () => 'ground';
  return material;
}
