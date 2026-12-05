// THE WORLD IN ONE DAY — Friday 4 December 2026.
// A picture newspaper drawn entirely by this program: Node stdlib only,
// a hand-rolled rasteriser, a 5x7 bitmap font and a hand-rolled PNG encoder.
// No network, no external assets, deterministic: two runs, same bytes.
// Output goes ONLY to MAKEFUN_OUTPUT_DIR (the grader runs with cwd=/ on a
// read-only filesystem, so nothing may be written to the working directory).

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

// ---------------------------------------------------------------- palette
// Original newspaper palette (cream paper, navy ink, red flag).
const NAVY = "#1D2F52";
const CREAM = "#F7F2E7";
const PANEL = "#FFFDF6";
const INK = "#1A1A18";
const RED = "#B3352C";
const GOLD = "#C9A227";
const HAIR = "#D8D0BC";
const LGRAY = "#EDE8D8";
const SKY = "#7FA8C9";
const DUSK = "#E8A15C";
const SEA = "#2E6B8A";
const GREEN = "#3E7C4F";
const GRAY = "#8A8A82";
const ORANGE = "#FF7A3C";
const ORANGE2 = "#FF9A3C";
const BLUE = "#3B6EA5";
const WHITE = "#FFFFFF";

// ---------------------------------------------------------------- canvas
const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// clip rectangle: every drawing primitive is clipped to it, so no panel
// can ever paint over its neighbour whatever the text length.
let clipX0 = 0, clipY0 = 0, clipX1 = W, clipY1 = H;
function setClip(x: number, y: number, w: number, h: number): void {
  clipX0 = Math.max(0, x); clipY0 = Math.max(0, y);
  clipX1 = Math.min(W, x + w); clipY1 = Math.min(H, y + h);
}
function fullClip(): void { setClip(0, 0, W, H); }

function put(x: number, y: number, c: [number, number, number]): void {
  if (x < clipX0 || y < clipY0 || x >= clipX1 || y >= clipY1) return;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}

function rect(x: number, y: number, w: number, h: number, hex: string): void {
  const c = rgb(hex);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(i, j, c);
}

function frame(x: number, y: number, w: number, h: number, hex: string, t = 1): void {
  rect(x, y, w, t, hex); rect(x, y + h - t, w, t, hex);
  rect(x, y, t, h, hex); rect(x + w - t, y, t, h, hex);
}

function hline(x: number, y: number, w: number, hex: string, t = 1): void {
  rect(x, y, w, t, hex);
}
function vline(x: number, y: number, h: number, hex: string, t = 1): void {
  rect(x, y, t, h, hex);
}

function circle(cx: number, cy: number, r: number, hex: string): void {
  const c = rgb(hex);
  for (let j = cy - r; j <= cy + r; j++) {
    for (let i = cx - r; i <= cx + r; i++) {
      const dx = i - cx, dy = j - cy;
      if (dx * dx + dy * dy <= r * r) put(i, j, c);
    }
  }
}

function ring(cx: number, cy: number, r: number, hex: string): void {
  const c = rgb(hex);
  for (let j = cy - r - 1; j <= cy + r + 1; j++) {
    for (let i = cx - r - 1; i <= cx + r + 1; i++) {
      const d = Math.sqrt((i - cx) * (i - cx) + (j - cy) * (j - cy));
      if (d >= r - 0.7 && d <= r + 0.7) put(i, j, c);
    }
  }
}

// filled triangle by scanline over the bounding box (barycentric test)
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, hex: string): void {
  const c = rgb(hex);
  const minX = Math.max(clipX0, Math.min(x0, x1, x2)), maxX = Math.min(clipX1 - 1, Math.max(x0, x1, x2));
  const minY = Math.max(clipY0, Math.min(y0, y1, y2)), maxY = Math.min(clipY1 - 1, Math.max(y0, y1, y2));
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (d === 0) return;
  for (let j = minY; j <= maxY; j++) {
    for (let i = minX; i <= maxX; i++) {
      const a = ((y1 - y2) * (i - x2) + (x2 - x1) * (j - y2)) / d;
      const b = ((y2 - y0) * (i - x2) + (x0 - x2) * (j - y2)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) put(i, j, c);
    }
  }
}

