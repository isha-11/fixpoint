import { PNG } from "pngjs";

export interface PixelDiff {
  sameSize: boolean;
  width: number;
  height: number;
  /** Pixels whose RGBA differs in any channel (exact comparison, no tolerance). */
  differentPixels: number;
}

/** Exact pixel comparison of two PNGs. */
export function comparePngs(a: Uint8Array, b: Uint8Array): PixelDiff {
  const pa = PNG.sync.read(Buffer.from(a));
  const pb = PNG.sync.read(Buffer.from(b));
  if (pa.width !== pb.width || pa.height !== pb.height) {
    return {
      sameSize: false,
      width: pa.width,
      height: pa.height,
      differentPixels: Math.max(pa.width * pa.height, pb.width * pb.height),
    };
  }
  let diff = 0;
  for (let i = 0; i < pa.data.length; i += 4) {
    if (
      pa.data[i] !== pb.data[i] ||
      pa.data[i + 1] !== pb.data[i + 1] ||
      pa.data[i + 2] !== pb.data[i + 2] ||
      pa.data[i + 3] !== pb.data[i + 3]
    ) {
      diff++;
    }
  }
  return { sameSize: true, width: pa.width, height: pa.height, differentPixels: diff };
}
