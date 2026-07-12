import {
  readStreamingFitsHeader,
  streamingDownsampleFits,
  readFitsRegion,
  type ByteRangeReader,
} from "../streamingFitsLoader";
import { downsamplePixels } from "../../converter/formatConverter";

const BLOCK = 2880;

interface FitsSpec {
  bitpix: number;
  naxis1: number;
  naxis2: number;
  values: number[]; // physical values, row-major (naxis1*naxis2)
  bzero?: number;
  bscale?: number;
  blank?: number; // raw blank sentinel
  extraCards?: Array<[string, string | number]>;
}

function card(key: string, value: string | number): string {
  return (key.padEnd(8) + "= " + String(value)).padEnd(80, " ").slice(0, 80);
}

/** Build a minimal valid single-HDU FITS byte buffer with big-endian pixels. */
function buildFits(spec: FitsSpec): Uint8Array {
  const { bitpix, naxis1, naxis2, values } = spec;
  const bzero = spec.bzero ?? 0;
  const bscale = spec.bscale ?? 1;
  const cards = [
    card("SIMPLE", "T"),
    card("BITPIX", bitpix),
    card("NAXIS", 2),
    card("NAXIS1", naxis1),
    card("NAXIS2", naxis2),
    card("BZERO", bzero),
    card("BSCALE", bscale),
    ...(spec.blank !== undefined ? [card("BLANK", spec.blank)] : []),
    ...(spec.extraCards ?? []).map(([k, v]) => card(k, v)),
    "END".padEnd(80, " "),
  ];
  const headerText = cards.join("");
  const headerBlocks = Math.ceil(headerText.length / BLOCK);
  const headerBytes = new Uint8Array(headerBlocks * BLOCK).fill(0x20);
  for (let i = 0; i < headerText.length; i++) headerBytes[i] = headerText.charCodeAt(i);

  const bps = Math.abs(bitpix) / 8;
  const dataBytes = new Uint8Array(values.length * bps);
  const view = new DataView(dataBytes.buffer);
  for (let i = 0; i < values.length; i++) {
    const o = i * bps;
    // Physical -> raw (inverse of bzero + bscale*raw)
    const raw = bitpix > 0 ? Math.round((values[i] - bzero) / bscale) : values[i];
    switch (bitpix) {
      case 8:
        view.setUint8(o, raw);
        break;
      case 16:
        view.setInt16(o, raw, false);
        break;
      case 32:
        view.setInt32(o, raw, false);
        break;
      case -32:
        view.setFloat32(o, raw, false);
        break;
      case -64:
        view.setFloat64(o, raw, false);
        break;
    }
  }

  const out = new Uint8Array(headerBytes.length + dataBytes.length);
  out.set(headerBytes, 0);
  out.set(dataBytes, headerBytes.length);
  return out;
}

function makeReader(buffer: Uint8Array): ByteRangeReader {
  return async (offset: number, length: number) =>
    buffer.subarray(offset, Math.min(buffer.length, offset + length));
}

describe("readStreamingFitsHeader", () => {
  it("parses core keywords and computes the data offset", async () => {
    const buf = buildFits({ bitpix: 16, naxis1: 2, naxis2: 2, values: [1, 2, 3, 4] });
    const header = await readStreamingFitsHeader(makeReader(buf));
    expect(header.bitpix).toBe(16);
    expect(header.naxis1).toBe(2);
    expect(header.naxis2).toBe(2);
    expect(header.bzero).toBe(0);
    expect(header.bscale).toBe(1);
    expect(header.dataOffset).toBe(BLOCK); // single header block
  });

  it("reads multi-block headers (many cards) and finds the data offset", async () => {
    const extraCards: Array<[string, string | number]> = [];
    for (let i = 0; i < 60; i++) extraCards.push([`HIST${i}`, i]);
    const buf = buildFits({ bitpix: 16, naxis1: 2, naxis2: 1, values: [10, 20], extraCards });
    const header = await readStreamingFitsHeader(makeReader(buf));
    // 7 base + 60 extra + END = 68 cards => 2 blocks (36 cards/block).
    expect(header.dataOffset).toBe(2 * BLOCK);
    expect(header.naxis1).toBe(2);
  });

  it("throws on unsupported BITPIX", async () => {
    const buf = buildFits({ bitpix: 16, naxis1: 1, naxis2: 1, values: [1] });
    // Corrupt the BITPIX card value to an unsupported value.
    const corrupted = buildFitsWithBitpix(buf, 12);
    await expect(readStreamingFitsHeader(makeReader(corrupted))).rejects.toThrow(/BITPIX/);
  });
});

// Helper to rewrite the BITPIX card value for the unsupported-bitpix test.
function buildFitsWithBitpix(buf: Uint8Array, bitpix: number): Uint8Array {
  const text = Array.from(buf.subarray(0, BLOCK))
    .map((b) => String.fromCharCode(b))
    .join("");
  const newCard = ("BITPIX".padEnd(8) + "= " + String(bitpix)).padEnd(80, " ");
  const idx = text.indexOf("BITPIX");
  const copy = new Uint8Array(buf);
  for (let i = 0; i < 80; i++) copy[idx + i] = newCard.charCodeAt(i);
  return copy;
}