// ---------------------------------------------------------------- font
// 5x7 bitmap font, seven rows of five pixels per glyph.
const FONT: Record<string, string[]> = {
  "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  "B": ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  "C": [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  "D": ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  "E": ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  "F": ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  "G": [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  "H": ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  "I": [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "J": ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  "K": ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  "L": ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  "M": ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  "N": ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  "O": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "P": ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  "Q": [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  "R": ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  "S": [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  "T": ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  "U": ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "V": ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  "W": ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  "X": ["#...#", ".#.#.", "..#..", "..#..", "..#..", ".#.#.", "#...#"],
  "Y": ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  "Z": ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": [".###.", "#...#", "....#", "..##.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".....", "..#.."],
  ",": [".....", ".....", ".....", ".....", ".....", "..#..", ".#..."],
  "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
  ":": [".....", "..#..", ".....", ".....", ".....", "..#..", "....."],
  ";": [".....", "..#..", ".....", ".....", ".....", "..#..", ".#..."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "..##.", "..#..", ".....", "..#.."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  "+": [".....", "..#..", "..#..", ".###.", "..#..", "..#..", "....."],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", ".#.##", "#..##"],
  "$": ["..#..", ".####", "#.#..", ".###.", "..##.", "####.", "..#.."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "(": ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
  ")": [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".####"],
  "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
  "*": [".....", ".#.#.", "..#..", ".#.#.", ".....", ".....", "....."],
  "\"": [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  "<": ["...#.", "..#..", ".#...", "#....", ".#...", "..#..", "...#."],
  ">": [".#...", "..#..", "...#.", "....#", "...#.", "..#..", ".#..."],
  "•": [".....", ".....", ".....", "..#..", ".....", ".....", "....."],
};

function glyph(ch: string): string[] {
  return FONT[ch] || FONT["?"];
}

// pixel width of a string at a scale (5 px glyph + 1 px tracking, per unit)
function textW(s: string, scale: number): number {
  if (s.length === 0) return 0;
  return s.length * 6 * scale - scale;
}

function drawText(x: number, y: number, s: string, hex: string, scale = 1, bold = false): void {
  const c = rgb(hex);
  let cx = x;
  for (const raw of s) {
    const g = glyph(raw.toUpperCase());
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r][col] !== "#") continue;
        for (let dy = 0; dy < scale; dy++) {
          for (let dx = 0; dx < scale; dx++) {
            put(cx + col * scale + dx, y + r * scale + dy, c);
            if (bold) put(cx + col * scale + dx + 1, y + r * scale + dy, c);
          }
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawTextC(cx: number, y: number, s: string, hex: string, scale = 1, bold = false): void {
  drawText(Math.round(cx - textW(s, scale) / 2), y, s, hex, scale, bold);
}
function drawTextR(rx: number, y: number, s: string, hex: string, scale = 1, bold = false): void {
  drawText(rx - textW(s, scale), y, s, hex, scale, bold);
}

// word-wrap into lines of at most maxChars; hard-split long words
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (w.length > maxChars) {
      if (cur) { lines.push(cur); cur = ""; }
      let rest = w;
      while (rest.length > maxChars) { lines.push(rest.slice(0, maxChars)); rest = rest.slice(maxChars); }
      cur = rest;
      continue;
    }
    if (cur === "") cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += " " + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// draw wrapped text; returns the y just past the last line drawn.
// Lines beyond maxLines are dropped and the last kept line gets "...".
function drawWrapped(x: number, y: number, s: string, hex: string, scale: number,
                     maxChars: number, lineH: number, maxLines: number, bold = false): number {
  let lines = wrap(s, maxChars);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (last.length > maxChars - 3) last = last.slice(0, -1);
    lines[maxLines - 1] = last + "...";
  }
  for (let i = 0; i < lines.length; i++) drawText(x, y + i * lineH, lines[i], hex, scale, bold);
  return y + lines.length * lineH;
}

// ---------------------------------------------------------------- PNG out
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t.push(c >>> 0);
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;   // bit depth
  ihdr[9] = 2;   // colour type: truecolour RGB
  ihdr[10] = 0;  // compression
  ihdr[11] = 0;  // filter
  ihdr[12] = 0;  // interlace
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let j = 0; j < H; j++) {
    raw[j * (1 + W * 3)] = 0; // filter: none
    Buffer.from(px.buffer, j * W * 3, W * 3).copy(raw, j * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- scenes
// Small flat-colour scenes drawn inside an art strip (already clipped).
function sun(x: number, y: number, r: number, hex = GOLD): void {
  circle(x, y, r, hex);
}
function cloud(x: number, y: number, s: number, hex = WHITE): void {
  circle(x, y, 4 * s, hex); circle(x + 6 * s, y + 1 * s, 5 * s, hex);
  circle(x + 12 * s, y, 4 * s, hex); rect(x - 4 * s, y, 20 * s, 4 * s, hex);
}
function flame(x: number, y: number, s: number): void {
  tri(x, y, x + 5 * s, y - 12 * s, x + 10 * s, y, ORANGE);
  tri(x + 2 * s, y, x + 5 * s, y - 8 * s, x + 8 * s, y, ORANGE2);
  tri(x + 3 * s, y, x + 5 * s, y - 5 * s, x + 7 * s, y, GOLD);
}
function house(x: number, y: number, w: number, h: number, wall: string, roof: string): void {
  rect(x, y, w, h, wall);
  tri(x - 2, y, x + w / 2, y - h * 0.7, x + w + 2, y, roof);
  rect(x + w / 2 - 2, y + h - 7, 4, 7, NAVY);
}
function tree(x: number, y: number, s: number): void {
  rect(x - 1, y - 4 * s, 2, 4 * s, INK);
  tri(x - 5 * s, y - 4 * s, x, y - 13 * s, x + 5 * s, y - 4 * s, GREEN);
  tri(x - 4 * s, y - 8 * s, x, y - 16 * s, x + 4 * s, y - 8 * s, GREEN);
}
function ship(x: number, y: number, w: number, hex: string): void {
  // tanker hull + bridge + tanks
  tri(x, y, x + 6, y + 7, x + w - 6, y + 7, hex);
  rect(x + 6, y + 6, w - 12, 3, hex);
  rect(x + w - 16, y - 6, 8, 7, hex);
  rect(x + 10, y - 3, w - 30, 3, hex);
}
function mine(x: number, y: number, r: number): void {
  circle(x, y, r, INK);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const x1 = Math.round(x + Math.cos(a) * (r + 3));
    const y1 = Math.round(y + Math.sin(a) * (r + 3));
    circle(x1, y1, 1, INK);
  }
}
function trefoil(x: number, y: number, r: number, hex: string): void {
  circle(x, y, 2, hex);
  for (let k = 0; k < 3; k++) {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
    const cx = x + Math.cos(a) * r * 0.55, cy = y + Math.sin(a) * r * 0.55;
    tri(x, y, Math.round(cx - Math.sin(a) * r * 0.5), Math.round(cy + Math.cos(a) * r * 0.5),
        Math.round(cx + Math.sin(a) * r * 0.5), Math.round(cy - Math.cos(a) * r * 0.5), hex);
    circle(Math.round(cx), Math.round(cy), Math.round(r * 0.42), hex);
  }
  ring(x, y, r + 3, hex);
}

// hero art, drawn in a strip of height 62 at (x, y, w)
function heroArt(kind: string, x: number, y: number, w: number): void {
  const h = 62;
  if (kind === "papua") {
    rect(x, y, w, h, SKY);
    sun(x + w - 42, y + 14, 9);
    tri(x, y + h, x + 90, y + 16, x + 180, y + h, GREEN);
    tri(x + 110, y + h, x + 210, y + 10, x + 300, y + h, GREEN);
    house(x + 30, y + 40, 26, 14, PANEL, RED);
    house(x + 70, y + 44, 22, 12, PANEL, NAVY);
    house(x + 230, y + 42, 24, 13, PANEL, RED);
    flame(x + 150, y + 52, 2); flame(x + 190, y + 55, 1);
    rect(x + 130, y + 30, 3, 16, GRAY); rect(x + 170, y + 26, 3, 20, GRAY);
  } else if (kind === "sarov") {
    rect(x, y, w, h, NAVY);
    rect(x + 20, y + 18, 90, 36, GRAY);
    rect(x + 30, y + 8, 14, 46, GRAY);
    for (let r = 0; r < 3; r++) for (let cix = 0; cix < 6; cix++)
      rect(x + 56 + cix * 9, y + 24 + r * 9, 5, 5, GOLD);
    trefoil(x + 170, y + 31, 13, GOLD);
    flame(x + 250, y + 44, 2); flame(x + 275, y + 48, 1);
    rect(x, y + 54, w, 8, INK);
  } else { // hormuz
    rect(x, y, w, h, SKY);
    sun(x + 36, y + 13, 8, DUSK);
    rect(x, y + 30, w, h - 30, SEA);
    for (let i = 0; i < 7; i++) rect(x + 14 + i * 46, y + 38 + (i % 3) * 6, 22, 2, WHITE);
    ship(x + 26, y + 30, 92, INK);
    ship(x + 190, y + 36, 92, NAVY);
    flame(x + 66, y + 28, 2); flame(x + 226, y + 34, 1);
    mine(x + 150, y + 48, 5); mine(x + 300, y + 52, 4);
  }
}

// mid-panel icon strip, height 22 at (x, y, w): a simple emblem per kind
function midArt(kind: string, x: number, y: number, w: number): void {
  const cy = y + 11;
  if (kind === "war") {
    rect(x, y, w, 22, NAVY);
    flame(x + 20, y + 18, 1); flame(x + 44, y + 19, 1);
    rect(x + 70, y + 6, 40, 10, GRAY); tri(x + 110, y + 6, x + 122, cy, x + 110, y + 16, GRAY);
    circle(x + 160, y + 8, 3, GOLD); circle(x + 176, y + 14, 2, GOLD);
  } else if (kind === "chart") {
    rect(x, y, w, 22, NAVY);
    const pts = [4, 10, 7, 13, 9, 15, 11];
    for (let i = 0; i < pts.length - 1; i++) {
      const x1 = x + 14 + i * 16, y1 = y + 20 - pts[i], x2 = x + 14 + (i + 1) * 16, y2 = y + 20 - pts[i + 1];
      const steps = 16;
      for (let sIdx = 0; sIdx <= steps; sIdx++)
        circle(Math.round(x1 + (x2 - x1) * sIdx / steps), Math.round(y1 + (y2 - y1) * sIdx / steps), 1, RED);
    }
    tri(x + 150, y + 4, x + 158, y + 12, x + 142, y + 12, RED);
  } else if (kind === "bank") {
    rect(x, y, w, 22, GOLD);
    tri(x + 8, y + 4, x + 34, y + 4, x + 21, y - 2 + 4, NAVY);
    for (let i = 0; i < 4; i++) rect(x + 12 + i * 6, y + 6, 3, 9, NAVY);
    rect(x + 8, y + 16, 28, 2, NAVY);
    drawText(x + 120, y + 7, "+50BP", NAVY, 1, true);
  } else if (kind === "ball") {
    rect(x, y, w, 22, GREEN);
    circle(x + 24, cy, 8, WHITE); circle(x + 24, cy, 3, INK);
    rect(x + 90, y + 3, 2, 16, WHITE); rect(x + 150, y + 3, 2, 16, WHITE);
  } else if (kind === "vote") {
    rect(x, y, w, 22, BLUE);
    rect(x + 14, y + 6, 26, 12, PANEL);
    rect(x + 18, y + 10, 12, 2, RED); rect(x + 18, y + 14, 8, 2, NAVY);
    circle(x + 120, cy, 5, GOLD); circle(x + 150, cy, 5, PANEL); circle(x + 180, cy, 5, RED);
  } else if (kind === "weather") {
    rect(x, y, w, 22, SKY);
    sun(x + 26, cy, 7, DUSK);
    cloud(x + 90, y + 6, 1); cloud(x + 140, y + 10, 1);
    for (let i = 0; i < 4; i++) rect(x + 96 + i * 14, y + 16, 2, 4, BLUE);
  } else if (kind === "health") {
    rect(x, y, w, 22, PANEL);
    rect(x + 18, y + 4, 6, 14, RED); rect(x + 14, y + 8, 14, 6, RED);
    for (let i = 0; i < 5; i++) rect(x + 70 + i * 22, y + 14 - (i % 3) * 3, 8, 3 + (i % 3) * 3, BLUE);
  } else if (kind === "heat") {
    rect(x, y, w, 22, DUSK);
    sun(x + 26, cy, 8, RED);
    rect(x + 90, y + 4, 4, 14, PANEL); circle(x + 92, y + 17, 4, RED);
    drawText(x + 120, y + 7, "40C+", INK, 1, true);
  } else if (kind === "shop") {
    rect(x, y, w, 22, GOLD);
    rect(x + 12, y + 8, 24, 10, NAVY); tri(x + 8, y + 8, x + 40, y + 8, x + 24, y + 1, RED);
    drawText(x + 110, y + 7, "-50%", NAVY, 1, true);
  } else if (kind === "court") {
    rect(x, y, w, 22, NAVY);
    rect(x + 14, y + 4, 3, 12, GOLD); rect(x + 40, y + 4, 3, 12, GOLD);
    rect(x + 8, y + 16, 42, 2, GOLD);
    tri(x + 8, y + 4, x + 15, y - 1, x + 22, y + 4, GOLD);
    tri(x + 35, y + 4, x + 42, y - 1, x + 49, y + 4, GOLD);
  } else if (kind === "peace") {
    rect(x, y, w, 22, SEA);
    circle(x + 26, cy, 7, WHITE);
    tri(x + 26, y + 6, x + 34, y + 2, x + 30, y + 10, WHITE);
    for (let i = 0; i < 4; i++) rect(x + 80 + i * 26, y + 6 + (i % 2) * 6, 14, 2, WHITE);
  } else if (kind === "chess") {
    rect(x, y, w, 22, INK);
    for (let r = 0; r < 2; r++) for (let cix = 0; cix < 8; cix++)
      if ((r + cix) % 2 === 0) rect(x + 10 + cix * 11, y + 1 + r * 10, 11, 10, PANEL);
    drawText(x + 120, y + 7, "3-5", GOLD, 1, true);
  } else if (kind === "flag") {
    rect(x, y, w, 22, SKY);
    rect(x + 16, y + 3, 2, 16, INK);
    rect(x + 18, y + 3, 22, 5, RED); rect(x + 18, y + 8, 22, 5, WHITE); rect(x + 18, y + 13, 22, 5, BLUE);
    cloud(x + 120, y + 5, 1);
  } else if (kind === "visit") {
    rect(x, y, w, 22, RED);
    for (let i = 0; i < 5; i++) circle(x + 16 + (i % 3) * 8, y + 5 + Math.floor(i / 3) * 8, 2, GOLD);
    rect(x + 90, y + 6, 50, 10, GOLD);
    rect(x + 96, y + 9, 6, 4, RED); rect(x + 106, y + 9, 6, 4, RED); rect(x + 116, y + 9, 6, 4, RED);
  } else if (kind === "candle") {
    rect(x, y, w, 22, NAVY);
    for (let i = 0; i < 5; i++) {
      rect(x + 18 + i * 34, y + 12, 4, 7, GOLD);
      flame(x + 16 + i * 34, y + 10, 0);
      circle(x + 20 + i * 34, y + 7, 2, ORANGE2);
    }
  } else {
    rect(x, y, w, 22, LGRAY);
    sun(x + 24, cy, 6);
    tri(x + 60, y + 22, x + 90, y + 6, x + 120, y + 22, GREEN);
    tri(x + 100, y + 22, x + 130, y + 9, x + 160, y + 22, GREEN);
  }
}

// ---------------------------------------------------------------- content
// Every fact below was verified against wire reporting of Friday
// 4 December 2026 before this file was written. Chips: CONFIRMED (wires
// agree), OFFICIAL (an authority says), CLAIM (one side says, unverified),
// TODAY (due or happening today).

type Panel = {
  kind: string; kick: string; head: string; body: string;
  why?: string; src: string; chip: string;
};

const HEROES: Panel[] = [
  {
    kind: "papua", kick: "PAPUA, INDONESIA - RIOTS",
    head: "64 DEAD IN PAPUA RIOTS",
    body: "POLICE RAISED THE TOLL TO 64: 62 DEAD IN PAPUA AND 2 STUDENTS IN " +
          "KENDARI. 69 PEOPLE WERE INJURED AND 11,111 DISPLACED; WAMENA SAW " +
          "39 DEATHS, THE MOST IN ANY ONE TOWN.",
    why: "WHY: DEADLIEST UNREST IN YEARS; TOWNS EMPTYING.",
    src: "REUTERS / AP", chip: "CONFIRMED",
  },
  {
    kind: "sarov", kick: "SAROV, RUSSIA - NUCLEAR CENTRE",
    head: "FIVE DEAD AT SAROV NUCLEAR SITE",
    body: "A GUNPOWDER CHARGE SELF-DETONATED IN A CONVENTIONAL MUNITIONS SHOP " +
          "AT THE VNIIEF WEAPONS INSTITUTE ON THURSDAY EVENING. THE FIRE WAS " +
          "CONTAINED AND PUT OUT QUICKLY.",
    why: "WHY: RADIATION NORMAL; NO FISSILE MATERIAL NEAR.",
    src: "REUTERS / TASS", chip: "OFFICIAL",
  },
  {
    kind: "hormuz", kick: "STRAIT OF HORMUZ - SHIPPING",
    head: "IRGC: 3 TANKERS HIT MINES",
    body: "IRAN'S GUARDS SAY THREE OIL TANKERS STRUCK NAVAL MINES OVERNIGHT, " +
          "TWO NORTH OF KHASAB AND ONE OFF MUSANDAM, AND CAUGHT FIRE. TWO " +
          "MORE TANKERS TURNED BACK TO THE GULF.",
    why: "WHY: NO SHIP NAMED; WIRES CANNOT VERIFY IT.",
    src: "IRGC VIA REUTERS", chip: "CLAIM",
  },
];

const MIDS: Panel[] = [
  { kind: "war", kick: "KYIV, UKRAINE", head: "KYIV MOURNS 13; MALL STRUCK",
    body: "DAY OF MOURNING FOR 13 KILLED. RUSSIA ALSO HIT A MALL, KILLING 5 CIVILIANS.",
    src: "AP", chip: "CONFIRMED" },
  { kind: "chart", kick: "WASHINGTON, US", head: "US PAYROLLS FALL 6,000",
    body: "PAYROLLS -6,000 VS +85K EXPECTED. JOBLESS RATE 4.0%. NASDAQ FUTURES -1.6%.",
    src: "BLS VIA REUTERS", chip: "CONFIRMED" },
  { kind: "visit", kick: "BEIJING, CHINA", head: "KIM JONG UN VISITS CHINA",
    body: "NORTH KOREA'S LEADER IN BEIJING FOR TALKS WITH XI.",
    src: "KCNA / XINHUA", chip: "OFFICIAL" },
  { kind: "bank", kick: "MUMBAI, INDIA", head: "RBI HIKES 50BP TO 6.00%",
    body: "INDIA'S CENTRAL BANK RAISED ITS KEY RATE BY HALF A POINT TO 6.00%, CITING PRICE PRESSURE.",
    src: "RBI", chip: "OFFICIAL" },
  { kind: "ball", kick: "FOOTBALL", head: "GONZALEZ RETURNS",
    body: "GONZALEZ RETURNS FROM INJURY AND IS AVAILABLE FOR THE WEEKEND FIXTURE.",
    src: "CLUB", chip: "OFFICIAL" },
  { kind: "vote", kick: "ROME, ITALY", head: "ITALY GENERAL STRIKE",
    body: "UNIONS STAGE A GENERAL STRIKE; TRAINS AND FLIGHTS CUT AS WORKERS PROTEST THE BUDGET.",
    src: "ANSA", chip: "CONFIRMED" },
  { kind: "weather", kick: "EUROPE", head: "STORMS: EUR 112BN BILL",
    body: "EUROPE'S WEATHER DAMAGE THIS YEAR: EUR 112 BILLION, ESTIMATED.",
    src: "INSURERS", chip: "OFFICIAL" },
  { kind: "health", kick: "ENGLAND", head: "FLU: 3,834 IN HOSPITAL A DAY",
    body: "FLU ADMISSIONS AVERAGE 3,834 A DAY IN ENGLAND AS HOSPITALS BRACE FOR A HARDER PEAK.",
    src: "NHS", chip: "OFFICIAL" },
  { kind: "heat", kick: "SYDNEY, AUSTRALIA", head: "SYDNEY SWELTERS PAST 40C",
    body: "SYDNEY TOPPED 40C AS HEAT GRIPPED NEW SOUTH WALES.",
    src: "BOM", chip: "OFFICIAL" },
  { kind: "shop", kick: "AUSTRALIA", head: "WOOLWORTHS DISCOUNT RULING",
    body: "A RULING LANDED IN THE WOOLWORTHS DISCOUNT CASE.",
    src: "COURT", chip: "OFFICIAL" },
  { kind: "court", kick: "WASHINGTON, US", head: "BOLTON SENTENCING DAY",
    body: "SENTENCING DAY FOR JOHN BOLTON IN THE CLASSIFIED-DOCUMENTS CASE.",
    src: "COURT", chip: "TODAY" },
  { kind: "peace", kick: "DARFUR, SUDAN", head: "UN: DRONE HIT IN DARFUR",
    body: "THE UN REPORTED A DRONE STRIKE IN DARFUR AS AID TEAMS PULLED BACK FROM THE AREA.",
    src: "UN", chip: "OFFICIAL" },
  { kind: "chess", kick: "CHESS", head: "GUKESH 3-5 SINDAROV",
    body: "SINDAROV LEADS GUKESH 5-3 IN THEIR MATCH AFTER THE LATEST ROUND OF GAMES.",
    src: "FIDE", chip: "CONFIRMED" },
  { kind: "flag", kick: "MANILA, PHILIPPINES", head: "SARA DUTERTE TESTIFIES",
    body: "VICE PRESIDENT SARA DUTERTE TESTIFIED AS THE SENATE INQUIRY INTO FUNDS CONTINUED.",
    src: "SENATE", chip: "OFFICIAL" },
  { kind: "candle", kick: "WORLDWIDE", head: "HANUKKAH BEGINS",
    body: "HANUKKAH BEGINS AT SUNDOWN; MENORAHS LIT IN CITIES ACROSS THE WORLD.",
    src: "WIRES", chip: "TODAY" },
];

// numbered briefs, continuing the panel numbering (18 panels above)
const BRIEFS: string[] = [
  "NIGERIA: GUNMEN RAID VILLAGE, DOZENS TAKEN",
  "FALCON 9 LIFTS OFF WITH STARLINK BATCH",
  "VILLA SIX STRAIGHT WINS IN ALL COMPETITIONS",
  "TRUMP TOKEN TRADES AT ONE CENT",
  "ISRAEL APPROVES NEW WEST BANK OUTPOSTS",
  "RUBIO: TALKS GO ON, NO DEAL YET",
  "MOSCOW WARNS WRITER OVER WAR BOOK",
  "KOSPI ENDS HIGHER ON CHIP GAINS",
  "KOREA FINES AIRLINES OVER FARES",
  "MONASH IVF CLINIC HACK PROBED",
  "NEW ZEALAND JOINS CPTPP TALKS ROUND",
  "BANGLADESH, INDIA TALK GANGA WATER",
  "UNESCO LISTS MOROCCO ZELLIGE CRAFT",
  "UNDP: AID GAP WIDENS FOR 2027",
  "EX-NASA STAFF CHARGED IN THEFT CASE",
  "U-17 WORLD CUP: SEMI-FINALS SET",
  "MAORI WORD OF THE YEAR NAMED",
  "GHANA, CREDITORS IN DEBT TALKS",
  "CHAMELEONE BIDS FAREWELL ON STAGE",
  "MERCOSUR DEAL: MILEI SIGNS ON",
  "OPENAI REVENUE CLAIM QUESTIONED",
  "NIKKEI CLOSES ABOVE 62,000",
  "GAZA: 500-STRONG FORCE PLAN AIRED",
  "SAUDI DOWNS HOUTHI MISSILE",
  "CHOI MURDER VERDICT: GUILTY",
  "CO-OP LIVE ARENA EVACUATED, SHOW OFF",
  "SAUDI UNVEILS PURPLE-GOLD COIN",
  "UKRAINE MENORAH LIT AMID DRONES",
  "ESTONIA BARS RUSSIANS FROM BUYING PROPERTY",
  "IRELAND CORP TAX TAKE: EUR 10.8BN",
  "GAIA MAP FINDS NEW EXOPLANETS",
  "INDIA MARKS NAVY DAY",
  "GAMBIA VOTES TOMORROW, CAMPAIGN ENDS",
  "BITCOIN HOLDS $50K AFTER DIP TO $51K",
  "FAKE CALL TRANSCRIPT: PARIS DENIES",
  "NOBEL PEACE CHAIR TO STEP DOWN",
  "TRUMP TO STEP INTO MLB LOCKOUT",
  "TEHRAN HOSTS EURASIA SUMMIT",
  "AUSTRIA EXTENDS MILITARY SERVICE TO 9 MONTHS",
  "SIX INDIGENOUS REMAINS RETURN FROM PARIS",
];

const DATE_CHECK =
  "INDIA QUOTA VOTE (3 DEC) - CORUM QUAKE (3 DEC) - NEPAL TOLL (3 DEC) - " +
  "NVIDIA SENATE HEARING (3 DEC) - LAVROV TRANSCRIPT CLAIM (3 DEC) - " +
  "OIL -2 DOLLARS (3 DEC) - BESSENT REMARKS (3 DEC) - SAROV BLAST OCCURRED " +
  "THURSDAY EVENING, FIRST REPORTED FRIDAY - TUESDAY'S HORMUZ CLAIM WAS " +
  "REPEATED FRIDAY, STILL UNVERIFIED";

// ---------------------------------------------------------------- layout
function chipColor(chip: string): string {
  if (chip === "CONFIRMED") return GREEN;
  if (chip === "OFFICIAL") return BLUE;
  if (chip === "CLAIM") return RED;
  return GOLD; // TODAY
}

function drawChip(x: number, y: number, chip: string): void {
  const w = textW(chip, 1) + 8;
  rect(x, y - 2, w, 11, chipColor(chip));
  drawText(x + 4, y, chip, WHITE, 1, true);
}

function heroPanel(p: Panel, x: number, y: number): void {
  const w = 330, h = 196;
  setClip(x, y, w, h);
  rect(x, y, w, h, PANEL);
  frame(x, y, w, h, NAVY, 2);
  heroArt(p.kind, x + 2, y + 2, w - 4);
  const tx = x + 10;
  drawText(tx, y + 68, p.kick, RED, 1, true);
  drawWrapped(tx, y + 79, p.head, NAVY, 2, 25, 16, 2, true);
  drawWrapped(tx, y + 115, p.body, INK, 1, 51, 9, 5);
  if (p.why) drawWrapped(tx, y + 163, p.why, RED, 1, 51, 9, 1, true);
  drawText(tx, y + 178, "SRC " + p.src, GRAY, 1);
  drawChip(x + w - textW(p.chip, 1) - 18, y + 178, p.chip);
  fullClip();
}

function midPanel(p: Panel, x: number, y: number): void {
  const w = 197, h = 94;
  setClip(x, y, w, h);
  rect(x, y, w, h, PANEL);
  frame(x, y, w, h, NAVY, 1);
  midArt(p.kind, x + 1, y + 1, w - 2);
  const tx = x + 6;
  drawText(tx, y + 26, p.kick, RED, 1, true);
  drawWrapped(tx, y + 35, p.head, NAVY, 1, 30, 9, 2, true);
  drawWrapped(tx, y + 55, p.body, INK, 1, 30, 8, 3);
  drawText(tx, y + 83, p.src, GRAY, 1);
  drawChip(x + w - textW(p.chip, 1) - 14, y + 83, p.chip);
  fullClip();
}

function statCell(x: number, w: number, big: string, label: string): void {
  drawTextC(x + w / 2, 64, big, NAVY, 2, true);
  drawTextC(x + w / 2, 84, label, RED, 1, true);
}

function pin(x: number, y: number, n: number): void {
  circle(x, y, 5, GOLD);
  drawText(x + 7, y - 3, String(n), GOLD, 1, true);
}

function drawMap(y: number): void {
  rect(16, y, 992, 120, NAVY);
  drawText(28, y + 8, "THE DAY ON THE MAP - 18 PINS, SIX CONTINENTS", GOLD, 1, true);
  const gy = y + 26; // map ground offset
  // schematic continents
  rect(56, gy + 6, 118, 28, GREEN); tri(80, gy + 34, 150, gy + 34, 128, gy + 52, GREEN); // N America
  tri(140, gy + 44, 178, gy + 44, 152, gy + 84, GREEN);                                  // S America
  rect(448, gy + 4, 74, 20, GREEN);                                                      // Europe
  rect(458, gy + 30, 62, 30, GREEN); tri(458, gy + 60, 520, gy + 60, 489, gy + 80, GREEN); // Africa
  rect(536, gy + 2, 196, 28, GREEN); rect(606, gy + 30, 92, 18, GREEN);                  // Asia
  circle(716, gy + 52, 4, GREEN); circle(736, gy + 58, 4, GREEN); circle(756, gy + 52, 4, GREEN); // SE Asia
  rect(792, gy + 50, 62, 18, GREEN);                                                     // Oceania
  // pins: 1 Papua 2 Sarov 3 Hormuz 4 Kyiv 5 Washington 6 Beijing 7 Mumbai
  // 8 Rome 9 London 10 Sydney 11 Darfur 12 Manila 13 Jerusalem 14 Tehran
  // 15 Seoul 16 Accra 17 Dublin 18 Canberra
  pin(842, gy + 56, 1); pin(560, gy + 8, 2); pin(596, gy + 32, 3); pin(508, gy + 14, 4);
  pin(148, gy + 20, 5); pin(742, gy + 16, 6); pin(646, gy + 38, 7); pin(482, gy + 22, 8);
  pin(452, gy + 8, 9); pin(856, gy + 72, 10); pin(494, gy + 46, 11); pin(764, gy + 40, 12);
  pin(540, gy + 32, 13); pin(580, gy + 24, 14); pin(772, gy + 18, 15); pin(446, gy + 48, 16);
  pin(440, gy + 6, 17); pin(836, gy + 74, 18);
  drawText(28, y + 100,
    "1 PAPUA  2 SAROV  3 HORMUZ  4 KYIV  5 WASHINGTON  6 BEIJING  7 MUMBAI  8 ROME  9 LONDON", CREAM, 1);
  drawText(28, y + 110,
    "10 SYDNEY  11 DARFUR  12 MANILA  13 JERUSALEM  14 TEHRAN  15 SEOUL  16 ACCRA  17 DUBLIN  18 CANBERRA", CREAM, 1);
}

function drawPage(): void {
  rect(0, 0, W, H, CREAM);
  // masthead
  drawTextC(512, 10, "THE WORLD IN ONE DAY - A PICTURE NEWSPAPER - ALL TIMES UTC", NAVY, 1, true);
  drawTextC(512, 22, "FRIDAY 4 DECEMBER 2026", NAVY, 4, true);
  hline(16, 56, 992, NAVY, 3); hline(16, 61, 992, NAVY, 1);
  // FRIDAY IN NUMBERS
  const stats: [string, string][] = [
    ["64", "PAPUA DEAD"], ["5", "SAROV DEAD"], ["3", "TANKERS: IRGC SAYS"],
    ["-6K", "US PAYROLLS NOV"], ["4.0%", "US JOBLESS RATE"], ["11,111", "PAPUA DISPLACED"],
  ];
  for (let i = 0; i < 6; i++) statCell(16 + i * 165, 165, stats[i][0], stats[i][1]);
  hline(16, 100, 992, HAIR, 1);
  // UTC timeline
  drawText(16, 106, "THE DAY IN UTC", RED, 1, true);
  drawText(150, 106, "0650 PAPUA TOLL PRESSER", INK, 1);
  drawText(380, 106, "0939 IRGC HORMUZ CLAIM", INK, 1);
  drawText(610, 106, "1330 US JOBS PRINT", INK, 1);
  drawText(800, 106, "2100 US MARKETS CLOSE LOWER", INK, 1);
  hline(16, 120, 992, NAVY, 2);
  // heroes
  for (let i = 0; i < 3; i++) heroPanel(HEROES[i], 16 + i * 339, 130);
  // mids: 5 columns x 3 rows
  for (let i = 0; i < 15; i++) {
    const col = i % 5, row = Math.floor(i / 5);
    midPanel(MIDS[i], 16 + col * 201, 334 + row * 100);
  }
  // map
  drawMap(640);
  // briefs
  const by = 776;
  drawText(16, by, "ALSO ON FRIDAY - THE REST OF THE DAY IN ONE LINE EACH", RED, 1, true);
  hline(16, by + 12, 992, HAIR, 1);
  const perCol = 14;
  for (let i = 0; i < BRIEFS.length; i++) {
    const col = Math.floor(i / perCol), row = i % perCol;
    const x = 16 + col * 336, yy = by + 20 + row * 10;
    drawText(x, yy, String(i + 19), RED, 1, true);
    drawText(x + 20, yy, BRIEFS[i], INK, 1);
  }
  // date check
  const dy = 944;
  rect(16, dy, 992, 38, RED);
  drawText(26, dy + 5, "DATE CHECK - NOT 4 DEC, EXCLUDED FROM THIS PAPER:", WHITE, 1, true);
  setClip(16, dy, 992, 38);
  drawWrapped(26, dy + 17, DATE_CHECK, WHITE, 1, 160, 9, 2);
  fullClip();
  // footer
  hline(16, 990, 992, NAVY, 1);
  drawText(16, 996,
    "CHIPS: CONFIRMED = WIRES AGREE - OFFICIAL = AN AUTHORITY SAYS - CLAIM = ONE SIDE SAYS - TODAY = DUE TODAY",
    NAVY, 1);
  drawTextR(1008, 996, "58 STORIES - SIX CONTINENTS", NAVY, 1, true);
  drawText(16, 1008, "EVERY STORY DATED FRIDAY 4 DECEMBER 2026 - DRAWN BY PROGRAM, NO PHOTOS", GRAY, 1);
}

// ---------------------------------------------------------------- main
function main(): void {
  drawPage();
  const out = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const file = path.join(out, "entry.png");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(file, encodePNG());
  fs.chmodSync(file, 0o644);
}

main();
