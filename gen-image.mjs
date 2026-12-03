// gen-image.mjs — procedural 1024x1024 PNG for the Haniff quote-tweet.
// Draws everything in code: a small software rasterizer (rects, circles,
// polygons, a 5x7 bitmap font) plus a hand-written PNG encoder (zlib via
// node:zlib, CRC32 by hand). No image is downloaded or read from disk.
// Concept: Haniff's post says make.fun bounties are the only daily grind
// that pays out instantly ("instan cair") — so the poster is a gold coin
// with a lightning bolt, a 7-day streak calendar, and the words
// DAILY GRIND / INSTAN CAIR.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;
const img = new Uint8Array(W * H * 3);

// ---- palette ----
const NAVY = [11, 16, 38];
const NAVY2 = [20, 29, 66];
const DOT = [28, 38, 82];
const GOLD = [245, 184, 30];
const GOLD_LIGHT = [255, 211, 77];
const GOLD_DARK = [201, 138, 18];
const WHITE = [255, 255, 255];
const TEAL = [45, 212, 191];

// ---- rasterizer ----
function setPx(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  img[i] = c[0];
  img[i + 1] = c[1];
  img[i + 2] = c[2];
}

function fillRect(x, y, w, h, c) {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) setPx(i, j, c);
}

function fillCircle(cx, cy, r, c) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) setPx(x, cy + dy, c);
  }
}

function drawLine(x0, y0, x1, y1, c) {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPx(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function drawThickLine(x0, y0, x1, y1, w, c) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    fillCircle(x, y, Math.floor(w / 2), c);
  }
}

// Scanline polygon fill.
function fillPolygon(pts, c) {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of pts) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) setPx(x, y, c);
    }
  }
}

function drawStar(cx, cy, r, c) {
  const pts = [];
  for (let k = 0; k < 8; k++) {
    const ang = (Math.PI / 4) * k - Math.PI / 2;
    const rad = k % 2 === 0 ? r : r * 0.32;
    pts.push([cx + Math.round(Math.cos(ang) * rad), cy + Math.round(Math.sin(ang) * rad)]);
  }
  fillPolygon(pts, c);
}

// ---- 5x7 bitmap font (rows are 5-bit values, MSB = leftmost pixel) ----
const FONT = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
  "-": [0, 0, 0, 0x1f, 0, 0, 0],
  "/": [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
};

function textWidth(str, scale) {
  return str.length * 5 * scale + (str.length - 1) * scale;
}

function drawText(str, x, y, scale, c) {
  let cx = x;
  for (const ch of str.toUpperCase()) {
    const glyph = FONT[ch] ?? FONT[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row] & (1 << (4 - col))) {
          fillRect(cx + col * scale, y + row * scale, scale, scale, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(str, y, scale, c) {
  drawText(str, Math.floor((W - textWidth(str, scale)) / 2), y, scale, c);
}

// ---- scene ----
fillRect(0, 0, W, H, NAVY);
// dot grid
for (let y = 32; y < H; y += 64)
  for (let x = 32; x < W; x += 64) fillCircle(x, y, 2, DOT);
// diagonal accent stripes, top corners
for (let i = 0; i < 5; i++) {
  drawThickLine(40 + i * 26, 0, 0, 40 + i * 26, 5, NAVY2);
  drawThickLine(984 - i * 26, 0, 1024, 40 + i * 26, 5, NAVY2);
}

// headline
drawTextCentered("DAILY GRIND", 64, 12, GOLD);
fillRect(122, 162, 780, 4, GOLD_DARK);
drawTextCentered("THE ONLY GRIND THAT PAYS TODAY", 182, 4, WHITE);

// big coin
fillCircle(512, 480, 180, GOLD);
fillCircle(512, 480, 164, GOLD_DARK);
fillCircle(512, 480, 152, GOLD);
fillCircle(512, 480, 140, GOLD_LIGHT);
// lightning bolt, local coords around (0,0), placed at coin centre
const BOLT = [
  [53, -150],
  [-17, 25],
  [28, 25],
  [-42, 160],
  [73, 0],
  [28, 0],
];
function boltAt(cx, cy, s, c) {
  fillPolygon(
    BOLT.map(([x, y]) => [Math.round(cx + x * s), Math.round(cy + y * s)]),
    c,
  );
}
boltAt(512, 480, 1, NAVY);

// small coins with mini bolts
for (const [cx, cy] of [
  [170, 640],
  [854, 640],
]) {
  fillCircle(cx, cy, 60, GOLD);
  fillCircle(cx, cy, 52, GOLD_DARK);
  fillCircle(cx, cy, 46, GOLD_LIGHT);
  boltAt(cx, cy, 0.3, NAVY);
}

// sparkles
drawStar(120, 300, 18, GOLD_LIGHT);
drawStar(920, 280, 14, GOLD_LIGHT);
drawStar(880, 760, 16, TEAL);
drawStar(140, 760, 12, TEAL);
drawStar(512, 250, 10, GOLD_LIGHT);

// 7-day streak calendar
drawTextCentered("SETIAP HARI", 724, 4, WHITE);
const boxW = 90;
const boxH = 80;
const gap = 12;
const totalW = 7 * boxW + 6 * gap;
const x0 = Math.floor((W - totalW) / 2);
const y0 = 768;
for (let d = 0; d < 7; d++) {
  const bx = x0 + d * (boxW + gap);
  if (d === 6) {
    fillRect(bx, y0, boxW, boxH, GOLD);
    drawThickLine(bx + 22, y0 + 42, bx + 40, y0 + 60, 8, NAVY);
    drawThickLine(bx + 40, y0 + 60, bx + 70, y0 + 24, 8, NAVY);
  } else {
    fillRect(bx, y0, boxW, boxH, NAVY2);
    for (let t = 0; t < 3; t++) {
      drawLine(bx, y0 + t, bx + boxW, y0 + t, WHITE);
      drawLine(bx, y0 + boxH - 1 - t, bx + boxW, y0 + boxH - 1 - t, WHITE);
      drawLine(bx + t, y0, bx + t, y0 + boxH, WHITE);
      drawLine(bx + boxW - 1 - t, y0, bx + boxW - 1 - t, y0 + boxH, WHITE);
    }
    drawText(String(d + 1), bx + 38, y0 + 26, 4, GOLD_LIGHT);
  }
}

// footer
drawTextCentered("INSTAN CAIR", 884, 11, GOLD);
drawTextCentered("MAKE.FUN", 972, 3, GOLD_LIGHT);

// ---- PNG encoder (8-bit RGB, filter 0) ----
const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0; // filter: none
  raw.set(img.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // color type RGB
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
writeFileSync("media.png", png);
console.log(`media.png written: ${png.length} bytes, ${W}x${H}`);
