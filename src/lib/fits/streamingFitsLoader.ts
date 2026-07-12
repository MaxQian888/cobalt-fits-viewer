/**
 * 流式 FITS 加载（超大文件，不整文件进内存）
 *
 * FITS 布局简单：2880 字节对齐的 ASCII header（每卡 80 字节，END 结束）+ 紧随其后的
 * 大端连续像素。本模块按字节偏移分块读取，边读边做面积平均降采样，首屏只产出降采样
 * 预览；原分辨率像素不常驻——像素检查用 readFitsRegion 按需回读。
 *
 * 所有逻辑基于注入的 ByteRangeReader（offset,length → bytes），与 expo-file-system
 * 解耦，可用合成 FITS 缓冲完整单测。真机文件适配器见 createFileByteRangeReader。
 */

const BLOCK_SIZE = 2880;
const CARD_LEN = 80;

/** 按字节范围读取（offset/length 单位字节）。返回长度可小于请求（文件尾部）。 */
export type ByteRangeReader = (offset: number, length: number) => Promise<Uint8Array>;

export interface StreamingFitsHeader {
  bitpix: number;
  naxis: number;
  naxis1: number;
  naxis2: number;
  naxis3: number;
  bzero: number;
  bscale: number;
  blank: number | null;
  /** 像素数据起始字节偏移（header 块数 × 2880） */
  dataOffset: number;
  /** 原始关键字 → 值字符串（供上层提取 metadata） */
  cards: Record<string, string>;
}

export interface StreamingDownsampleResult {
  pixels: Float32Array;
  width: number;
  height: number;
  dataMin: number;
  dataMax: number;
  header: StreamingFitsHeader;
}

export interface StreamingDownsampleOptions {
  targetMaxDim: number;
  rowsPerChunk?: number;
  isCancelled?: () => boolean;
  /** 每个分块处理完后回调，fraction ∈ (0,1]，用于加载进度反馈。 */
  onProgress?: (fraction: number) => void;
}

function parseCardValue(card: string): { key: string; value: string } | null {
  const key = card.slice(0, 8).trim();
  if (!key) return null;
  // Value indicator is "= " in columns 9-10 for valued keywords.
  if (card[8] !== "=") return { key, value: "" };
  let rest = card.slice(10);
  const slash = rest.indexOf("/");
  if (slash >= 0) rest = rest.slice(0, slash);
  return { key, value: rest.trim().replace(/^'|'$/g, "").trim() };
}