describe("streamingDownsampleFits", () => {
  it("returns full-resolution pixels when target >= source dims", async () => {
    const values = [10, 20, 30, 40, 50, 60, 70, 80];
    const buf = buildFits({ bitpix: 16, naxis1: 4, naxis2: 2, values });
    const result = await streamingDownsampleFits(makeReader(buf), { targetMaxDim: 100 });
    expect(result.width).toBe(4);
    expect(result.height).toBe(2);
    expect(Array.from(result.pixels)).toEqual(values);
    expect(result.dataMin).toBe(10);
    expect(result.dataMax).toBe(80);
  });

  it("area-averages when downsampling, matching downsamplePixels semantics", async () => {
    const values = [10, 20, 30, 40, 50, 60, 70, 80];
    const buf = buildFits({ bitpix: 16, naxis1: 4, naxis2: 2, values });

    const streamed = await streamingDownsampleFits(makeReader(buf), { targetMaxDim: 2 });
    expect(streamed.width).toBe(2);
    expect(streamed.height).toBe(1);
    // left block avg (10,20,50,60)=35, right block (30,40,70,80)=55
    expect(Array.from(streamed.pixels)).toEqual([35, 55]);

    // Parity with the in-memory downsampler used elsewhere.
    const reference = downsamplePixels(new Float32Array(values), 4, 2, 2);
    expect(Array.from(streamed.pixels)).toEqual(Array.from(reference.pixels));
  });

  it("produces identical output regardless of rowsPerChunk", async () => {
    const W = 6;
    const H = 5;
    const values = Array.from({ length: W * H }, (_, i) => i * 3);
    const buf = buildFits({ bitpix: 16, naxis1: W, naxis2: H, values });

    const whole = await streamingDownsampleFits(makeReader(buf), { targetMaxDim: 3 });
    const chunked = await streamingDownsampleFits(makeReader(buf), {
      targetMaxDim: 3,
      rowsPerChunk: 2,
    });
    expect(Array.from(chunked.pixels)).toEqual(Array.from(whole.pixels));
  });

  it("applies BZERO/BSCALE (unsigned 16-bit convention)", async () => {
    // Unsigned values stored signed with BZERO=32768.
    const values = [0, 32768, 65535, 40000];
    const buf = buildFits({ bitpix: 16, naxis1: 2, naxis2: 2, values, bzero: 32768 });
    const result = await streamingDownsampleFits(makeReader(buf), { targetMaxDim: 100 });
    expect(Array.from(result.pixels)).toEqual(values);
  });

  it("excludes BLANK pixels from the average", async () => {
    // 2x1: one valid (100), one blank (raw -1) -> average over the row block = 100.
    const buf = buildFits({ bitpix: 16, naxis1: 2, naxis2: 1, values: [100, -1], blank: -1 });
    const result = await streamingDownsampleFits(makeReader(buf), { targetMaxDim: 1 });
    expect(result.width).toBe(1);
    expect(result.pixels[0]).toBe(100);
  });

  it("decodes BITPIX -32 float data", async () => {
    const values = [1.5, -2.25, 100.0, 0.0];
    const buf = buildFits({ bitpix: -32, naxis1: 2, naxis2: 2, values });
    const result = await streamingDownsampleFits(makeReader(buf), { targetMaxDim: 100 });
    expect(result.pixels[0]).toBeCloseTo(1.5, 5);
    expect(result.pixels[1]).toBeCloseTo(-2.25, 5);
    expect(result.pixels[2]).toBeCloseTo(100, 5);
  });

  it("reports monotonically increasing progress ending at 1", async () => {
    const H = 10;
    const buf = buildFits({
      bitpix: 16,
      naxis1: 4,
      naxis2: H,
      values: new Array(4 * H).fill(7),
    });
    const fractions: number[] = [];
    await streamingDownsampleFits(makeReader(buf), {
      targetMaxDim: 2,
      rowsPerChunk: 3,
      onProgress: (fraction) => fractions.push(fraction),
    });

    expect(fractions.length).toBe(Math.ceil(H / 3));
    for (let i = 1; i < fractions.length; i++) {
      expect(fractions[i]).toBeGreaterThan(fractions[i - 1]);
    }
    expect(fractions.at(-1)).toBe(1);
  });

  it("honors cancellation", async () => {
    const buf = buildFits({ bitpix: 16, naxis1: 4, naxis2: 100, values: new Array(400).fill(1) });
    await expect(
      streamingDownsampleFits(makeReader(buf), {
        targetMaxDim: 2,
        rowsPerChunk: 1,
        isCancelled: () => true,
      }),
    ).rejects.toThrow();
  });
});

describe("readFitsRegion", () => {
  it("reads a full-precision sub-rectangle in original coordinates", async () => {
    const values = [10, 20, 30, 40, 50, 60, 70, 80]; // 4x2
    const buf = buildFits({ bitpix: 16, naxis1: 4, naxis2: 2, values });
    const header = await readStreamingFitsHeader(makeReader(buf));

    const region = await readFitsRegion(makeReader(buf), header, 1, 0, 2, 2);
    expect(region.width).toBe(2);
    expect(region.height).toBe(2);
    // cols 1,2 of rows 0,1 => [20,30, 60,70]
    expect(Array.from(region.pixels)).toEqual([20, 30, 60, 70]);
  });

  it("clips a region that extends past the image bounds", async () => {
    const values = [1, 2, 3, 4]; // 2x2
    const buf = buildFits({ bitpix: 16, naxis1: 2, naxis2: 2, values });
    const header = await readStreamingFitsHeader(makeReader(buf));

    const region = await readFitsRegion(makeReader(buf), header, 1, 1, 5, 5);
    expect(region.x).toBe(1);
    expect(region.y).toBe(1);
    expect(region.width).toBe(1);
    expect(region.height).toBe(1);
    expect(Array.from(region.pixels)).toEqual([4]);
  });

  it("returns an empty region when fully out of bounds", async () => {
    const buf = buildFits({ bitpix: 16, naxis1: 2, naxis2: 2, values: [1, 2, 3, 4] });
    const header = await readStreamingFitsHeader(makeReader(buf));
    const region = await readFitsRegion(makeReader(buf), header, 10, 10, 4, 4);
    expect(region.pixels.length).toBe(0);
  });
});
