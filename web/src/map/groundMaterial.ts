import * as THREE from 'three';
import { type MapAssets, PHOTO_SIZE } from './mapAssets.ts';

/** Height below which the water hides the ground. */
const DEEPEST_VISIBLE = -2;

const VERTEX_SHADER = /* glsl */ `
  varying vec3 vMapPosition;
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2DArray groundPhotos;
  uniform sampler2D rockNormal;
  uniform sampler2D shapeTexture;
  uniform sampler2D coverTexture;
  uniform vec4 chunkArea;
  varying vec3 vMapPosition;

  const float GRASS = 0.0;
  const float SNOW = 1.0;
  const float ROCK = 2.0;
  const float SHORE = 3.0;
  const float FOREST = 4.0;

  const float ROCK_SCALE = 0.13;

  /** The textures of a chunk have a texel on each border, shared with the next chunk. */
  vec4 readChunkTexture(sampler2D chunkTexture) {
    vec2 size = vec2(textureSize(chunkTexture, 0));
    vec2 position = (vMapPosition.xz - chunkArea.xy) / chunkArea.zw;
    return texture2D(chunkTexture, (position * (size - 1.0) + 0.5) / size);
  }

  /**
   * Reading photos is what costs the most, so each place reads only the ones that show there.
   * Inside an "if", the graphics card cannot choose the size of the photo to read by itself.
   * "detail" is that size for a photo as big as one tile, and "scale" the photos that fit in a tile.
   */
  vec3 readPhoto(float layer, vec2 position, float scale, float detail) {
    return textureLod(groundPhotos, vec3(position * scale, layer), detail + log2(scale)).rgb;
  }

  vec2 readBumps(vec2 position, float scale, float detail) {
    return textureLod(rockNormal, position * scale, detail + log2(scale)).xy * 2.0 - 1.0;
  }

  float brightness(vec3 color) {
    return dot(color, vec3(0.3, 0.6, 0.1));
  }
`;

