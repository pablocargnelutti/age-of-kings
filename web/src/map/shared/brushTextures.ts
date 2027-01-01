import * as THREE from 'three';

/** Pixels per side. */
const SIZE = 512;

type Paint = (context: OffscreenCanvasRenderingContext2D) => void;
/** Draws something around a random point. What crosses an edge goes on at the opposite one. */
type Dab = (reach: number, paint: Paint) => void;

/** Random numbers that are the same every time the page opens. */
function createRandom(): () => number {
  let state = 7;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
}

/** A gray square of paint that repeats without seams. Returns one value per pixel. */
function paintSquare(random: () => number, addStrokes: (dab: Dab) => void, background = 128): Uint8Array {
  const canvas = new OffscreenCanvas(SIZE, SIZE);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.fillStyle = gray(background, 1);
  context.fillRect(0, 0, SIZE, SIZE);

  addStrokes((reach, paint) => {
    const x = random() * SIZE;
    const y = random() * SIZE;
    // "paint" also takes random numbers, so its copies have to be the same drawing.
    const stroke = new OffscreenCanvas(reach * 2, reach * 2);
    const strokeContext = stroke.getContext('2d')!;
    strokeContext.translate(reach, reach);
    paint(strokeContext);
    for (const right of [-SIZE, 0, SIZE]) {
      for (const down of [-SIZE, 0, SIZE]) {
        context.drawImage(stroke, x + right - reach, y + down - reach);
      }
    }
  });

  const { data } = context.getImageData(0, 0, SIZE, SIZE);
  return Uint8Array.from({ length: SIZE * SIZE }, (_, pixel) => data[pixel * 4]!);
}

function gray(value: number, opacity: number): string {
  return `rgba(${value}, ${value}, ${value}, ${opacity})`;
}

function paintLeaf(context: OffscreenCanvasRenderingContext2D, length: number, width: number): void {
  context.beginPath();
  context.moveTo(-length / 2, 0);
  context.quadraticCurveTo(0, -width, length / 2, 0);
  context.quadraticCurveTo(0, width, -length / 2, 0);
  context.fill();
}

/**
 * Brush strokes for the ground, around a middle gray: grass in red, rock in green and big,
 * soft spots in blue. The ground material gives them their colors.
 */
export function createGroundBrushes(): THREE.DataTexture {
  const random = createRandom();

  const grass = paintSquare(random, (dab) => {
    for (let i = 0; i < 90; i++) {
      const size = 30 + random() * 50;
      dab(80, (context) => {
        context.rotate(random() * 3);
        context.fillStyle = gray(random() > 0.5 ? 150 : 104, 0.22);
        context.beginPath();
        context.ellipse(0, 0, size, size * 0.6, 0, 0, Math.PI * 2);
        context.fill();
      });
    }
    for (let i = 0; i < 900; i++) {
      dab(16, (context) => {
        context.rotate(random() * Math.PI);
        context.fillStyle = gray(random() > 0.45 ? 172 + random() * 50 : 60 + random() * 30, 0.42);
        paintLeaf(context, 10 + random() * 14, 4);
      });
    }
  });

  const rock = paintSquare(random, (dab) => {
    // Flat, slanted strokes, like the ones of a wide brush.
    for (let i = 0; i < 260; i++) {
      const width = 26 + random() * 70;
      const height = 8 + random() * 22;
      dab(56, (context) => {
        context.rotate((random() - 0.5) * 0.7);
        context.fillStyle = gray(random() > 0.5 ? 165 + random() * 45 : 70 + random() * 35, 0.3);
        context.beginPath();
        context.moveTo(-width / 2, -height * 0.25);
        context.lineTo(width * 0.3, -height / 2);
        context.lineTo(width / 2, height * 0.1);
        context.lineTo(width * 0.1, height / 2);
        context.lineTo(-width * 0.45, height * 0.3);
        context.fill();
      });
    }
    // Cracks, with a light edge below.
    for (let i = 0; i < 60; i++) {
      const length = 30 + random() * 60;
      dab(56, (context) => {
        context.rotate((random() - 0.5) * 1.2);
        context.lineWidth = 2 + random() * 2;
        for (const [color, down] of [[gray(38, 0.5), 0], [gray(225, 0.35), 3.5]] as const) {
          context.strokeStyle = color;
          context.beginPath();
          context.moveTo(-length / 2, down);
          context.lineTo(-length * 0.1, length * 0.09 + down);
          context.lineTo(length / 2, down - length * 0.04);
          context.stroke();
        }
      });
    }
  });

  const spots = paintSquare(random, (dab) => {
    for (let i = 0; i < 220; i++) {
      const size = 14 + random() * 46;
      dab(62, (context) => {
        context.rotate(random() * 3);
        context.fillStyle = gray(random() > 0.5 ? 215 : 42, 0.2);
        context.beginPath();
        context.ellipse(0, 0, size, size * (0.5 + random() * 0.5), 0, 0, Math.PI * 2);
        context.fill();
      });
    }
  });

  const texels = new Uint8Array(SIZE * SIZE * 4);
  for (let pixel = 0; pixel < SIZE * SIZE; pixel++) {
    texels.set([grass[pixel]!, rock[pixel]!, spots[pixel]!, 255], pixel * 4);
  }
  return createTexture(texels);
}

/** Light strokes that multiply the color of trees and rocks. */
export function createLeafBrushes(): THREE.DataTexture {
  const random = createRandom();
  const leaves = paintSquare(random, (dab) => {
    const count = 1300;
    for (let i = 0; i < count; i++) {
      dab(24, (context) => {
        context.rotate(random() * Math.PI);
        // The last leaves are on top, so they get more light.
        context.fillStyle = gray(185 + (i / count) * 70 * (0.6 + random() * 0.4), 0.8);
        paintLeaf(context, 24 + random() * 20, 14);
      });
    }
  });
  return createGrayTexture(leaves);
}

/** Wide, soft strokes that multiply the color of the buildings. */
export function createWallBrushes(): THREE.DataTexture {
  const random = createRandom();
  const addStrokes = (dab: Dab) => {
    for (let i = 0; i < 420; i++) {
      dab(80, (context) => {
        context.rotate((random() - 0.5) * 0.7);
        context.fillStyle = gray(random() > 0.5 ? 255 : 178, 0.3);
        paintLeaf(context, 60 + random() * 90, 10 + random() * 22);
      });
    }
  };
  return createGrayTexture(paintSquare(random, addStrokes, 226));
}

function createGrayTexture(values: Uint8Array): THREE.DataTexture {
  const texels = new Uint8Array(SIZE * SIZE * 4);
  values.forEach((value, pixel) => texels.set([value, value, value, 255], pixel * 4));
  const texture = createTexture(texels);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createTexture(texels: Uint8Array<ArrayBuffer>): THREE.DataTexture {
  const texture = new THREE.DataTexture(texels, SIZE, SIZE);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  // Enough for the angle of the camera, which is always just as tilted.
  texture.anisotropy = 2;
  texture.needsUpdate = true;
  return texture;
}
