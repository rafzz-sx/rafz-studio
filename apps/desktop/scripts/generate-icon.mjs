import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outPath = path.resolve(process.cwd(), 'build', 'icon.png');
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const SIZE = 256;
const raw = Buffer.alloc(SIZE * (1 + SIZE * 4));

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function insideRoundedRect(x, y, s, r) {
  const dx = Math.max(Math.abs(x - s / 2) - (s / 2 - r), 0);
  const dy = Math.max(Math.abs(y - s / 2) - (s / 2 - r), 0);
  return dx * dx + dy * dy <= r * r;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : clamp01(((px - x1) * vx + (py - y1) * vy) / lenSq);
  const cx = x1 + t * vx;
  const cy = y1 + t * vy;
  return Math.hypot(px - cx, py - cy);
}

for (let y = 0; y < SIZE; y++) {
  const rowStart = y * (1 + SIZE * 4);
  raw[rowStart] = 0; // filter none
  for (let x = 0; x < SIZE; x++) {
    const px = rowStart + 1 + x * 4;
    if (!insideRoundedRect(x, y, SIZE, 58)) {
      raw[px] = 0;
      raw[px + 1] = 0;
      raw[px + 2] = 0;
      raw[px + 3] = 0;
      continue;
    }

    // Background dark gradient
    const t = (x + y) / (SIZE * 2);
    let r = Math.round(17 + t * 8);
    let g = Math.round(19 + t * 6);
    let b = Math.round(26 + t * 14);
    let a = 255;

    // Luminous border ring
    const isInner = insideRoundedRect(x - 10, y - 10, SIZE - 20, 48);
    if (!isInner) {
      r = Math.round(139 * (1 - t) + 56 * t);
      g = Math.round(92 * (1 - t) + 189 * t);
      b = Math.round(246 * (1 - t) + 248 * t);
    }

    // Stylized bold "R" monogram strokes
    const stroke = 13;
    const dStem = distToSegment(x, y, 86, 68, 86, 188);
    const dTop = distToSegment(x, y, 86, 74, 146, 74);
    const dMid = distToSegment(x, y, 86, 128, 146, 128);
    const dCurve = Math.abs(Math.hypot(x - 144, y - 101) - 27);
    const dCurveClip = x >= 140 && y >= 70 && y <= 132 ? dCurve : 999;
    const dLeg = distToSegment(x, y, 126, 128, 178, 188);
    const d = Math.min(dStem, dTop, dMid, dCurveClip, dLeg);

    if (d <= stroke) {
      r = Math.round(139 * (1 - t) + 56 * t);
      g = Math.round(92 * (1 - t) + 189 * t);
      b = Math.round(246 * (1 - t) + 248 * t);
    }

    raw[px] = r;
    raw[px + 1] = g;
    raw[px + 2] = b;
    raw[px + 3] = a;
  }
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const idat = zlib.deflateSync(raw, { level: 9 });
const png = Buffer.concat([
  signature,
  chunk('IHDR', ihdr),
  chunk('IDAT', idat),
  chunk('IEND', Buffer.alloc(0)),
]);

fs.writeFileSync(outPath, png);
console.log(`Generated ${outPath} (${png.length} bytes)`);