const GROUND_COLOR = /* glsl */ `
  vec4 shape = readChunkTexture(shapeTexture);
  vec2 slope = shape.xy * 2.0 - 1.0;
  vec3 groundNormal = vec3(slope.x, sqrt(max(0.02, 1.0 - dot(slope, slope))), slope.y);
  float pixelWidth = length(dFdx(vMapPosition));
  float pixelHeight = length(dFdy(vMapPosition));
  float detail = log2(${PHOTO_SIZE.toFixed(1)} * sqrt(pixelWidth * pixelHeight));
  float height = vMapPosition.y;
  float bumpStrength = 0.0;
  vec2 rockBumps = vec2(0.0);

  // The bottom of deep water cannot be seen.
  vec3 ground = vec3(0.06, 0.05, 0.03);
  if (height > ${DEEPEST_VISIBLE.toFixed(1)}) {
    vec4 cover = readChunkTexture(coverTexture);
    float prominence = shape.z * 2.0 - 1.0;
    vec2 place = vMapPosition.xz;

    // Large, soft spots, so that the photos do not look repeated from far away.
    float spots =
      brightness(readPhoto(GRASS, place, 0.013, detail)) +
      brightness(readPhoto(ROCK, place.yx, 0.021, detail));
    spots = clamp((spots - 0.32) * 2.2, -1.0, 1.0);

    // The photo of the rock is projected from three sides, so it does not stretch on the cliffs.
    // Sides that would hardly show are left out.
    vec3 sides = max(pow(abs(groundNormal), vec3(3.0)) - 0.04, 0.0);
    sides /= sides.x + sides.y + sides.z;
    vec3 rock = vec3(0.0);
    if (sides.x > 0.0) rock += readPhoto(ROCK, vMapPosition.zy, ROCK_SCALE, detail) * sides.x;
    if (sides.y > 0.0) rock += readPhoto(ROCK, vMapPosition.xz, ROCK_SCALE, detail) * sides.y;
    if (sides.z > 0.0) rock += readPhoto(ROCK, vMapPosition.xy, ROCK_SCALE, detail) * sides.z;

    // What covers each place depends on the terrain of the tile, the slope and the height.
    float mountain = cover.y;
    float rockDetail = brightness(rock) - 0.2;
    float steepness = 1.0 - groundNormal.y;
    float bare = smoothstep(0.10, 0.24, steepness + rockDetail * 0.25 + spots * 0.03);
    bare = max(bare, smoothstep(6.0, 9.0, height + spots * 2.0));
    bare = max(bare * mountain, smoothstep(0.30, 0.45, steepness));
    float snowLine = smoothstep(10.5, 13.5, height + spots * 2.0 + prominence * 1.5);
    float snowGrip = 1.0 - smoothstep(0.30, 0.52, steepness + rockDetail * 0.5);
    float mountainSnow = snowLine * snowGrip * mountain;
    float valleySnow = smoothstep(0.35, 0.65, cover.x + rockDetail * 0.6);
    float beach = cover.z + rockDetail * 0.9 + (1.0 - smoothstep(0.05, 0.40, height + spots * 0.12)) * 0.6;
    beach = smoothstep(0.35, 0.65, beach);

    // From the bottom layer to the top one. A layer that is completely covered is not read.
    float uncovered = (1.0 - bare) * (1.0 - mountainSnow);
    ground = vec3(0.0);
    if (uncovered * (1.0 - valleySnow) * (1.0 - beach) > 0.004) {
      vec3 grass = mix(
        readPhoto(GRASS, place, 0.16, detail),
        readPhoto(GRASS, place.yx + 5.2, 0.071, detail),
        0.45
      );
      // Fresh, dark grass in some places and dry grass in others.
      ground = grass * mix(vec3(0.58, 0.80, 0.62), vec3(1.25, 1.08, 0.92), spots * 0.5 + 0.5);

      // Bare earth shows through the grass here and there.
      float earth = brightness(readPhoto(ROCK, place + 13.5, 0.037, detail));
      earth = smoothstep(0.62, 1.0, earth * 2.6 + spots * 0.25 + rockDetail) * 0.7;
      float woods = smoothstep(0.25, 0.75, cover.w + rockDetail * 0.5);
      if (woods + earth > 0.004) {
        vec3 forest = readPhoto(FOREST, place, 0.19, detail);
        ground = mix(mix(ground, forest, woods), forest * 1.5, earth);
      }
    }
    if (uncovered * (1.0 - valleySnow) * beach > 0.004) {
      ground = mix(ground, readPhoto(SHORE, place, 0.17, detail), beach);
    }
    vec3 snow = vec3(0.0);
    if (valleySnow * uncovered + mountainSnow > 0.004) {
      snow = readPhoto(SNOW, place, 0.11, detail);
    }
    ground = mix(ground, snow, valleySnow);
    ground = mix(ground, rock, bare);
    ground = mix(ground, snow, mountainSnow);

    bumpStrength = 0.75 * bare * (1.0 - mountainSnow);
    if (bumpStrength > 0.02) {
      if (sides.x > 0.0) rockBumps += readBumps(vMapPosition.zy, ROCK_SCALE, detail) * sides.x;
      if (sides.y > 0.0) rockBumps += readBumps(vMapPosition.xz, ROCK_SCALE, detail) * sides.y;
      if (sides.z > 0.0) rockBumps += readBumps(vMapPosition.xy, ROCK_SCALE, detail) * sides.z;
    }

    // Hollows get less light from the sky, and ridges are worn clean.
    ground *= clamp(1.0 + prominence * mix(0.35, 0.75, mountain), 0.45, 1.25);
    // Wet ground next to the water.
    ground *= mix(0.62, 1.0, smoothstep(-0.12, 0.10, height));
  }
  diffuseColor.rgb = ground;
`;

const GROUND_NORMAL = /* glsl */ `
  groundNormal = normalize(groundNormal + vec3(rockBumps.x, 0.0, rockBumps.y) * bumpStrength);
  normal = normalize((viewMatrix * vec4(groundNormal, 0.0)).xyz);
`;

export interface ChunkTextures {
  /** Direction the ground faces (x and z), how much it stands out from its surroundings, and height. */
  shape: THREE.Texture;
  /** How much snow, mountain, shore and forest there is. The rest is grass. */
  cover: THREE.Texture;
}

/** The ground of one chunk: photos of grass, snow, rock, shore and forest, mixed in the graphics card. */
export function createGroundMaterial(
  assets: MapAssets,
  chunk: ChunkTextures,
  area: THREE.Vector4,
): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.groundPhotos = { value: assets.groundPhotos };
    shader.uniforms.rockNormal = { value: assets.rockNormal };
    shader.uniforms.shapeTexture = { value: chunk.shape };
    shader.uniforms.coverTexture = { value: chunk.cover };
    shader.uniforms.chunkArea = { value: area };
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
        .replace('#include <normal_fragment_maps>', GROUND_NORMAL);
  };
  // All the chunks share one program, and each has its own textures.
  material.customProgramCacheKey = () => 'ground';
  return material;
}
