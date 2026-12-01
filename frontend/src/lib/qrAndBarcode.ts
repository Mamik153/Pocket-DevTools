/**
 * Pure TypeScript ISO/IEC 18004 QR Code (Versions 1–20, Byte mode UTF-8, EC L/M/Q/H)
 * and 1D Barcode (Code 128, EAN-13, UPC-A, Code 39) generators.
 * Zero external dependencies, 100% client-side.
 */

export type QrErrorCorrectionLevel = "L" | "M" | "Q" | "H";
export type QrDotStyle = "square" | "rounded" | "dots";
export type QrEyeStyle = "square" | "rounded" | "circle";

export interface QrMatrixResult {
  version: number;
  size: number;
  modules: boolean[][];
  isFinderModule: (row: number, col: number) => boolean;
}

// ============================================================================
// GF(256) Math & Reed-Solomon for QR Codes (poly 0x11d)
// ============================================================================

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

export function computeReedSolomonEc(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i += 1) {
    const factor = res[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j += 1) {
        res[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return res.slice(data.length);
}

// Version specs for V1..V20: [totalCodewords, ecPerBlock, g1Blocks, g1DataCw, g2Blocks, g2DataCw]
type VersionEcSpec = [number, number, number, number, number, number];

const QR_SPECS: Record<QrErrorCorrectionLevel, VersionEcSpec[]> = {
  L: [
    [26, 7, 1, 19, 0, 0],     // V1
    [44, 10, 1, 34, 0, 0],    // V2
    [70, 15, 1, 55, 0, 0],    // V3
    [100, 20, 1, 80, 0, 0],   // V4
    [134, 26, 1, 108, 0, 0],  // V5
    [172, 18, 2, 68, 0, 0],   // V6
    [196, 20, 2, 78, 0, 0],   // V7
    [242, 24, 2, 97, 0, 0],   // V8
    [292, 30, 2, 116, 0, 0],  // V9
    [346, 18, 2, 68, 2, 69],  // V10
    [404, 20, 4, 81, 0, 0],   // V11
    [466, 24, 2, 92, 2, 93],  // V12
    [532, 26, 4, 107, 0, 0],  // V13
    [581, 30, 3, 115, 1, 116],// V14
    [655, 22, 5, 87, 1, 88],  // V15
    [733, 24, 5, 98, 1, 99],  // V16
    [815, 28, 1, 107, 5, 108],// V17
    [901, 30, 5, 120, 1, 121],// V18
    [991, 28, 3, 113, 4, 114],// V19
    [1085, 28, 3, 107, 5, 108],// V20
  ],
  M: [
    [26, 10, 1, 16, 0, 0],
    [44, 16, 1, 28, 0, 0],
    [70, 26, 1, 44, 0, 0],
    [100, 18, 2, 32, 0, 0],
    [134, 24, 2, 43, 0, 0],
    [172, 16, 4, 27, 0, 0],
    [196, 18, 4, 31, 0, 0],
    [242, 22, 2, 38, 2, 39],
    [292, 22, 3, 36, 2, 37],
    [346, 26, 4, 43, 1, 44],
    [404, 30, 1, 50, 4, 51],
    [466, 22, 6, 36, 2, 37],
    [532, 22, 8, 37, 1, 38],
    [581, 24, 4, 40, 5, 41],
    [655, 24, 5, 41, 5, 42],
    [733, 28, 7, 45, 3, 46],
    [815, 28, 10, 46, 1, 47],
    [901, 26, 9, 43, 4, 44],
    [991, 26, 3, 44, 11, 45],
    [1085, 26, 3, 41, 13, 42],
  ],
  Q: [
    [26, 13, 1, 13, 0, 0],
    [44, 22, 1, 22, 0, 0],
    [70, 18, 2, 17, 0, 0],
    [100, 26, 2, 24, 0, 0],
    [134, 18, 2, 15, 2, 16],
    [172, 24, 4, 19, 0, 0],
    [196, 18, 2, 14, 4, 15],
    [242, 22, 4, 18, 2, 19],
    [292, 20, 4, 16, 4, 17],
    [346, 24, 6, 19, 2, 20],
    [404, 28, 4, 22, 4, 23],
    [466, 26, 4, 20, 6, 21],
    [532, 24, 8, 20, 4, 21],
    [581, 20, 11, 16, 5, 17],
    [655, 30, 5, 24, 7, 25],
    [733, 24, 15, 19, 2, 20],
    [815, 28, 1, 22, 15, 23],
    [901, 28, 17, 22, 1, 23],
    [991, 26, 17, 21, 4, 22],
    [1085, 30, 15, 24, 5, 25],
  ],
  H: [
    [26, 17, 1, 9, 0, 0],
    [44, 28, 1, 16, 0, 0],
    [70, 22, 2, 13, 0, 0],
    [100, 16, 4, 9, 0, 0],
    [134, 22, 2, 11, 2, 12],
    [172, 28, 4, 15, 0, 0],
    [196, 26, 4, 13, 1, 14],
    [242, 26, 4, 14, 2, 15],
    [292, 24, 4, 12, 4, 13],
    [346, 28, 6, 15, 2, 16],
    [404, 24, 3, 12, 8, 13],
    [466, 28, 7, 14, 4, 15],
    [532, 22, 12, 11, 4, 12],
    [581, 24, 11, 12, 5, 13],
    [655, 24, 11, 12, 7, 13],
    [733, 30, 3, 15, 13, 16],
    [815, 28, 2, 14, 17, 15],
    [901, 28, 2, 14, 19, 15],
    [991, 26, 9, 13, 16, 14],
    [1085, 28, 15, 15, 10, 16],
  ],
};

const ALIGNMENT_COORDS: number[][] = [
  [],
  [],                     // V1
  [6, 18],                // V2
  [6, 22],                // V3
  [6, 26],                // V4
  [6, 30],                // V5
  [6, 34],                // V6
  [6, 22, 38],            // V7
  [6, 24, 42],            // V8
  [6, 26, 46],            // V9
  [6, 28, 50],            // V10
  [6, 30, 54],            // V11
  [6, 32, 58],            // V12
  [6, 34, 62],            // V13
  [6, 26, 46, 66],        // V14
  [6, 26, 48, 70],        // V15
  [6, 26, 50, 74],        // V16
  [6, 30, 54, 78],        // V17
  [6, 30, 56, 82],        // V18
  [6, 30, 58, 86],        // V19
  [6, 34, 62, 90],        // V20
];

const REMAINDER_BITS = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3, 3, 3, 3, 3];

const EC_FORMAT_BITS: Record<QrErrorCorrectionLevel, number> = {
  L: 1, // 01
  M: 0, // 00
  Q: 3, // 11
  H: 2, // 10
};

function computeFormatBits(ec: QrErrorCorrectionLevel, mask: number): number {
  const data = (EC_FORMAT_BITS[ec] << 3) | mask;
  let rem = data << 10;
  const poly = 0x537;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if (rem & (1 << bit)) {
      rem ^= poly << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let bit = 17; bit >= 12; bit -= 1) {
    if (rem & (1 << bit)) {
      rem ^= poly << (bit - 12);
    }
  }
  return (version << 12) | rem;
}

class BitBuffer {
  private bytes: number[] = [];
  private bitLength = 0;

  pushBits(value: number, length: number) {
    for (let i = length - 1; i >= 0; i -= 1) {
      const bit = (value >>> i) & 1;
      const byteIdx = Math.floor(this.bitLength / 8);
      if (byteIdx >= this.bytes.length) {
        this.bytes.push(0);
      }
      if (bit) {
        this.bytes[byteIdx] |= 0x80 >>> (this.bitLength % 8);
      }
      this.bitLength += 1;
    }
  }

  get length(): number {
    return this.bitLength;
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

function maskPredicate(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function evaluatePenalty(matrix: boolean[][]): number {
  const n = matrix.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in row or col
  for (let r = 0; r < n; r += 1) {
    let runColor = matrix[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c += 1) {
      if (matrix[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < n; c += 1) {
    let runColor = matrix[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r += 1) {
      if (matrix[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < n - 1; r += 1) {
    for (let c = 0; c < n - 1; c += 1) {
      const color = matrix[r][c];
      if (
        matrix[r][c + 1] === color &&
        matrix[r + 1][c] === color &&
        matrix[r + 1][c + 1] === color
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 3: 1011101 with 4 light modules on either side
  const checkPattern = (line: boolean[]) => {
    for (let i = 0; i <= line.length - 11; i += 1) {
      const p1 =
        line[i] &&
        !line[i + 1] &&
        line[i + 2] &&
        line[i + 3] &&
        line[i + 4] &&
        !line[i + 5] &&
        line[i + 6] &&
        !line[i + 7] &&
        !line[i + 8] &&
        !line[i + 9] &&
        !line[i + 10];
      const p2 =
        !line[i] &&
        !line[i + 1] &&
        !line[i + 2] &&
        !line[i + 3] &&
        line[i + 4] &&
        !line[i + 5] &&
        line[i + 6] &&
        line[i + 7] &&
        line[i + 8] &&
        !line[i + 9] &&
        line[i + 10];
      if (p1 || p2) penalty += 40;
    }
  };
  for (let r = 0; r < n; r += 1) checkPattern(matrix[r]);
  for (let c = 0; c < n; c += 1) {
    const col: boolean[] = [];
    for (let r = 0; r < n; r += 1) col.push(matrix[r][c]);
    checkPattern(col);
  }

  // Rule 4: Proportion of dark modules
  let darkCount = 0;
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (matrix[r][c]) darkCount += 1;
    }
  }
  const percent = (darkCount * 100) / (n * n);
  const prevMultiple = Math.floor(percent / 5) * 5;
  const nextMultiple = Math.ceil(percent / 5) * 5;
  penalty += Math.min(Math.abs(prevMultiple - 50) / 5, Math.abs(nextMultiple - 50) / 5) * 10;

  return penalty;
}

export function generateQrMatrix(
  text: string,
  ecLevel: QrErrorCorrectionLevel = "M",
): QrMatrixResult {
  const payload = text.length > 0 ? text : " ";
  const utf8Bytes = new TextEncoder().encode(payload);

  // Pick smallest version 1..20 that fits
  const specs = QR_SPECS[ecLevel];
  let version = -1;
  let totalDataCapacity = 0;
  for (let v = 1; v <= specs.length; v += 1) {
    const [, , g1Count, g1Data, g2Count, g2Data] = specs[v - 1];
    const dataCodewords = g1Count * g1Data + g2Count * g2Data;
    const countBits = v <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + utf8Bytes.length * 8;
    if (neededBits <= dataCodewords * 8) {
      version = v;
      totalDataCapacity = dataCodewords;
      break;
    }
  }

  if (version === -1) {
    throw new Error(
      `Content is too long (${utf8Bytes.length} bytes) for QR Code level ${ecLevel}. Shorten the text or lower error correction.`,
    );
  }

  const spec = specs[version - 1];
  const [, ecPerBlock, g1Count, g1Data, g2Count, g2Data] = spec;

  // Build data bit stream (Byte mode 0100)
  const bits = new BitBuffer();
  bits.pushBits(0b0100, 4);
  bits.pushBits(utf8Bytes.length, version <= 9 ? 8 : 16);
  for (const byte of utf8Bytes) {
    bits.pushBits(byte, 8);
  }

  const maxBits = totalDataCapacity * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  if (terminatorLen > 0) bits.pushBits(0, terminatorLen);
  while (bits.length % 8 !== 0) bits.pushBits(0, 1);

  const dataStream = Array.from(bits.toUint8Array());
  let padSwitch = true;
  while (dataStream.length < totalDataCapacity) {
    dataStream.push(padSwitch ? 0xec : 0x11);
    padSwitch = !padSwitch;
  }

  // Split into RS blocks
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let i = 0; i < g1Count; i += 1) {
    const block = new Uint8Array(dataStream.slice(offset, offset + g1Data));
    offset += g1Data;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonEc(block, ecPerBlock));
  }
  for (let i = 0; i < g2Count; i += 1) {
    const block = new Uint8Array(dataStream.slice(offset, offset + g2Data));
    offset += g2Data;
    dataBlocks.push(block);
    ecBlocks.push(computeReedSolomonEc(block, ecPerBlock));
  }

  // Interleave data codewords, then EC codewords
  const finalBytes: number[] = [];
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) finalBytes.push(block[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i += 1) {
    for (const block of ecBlocks) {
      if (i < block.length) finalBytes.push(block[i]);
    }
  }

  // Convert finalBytes + remainder bits into bit array
  const bitStream: boolean[] = [];
  for (const b of finalBytes) {
    for (let bit = 7; bit >= 0; bit -= 1) {
      bitStream.push(((b >>> bit) & 1) === 1);
    }
  }
  for (let r = 0; r < REMAINDER_BITS[version]; r += 1) {
    bitStream.push(false);
  }

  const size = 17 + 4 * version;
  const baseModules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFixed = (r: number, c: number, val: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      baseModules[r][c] = val;
      reserved[r][c] = true;
    }
  };

  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFixed(r, c, inOuter && (isBorder || isCenter));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  const alignCoords = ALIGNMENT_COORDS[version];
  for (const rCenter of alignCoords) {
    for (const cCenter of alignCoords) {
      if (reserved[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const isDark =
            Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFixed(rCenter + dr, cCenter + dc, isDark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    const val = i % 2 === 0;
    if (!reserved[6][i]) setFixed(6, i, val);
    if (!reserved[i][6]) setFixed(i, 6, val);
  }

  // Dark module
  setFixed(4 * version + 9, 8, true);

  // Reserve format info cells
  for (let i = 0; i <= 8; i += 1) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    reserved[8][size - 1 - i] = true;
    if (i < 7) reserved[size - 1 - i][8] = true;
  }

  // Version info for V >= 7
  if (version >= 7) {
    const versionBits = computeVersionBits(version);
    for (let i = 0; i < 18; i += 1) {
      const bit = ((versionBits >>> i) & 1) === 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFixed(a, b, bit);
      setFixed(b, a, bit);
    }
  }

  // Place data bits in zig-zag
  let bitIdx = 0;
  let upward = true;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol -= 1;
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (let colOffset = 0; colOffset < 2; colOffset += 1) {
        const col = rightCol - colOffset;
        if (!reserved[row][col]) {
          baseModules[row][col] = bitIdx < bitStream.length ? bitStream[bitIdx] : false;
          bitIdx += 1;
        }
      }
    }
    upward = !upward;
  }

  const writeFormatInfo = (matrix: boolean[][], mask: number) => {
    const fmt = computeFormatBits(ecLevel, mask);
    for (let i = 0; i < 15; i += 1) {
      const bit = ((fmt >>> i) & 1) === 1;
      // Top-left horizontal & vertical
      if (i < 6) {
        matrix[8][i] = bit;
      } else if (i === 6) {
        matrix[8][7] = bit;
      } else if (i === 7) {
        matrix[8][8] = bit;
      } else if (i === 8) {
        matrix[7][8] = bit;
      } else {
        matrix[14 - i][8] = bit;
      }

      // Bottom-left vertical & top-right horizontal
      if (i < 7) {
        matrix[size - 1 - i][8] = bit;
      } else {
        matrix[8][size - 15 + i] = bit;
      }
    }
  };

  let bestPenalty = Infinity;
  let bestMatrix = baseModules;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = baseModules.map((row, r) =>
      row.map((cell, c) => (reserved[r][c] ? cell : cell !== maskPredicate(mask, r, c))),
    );
    writeFormatInfo(candidate, mask);
    const penalty = evaluatePenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMatrix = candidate;
    }
  }

  const isFinderModule = (row: number, col: number) =>
    (row < 7 && col < 7) ||
    (row < 7 && col >= size - 7) ||
    (row >= size - 7 && col < 7);

  return {
    version,
    size,
    modules: bestMatrix,
    isFinderModule,
  };
}

// ============================================================================
// QR Structured Payload Builders & Contrast Helpers
// ============================================================================

function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function buildWifiQrPayload(params: {
  ssid: string;
  password: string;
  encryption: "WPA" | "WEP" | "nopass";
  hidden?: boolean;
}): string {
  const ssid = escapeWifiField(params.ssid.trim());
  const password = params.encryption === "nopass" ? "" : escapeWifiField(params.password);
  const hiddenPart = params.hidden ? "H:true;" : "";
  return `WIFI:T:${params.encryption};S:${ssid};P:${password};${hiddenPart};`;
}

export function buildVCardQrPayload(params: {
  fullName: string;
  phone?: string;
  email?: string;
  organization?: string;
  website?: string;
}): string {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${params.fullName.trim()}`,
  ];
  if (params.organization?.trim()) lines.push(`ORG:${params.organization.trim()}`);
  if (params.phone?.trim()) lines.push(`TEL:${params.phone.trim()}`);
  if (params.email?.trim()) lines.push(`EMAIL:${params.email.trim()}`);
  if (params.website?.trim()) lines.push(`URL:${params.website.trim()}`);
  lines.push("END:VCARD");
  return lines.join("\n");
}

export function buildUpiQrPayload(params: {
  vpa: string;
  payeeName: string;
  amount?: string;
  note?: string;
}): string {
  const query = new URLSearchParams();
  query.set("pa", params.vpa.trim());
  query.set("pn", params.payeeName.trim());
  if (params.amount?.trim()) query.set("am", params.amount.trim());
  if (params.note?.trim()) query.set("tn", params.note.trim());
  query.set("cu", "INR");
  return `upi://pay?${query.toString()}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace("#", "").trim();
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return [
      parseInt(cleaned[0] + cleaned[0], 16),
      parseInt(cleaned[1] + cleaned[1], 16),
      parseInt(cleaned[2] + cleaned[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return [
      parseInt(cleaned.slice(0, 2), 16),
      parseInt(cleaned.slice(2, 4), 16),
      parseInt(cleaned.slice(4, 6), 16),
    ];
  }
  return [0, 0, 0];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(hexToRgb(fgHex));
  const l2 = relativeLuminance(hexToRgb(bgHex));
  const brighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (brighter + 0.05) / (darker + 0.05);
}

// ============================================================================
// 1D Barcode Encoders: Code 128B, EAN-13, UPC-A, Code 39
// ============================================================================

export type BarcodeFormat = "CODE128" | "EAN13" | "UPCA" | "CODE39";

export interface BarcodeResult {
  format: BarcodeFormat;
  bits: string; // '1' = bar, '0' = space
  displayText: string;
  checkDigit?: string;
}

// Code 128 bar/space width patterns for values 0..106 (last entry is Stop, 7 elements = 13 modules)
const CODE128_PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

function widthsToBits(widths: string): string {
  let out = "";
  for (let i = 0; i < widths.length; i += 1) {
    const count = Number(widths[i]);
    out += (i % 2 === 0 ? "1" : "0").repeat(count);
  }
  return out;
}

function encodeCode128B(input: string): BarcodeResult {
  if (!input) {
    throw new Error("Enter text or numbers for Code 128.");
  }
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code < 32 || code > 126) {
      throw new Error("Code 128 supports standard ASCII characters (space through ~).");
    }
  }

  const startCodeB = 104;
  let checksum = startCodeB;
  let bits = widthsToBits(CODE128_PATTERNS[startCodeB]);

  for (let i = 0; i < input.length; i += 1) {
    const value = input.charCodeAt(i) - 32;
    checksum += value * (i + 1);
    bits += widthsToBits(CODE128_PATTERNS[value]);
  }

  const checkValue = checksum % 103;
  bits += widthsToBits(CODE128_PATTERNS[checkValue]);
  bits += widthsToBits(CODE128_PATTERNS[106]);

  return {
    format: "CODE128",
    bits,
    displayText: input,
  };
}

// EAN / UPC digit patterns
const EAN_L = [
  "0001101", "0011001", "0010011", "0111101", "0100011",
  "0110001", "0101111", "0111011", "0110111", "0001011",
];
const EAN_G = [
  "0100111", "0110011", "0011011", "0100001", "0011101",
  "0111001", "0000101", "0010001", "0001001", "0010111",
];
const EAN_R = [
  "1110010", "1100110", "1101100", "1000010", "1011100",
  "1001110", "1010000", "1000100", "1001000", "1110100",
];
const EAN13_PARITY = [
  "LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG",
  "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL",
];

export function computeEan13CheckDigit(twelveDigits: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const digit = Number(twelveDigits[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  return (10 - (sum % 10)) % 10;
}

export function computeUpcACheckDigit(elevenDigits: string): number {
  let oddSum = 0;
  let evenSum = 0;
  for (let i = 0; i < 11; i += 1) {
    const digit = Number(elevenDigits[i]);
    if (i % 2 === 0) oddSum += digit;
    else evenSum += digit;
  }
  return (10 - ((oddSum * 3 + evenSum) % 10)) % 10;
}

function encodeEan13(raw: string): BarcodeResult {
  const digits = raw.replace(/\s+/g, "");
  if (!/^\d{12,13}$/.test(digits)) {
    throw new Error("EAN-13 requires 12 digits (auto check digit) or 13 digits.");
  }
  const base12 = digits.slice(0, 12);
  const expectedCheck = computeEan13CheckDigit(base12);
  if (digits.length === 13 && Number(digits[12]) !== expectedCheck) {
    throw new Error(`Invalid EAN-13 check digit. Expected ${expectedCheck}, got ${digits[12]}.`);
  }
  const full = `${base12}${expectedCheck}`;
  const firstDigit = Number(full[0]);
  const parity = EAN13_PARITY[firstDigit];

  let bits = "101";
  for (let i = 1; i <= 6; i += 1) {
    const d = Number(full[i]);
    bits += parity[i - 1] === "L" ? EAN_L[d] : EAN_G[d];
  }
  bits += "01010";
  for (let i = 7; i <= 12; i += 1) {
    bits += EAN_R[Number(full[i])];
  }
  bits += "101";

  return {
    format: "EAN13",
    bits,
    displayText: full,
    checkDigit: String(expectedCheck),
  };
}

function encodeUpcA(raw: string): BarcodeResult {
  const digits = raw.replace(/\s+/g, "");
  if (!/^\d{11,12}$/.test(digits)) {
    throw new Error("UPC-A requires 11 digits (auto check digit) or 12 digits.");
  }
  const base11 = digits.slice(0, 11);
  const expectedCheck = computeUpcACheckDigit(base11);
  if (digits.length === 12 && Number(digits[11]) !== expectedCheck) {
    throw new Error(`Invalid UPC-A check digit. Expected ${expectedCheck}, got ${digits[11]}.`);
  }
  const full = `${base11}${expectedCheck}`;

  let bits = "101";
  for (let i = 0; i < 6; i += 1) {
    bits += EAN_L[Number(full[i])];
  }
  bits += "01010";
  for (let i = 6; i < 12; i += 1) {
    bits += EAN_R[Number(full[i])];
  }
  bits += "101";

  return {
    format: "UPCA",
    bits,
    displayText: full,
    checkDigit: String(expectedCheck),
  };
}

const CODE39_MAP: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw",
  C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn",
  G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
  K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww",
  O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn",
  S: "nnwnnnwwn", T: "nnnnwnwwn", U: "wwnnnnnnw", V: "nwwnnnnnw",
  W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "$": "nwnwnwnnn",
  "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn", "*": "nwnnwnwnn",
};

function encodeCode39(raw: string): BarcodeResult {
  const upper = raw.toUpperCase();
  if (!upper) {
    throw new Error("Enter text for Code 39.");
  }
  for (const ch of upper) {
    if (ch === "*" || !CODE39_MAP[ch]) {
      throw new Error("Code 39 supports A–Z, 0–9, space, and - . $ / + %.");
    }
  }

  const withGuards = `*${upper}*`;
  const parts: string[] = [];
  for (let idx = 0; idx < withGuards.length; idx += 1) {
    const pattern = CODE39_MAP[withGuards[idx]];
    let charBits = "";
    for (let i = 0; i < pattern.length; i += 1) {
      const len = pattern[i] === "w" ? 3 : 1;
      charBits += (i % 2 === 0 ? "1" : "0").repeat(len);
    }
    parts.push(charBits);
  }

  return {
    format: "CODE39",
    bits: parts.join("0"),
    displayText: upper,
  };
}

export function generateBarcode(format: BarcodeFormat, input: string): BarcodeResult {
  switch (format) {
    case "CODE128":
      return encodeCode128B(input);
    case "EAN13":
      return encodeEan13(input);
    case "UPCA":
      return encodeUpcA(input);
    case "CODE39":
      return encodeCode39(input);
  }
}

export interface QrSvgOptions {
  matrix: QrMatrixResult;
  fgColor: string;
  bgColor: string;
  margin?: number;
  sizePx?: number;
  dotStyle?: QrDotStyle;
  eyeStyle?: QrEyeStyle;
}

export function renderQrSvgString({
  matrix,
  fgColor,
  bgColor,
  margin = 3,
  sizePx = 512,
  dotStyle = "square",
  eyeStyle = "square",
}: QrSvgOptions): string {
  const viewSize = matrix.size + margin * 2;
  const shapes: string[] = [];

  const finderOrigins: Array<[number, number]> = [
    [0, 0],
    [0, matrix.size - 7],
    [matrix.size - 7, 0],
  ];

  // Draw finder eyes cleanly if rounded/circle, or module-by-module if square
  if (eyeStyle === "square") {
    for (let r = 0; r < matrix.size; r += 1) {
      for (let c = 0; c < matrix.size; c += 1) {
        if (!matrix.modules[r][c] || !matrix.isFinderModule(r, c)) continue;
        shapes.push(`<rect x="${c + margin}" y="${r + margin}" width="1" height="1" fill="${fgColor}" />`);
      }
    }
  } else {
    for (const [top, left] of finderOrigins) {
      const x = left + margin;
      const y = top + margin;
      if (eyeStyle === "circle") {
        shapes.push(
          `<circle cx="${x + 3.5}" cy="${y + 3.5}" r="3" fill="none" stroke="${fgColor}" stroke-width="1" />`,
          `<circle cx="${x + 3.5}" cy="${y + 3.5}" r="1.5" fill="${fgColor}" />`,
        );
      } else {
        shapes.push(
          `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.6" fill="none" stroke="${fgColor}" stroke-width="1" />`,
          `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.8" fill="${fgColor}" />`,
        );
      }
    }
  }

  for (let r = 0; r < matrix.size; r += 1) {
    for (let c = 0; c < matrix.size; c += 1) {
      if (!matrix.modules[r][c] || matrix.isFinderModule(r, c)) continue;
      const x = c + margin;
      const y = r + margin;
      if (dotStyle === "dots") {
        shapes.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.42" fill="${fgColor}" />`);
      } else if (dotStyle === "rounded") {
        shapes.push(`<rect x="${x + 0.06}" y="${y + 0.06}" width="0.88" height="0.88" rx="0.28" fill="${fgColor}" />`);
      } else {
        shapes.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${fgColor}" />`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="${sizePx}" height="${sizePx}" shape-rendering="${dotStyle === "square" && eyeStyle === "square" ? "crispEdges" : "geometricPrecision"}"><rect width="100%" height="100%" fill="${bgColor}" />${shapes.join("")}</svg>`;
}

export interface BarcodeSvgOptions {
  barcode: BarcodeResult;
  fgColor: string;
  bgColor: string;
  barHeight?: number;
  showText?: boolean;
  quietZone?: number;
}

export function renderBarcodeSvgString({
  barcode,
  fgColor,
  bgColor,
  barHeight = 84,
  showText = true,
  quietZone = 10,
}: BarcodeSvgOptions): string {
  const barWidth = 2;
  const totalWidth = barcode.bits.length * barWidth + quietZone * 2;
  const textAreaHeight = showText ? 26 : 0;
  const topPad = 12;
  const bottomPad = 10;
  const totalHeight = topPad + barHeight + textAreaHeight + bottomPad;

  // Coalesce adjacent '1' bits into single crisp rect elements
  const rects: string[] = [];
  let idx = 0;
  while (idx < barcode.bits.length) {
    if (barcode.bits[idx] === "1") {
      let run = 1;
      while (idx + run < barcode.bits.length && barcode.bits[idx + run] === "1") {
        run += 1;
      }
      const x = quietZone + idx * barWidth;
      rects.push(
        `<rect x="${x}" y="${topPad}" width="${run * barWidth}" height="${barHeight}" fill="${fgColor}" />`,
      );
      idx += run;
    } else {
      idx += 1;
    }
  }

  const label = showText
    ? `<text x="${totalWidth / 2}" y="${topPad + barHeight + 20}" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="15" font-weight="600" letter-spacing="2" fill="${fgColor}">${barcode.displayText.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${totalHeight}" width="${totalWidth}" height="${totalHeight}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${bgColor}" />${rects.join("")}${label}</svg>`;
}