function asciiDecode(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

/**
 * 读取并解析 FITS 主 header（按 2880 块增量读取直到 END）。
 */
export async function readStreamingFitsHeader(read: ByteRangeReader): Promise<StreamingFitsHeader> {
  const cards: Record<string, string> = {};
  let blockIndex = 0;
  let endFound = false;

  while (!endFound) {
    const block = await read(blockIndex * BLOCK_SIZE, BLOCK_SIZE);
    if (block.length < CARD_LEN) {
      throw new Error("Invalid FITS: header ended before END card");
    }
    const text = asciiDecode(block);
    for (let i = 0; i + CARD_LEN <= text.length; i += CARD_LEN) {
      const card = text.slice(i, i + CARD_LEN);
      const key = card.slice(0, 8).trim();
      if (key === "END") {
        endFound = true;
        break;
      }
      const parsed = parseCardValue(card);
      if (parsed && parsed.key && !(parsed.key in cards)) {
        cards[parsed.key] = parsed.value;
      }
    }
    blockIndex++;
    if (blockIndex > 10_000) throw new Error("Invalid FITS: END card not found");
  }

  const num = (k: string, fallback: number): number => {
    const v = cards[k];
    if (v === undefined || v === "") return fallback;
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };

  const bitpix = num("BITPIX", 0);
  if (![8, 16, 32, 64, -32, -64].includes(bitpix)) {
    throw new Error(`Unsupported BITPIX: ${bitpix}`);
  }
  const blankRaw = cards["BLANK"];
  const blank = blankRaw !== undefined && blankRaw !== "" ? Number(blankRaw) : null;

  return {
    bitpix,
    naxis: num("NAXIS", 0),
    naxis1: num("NAXIS1", 0),
    naxis2: num("NAXIS2", 0),
    naxis3: num("NAXIS3", 1),
    bzero: num("BZERO", 0),
    bscale: num("BSCALE", 1),
    blank: blank !== null && Number.isFinite(blank) ? blank : null,
    dataOffset: blockIndex * BLOCK_SIZE,
    cards,
  };
}

function bytesPerSample(bitpix: number): number {
  return Math.abs(bitpix) / 8;
}

/**
 * 解码一行原始字节为物理值（应用 BZERO/BSCALE、大端、BLANK→NaN）。
 */
function decodeRow(
  view: DataView,
  byteOffset: number,
  count: number,
  bitpix: number,
  bzero: number,
  bscale: number,
  blank: number | null,
  out: Float32Array,
): void {
  const bps = bytesPerSample(bitpix);
  for (let i = 0; i < count; i++) {
    const o = byteOffset + i * bps;
    let raw: number;
    let isBlank = false;
    switch (bitpix) {
      case 8:
        raw = view.getUint8(o);
        if (blank !== null && raw === blank) isBlank = true;
        break;
      case 16:
        raw = view.getInt16(o, false);
        if (blank !== null && raw === blank) isBlank = true;
        break;
      case 32:
        raw = view.getInt32(o, false);
        if (blank !== null && raw === blank) isBlank = true;
        break;
      case 64:
        // 64-bit int via two 32-bit halves (JS number precision is enough for display).
        raw = Number(view.getBigInt64(o, false));
        if (blank !== null && raw === blank) isBlank = true;
        break;
      case -32:
        raw = view.getFloat32(o, false);
        break;
      case -64:
        raw = view.getFloat64(o, false);
        break;
      default:
        raw = 0;
    }
    out[i] = isBlank || !Number.isFinite(raw) ? NaN : bzero + bscale * raw;
  }
}

/**
 * 流式读取 + 面积平均降采样首帧。语义与 converter/downsamplePixels 一致
 * （非 NaN 求和后除以计数），但不需要整文件进内存。
 */
export async function streamingDownsampleFits(
  read: ByteRangeReader,
  options: StreamingDownsampleOptions,
): Promise<StreamingDownsampleResult> {
  const header = await readStreamingFitsHeader(read);
  const { naxis1: W, naxis2: H, bitpix, bzero, bscale, blank, dataOffset } = header;
  if (W <= 0 || H <= 0) {
    throw new Error("Invalid FITS: non-positive NAXIS1/NAXIS2");
  }

  const targetMaxDim = Math.max(1, Math.floor(options.targetMaxDim));
  const scale = Math.min(targetMaxDim / W, targetMaxDim / H, 1);
  const dstW = Math.max(1, Math.round(W * scale));
  const dstH = Math.max(1, Math.round(H * scale));
  const xRatio = W / dstW;
  const yRatio = H / dstH;

  // Precompute the source column span averaged into each destination column.
  const sx0 = new Int32Array(dstW);
  const sx1 = new Int32Array(dstW);
  for (let dx = 0; dx < dstW; dx++) {
    sx0[dx] = Math.floor(dx * xRatio);
    sx1[dx] = Math.min(Math.floor((dx + 1) * xRatio), W);
  }

  const outSum = new Float64Array(dstW * dstH);
  const outCount = new Float64Array(dstW * dstH);

  const bps = bytesPerSample(bitpix);
  const rowBytes = W * bps;
  const rowsPerChunk = Math.max(1, Math.floor(options.rowsPerChunk ?? 256));
  const rowBuf = new Float32Array(W);

  // Destination-row pointer advances as source rows stream in order.
  let dy = 0;
  let dyEnd = Math.min(Math.floor((dy + 1) * yRatio), H);

  for (let startRow = 0; startRow < H; startRow += rowsPerChunk) {
    if (options.isCancelled?.()) throw new DOMException("Aborted", "AbortError");
    const rows = Math.min(rowsPerChunk, H - startRow);
    const chunk = await read(dataOffset + startRow * rowBytes, rows * rowBytes);
    const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength);

    for (let r = 0; r < rows; r++) {
      const y = startRow + r;
      while (y >= dyEnd && dy < dstH - 1) {
        dy++;
        dyEnd = Math.min(Math.floor((dy + 1) * yRatio), H);
      }
      decodeRow(view, r * rowBytes, W, bitpix, bzero, bscale, blank, rowBuf);

      const rowBase = dy * dstW;
      for (let dx = 0; dx < dstW; dx++) {
        let sum = 0;
        let count = 0;
        for (let sx = sx0[dx]; sx < sx1[dx]; sx++) {
          const v = rowBuf[sx];
          if (!Number.isNaN(v)) {
            sum += v;
            count++;
          }
        }
        outSum[rowBase + dx] += sum;
        outCount[rowBase + dx] += count;
      }
    }

    options.onProgress?.(Math.min(1, (startRow + rows) / H));
  }

  const pixels = new Float32Array(dstW * dstH);
  let dataMin = Infinity;
  let dataMax = -Infinity;
  for (let i = 0; i < pixels.length; i++) {
    const v = outCount[i] > 0 ? outSum[i] / outCount[i] : 0;
    pixels[i] = v;
    if (Number.isFinite(v)) {
      if (v < dataMin) dataMin = v;
      if (v > dataMax) dataMax = v;
    }
  }
  if (!Number.isFinite(dataMin)) {
    dataMin = 0;
    dataMax = 0;
  }

  return { pixels, width: dstW, height: dstH, dataMin, dataMax, header };
}

/**
 * 按需回读全精度像素区域（用于像素检查/统计）。
 * region 以原图坐标给出，越界自动裁剪。
 */
export async function readFitsRegion(
  read: ByteRangeReader,
  header: StreamingFitsHeader,
  x: number,
  y: number,
  width: number,
  height: number,
): Promise<{ pixels: Float32Array; x: number; y: number; width: number; height: number }> {
  const { naxis1: W, naxis2: H, bitpix, bzero, bscale, blank, dataOffset } = header;
  const x0 = Math.max(0, Math.min(W, Math.floor(x)));
  const y0 = Math.max(0, Math.min(H, Math.floor(y)));
  const x1 = Math.max(x0, Math.min(W, Math.floor(x) + Math.floor(width)));
  const y1 = Math.max(y0, Math.min(H, Math.floor(y) + Math.floor(height)));
  const w = x1 - x0;
  const h = y1 - y0;
  const out = new Float32Array(Math.max(0, w * h));
  if (w === 0 || h === 0) {
    return { pixels: out, x: x0, y: y0, width: w, height: h };
  }

  const bps = bytesPerSample(bitpix);
  const rowBuf = new Float32Array(w);
  for (let row = 0; row < h; row++) {
    const srcRow = y0 + row;
    const byteStart = dataOffset + (srcRow * W + x0) * bps;
    const chunk = await read(byteStart, w * bps);
    const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    decodeRow(view, 0, w, bitpix, bzero, bscale, blank, rowBuf);
    out.set(rowBuf, row * w);
  }

  return { pixels: out, x: x0, y: y0, width: w, height: h };
}
