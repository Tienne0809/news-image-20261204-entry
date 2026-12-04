// News image entry - Friday 4 December 2026 broadsheet
// Node stdlib only, deterministic, writes PNG 1024x1024
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024, H = 1024;
const buf = new Uint8Array(W * H * 3);
function hex(c: string): [number, number, number] {
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}
const NAVY = hex("#1D2F52"), CREAM = hex("#F7F2E7"), RED = hex("#B3352C"),
  INK = hex("#1A1A18"), GOLD = hex("#C9A227"), PANEL = hex("#FFFDF6"),
  HAIR = hex("#D8D0BC"), WHITE: [number, number, number] = [255, 255, 255],
  SKY = hex("#7FA8C9"), DUSK = hex("#E8A15C"), SEA = hex("#2E6B8A"),
  GREEN = hex("#3E7C4F"), GRAY = hex("#8A8A82"), LGRAY = hex("#EDE8D8");
type Col = [number, number, number];
function px(x: number, y: number, c: Col) {
  x |= 0; y |= 0;
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: Col) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c);
}
function border(x: number, y: number, w: number, h: number, c: Col) {
  rect(x, y, w, 1, c); rect(x, y + h - 1, w, 1, c); rect(x, y, 1, h, c); rect(x + w - 1, y, 1, h, c);
}
function circle(cx: number, cy: number, r: number, c: Col) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) px(cx + x, cy + y, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: Col, t = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) px(x + a, y + b, c); }
}
// 5x7 bitmap font, rows top to bottom, 5 bits per row
const F: Record<string, number[]> = {
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],
  E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],
  I:[14,4,4,4,4,4,14],J:[7,2,2,2,2,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],
  Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],
  U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,27,17],X:[17,10,4,4,4,10,17],
  Y:[17,10,4,4,4,4,4],Z:[31,1,2,4,8,16,31],
  "0":[14,17,19,21,25,17,14],"1":[4,12,4,4,4,4,14],"2":[14,17,1,6,8,16,31],"3":[30,1,1,14,1,1,30],
  "4":[2,6,10,18,31,2,2],"5":[31,16,30,1,1,17,14],"6":[14,16,30,17,17,17,14],"7":[31,1,2,4,8,8,8],
  "8":[14,17,17,14,17,17,14],"9":[14,17,17,15,1,1,14],
  " ":[0,0,0,0,0,0,0],".":[0,0,0,0,0,12,12],",":[0,0,0,0,12,4,8],":":[0,12,12,0,12,12,0],
  "-":[0,0,0,14,0,0,0],"'":[4,4,8,0,0,0,0],"/":[1,1,2,4,8,16,16],"(":[2,4,8,8,8,4,2],")":[8,4,2,2,2,4,8],
  "+":[0,4,4,14,4,4,0],"%":[24,25,2,4,8,19,3],"$":[4,15,20,14,5,30,4],"&":[12,18,20,8,21,18,13],
  "?":[14,17,1,2,4,0,4],"!":[4,4,4,4,4,0,4],";":[0,12,12,0,12,4,8],"=":[0,0,14,0,14,0,0],
  "[":[14,8,8,8,8,8,14],"]":[14,2,2,2,2,2,14],"*":[0,21,14,21,0,0,0],"<":[2,4,8,16,8,4,2],">":[8,4,2,1,2,4,8],
};
function clean(s: string): string {
  return s.toUpperCase().replace(/€/g, "EUR ").replace(/·/g, ".").replace(/—/g, "-").replace(/–/g, "-")
    .replace(/'/g, "'").replace(/'/g, "'").replace(/"/g, "").replace(/Ā/g, "A").replace(/İ/g, "I");
}
function tw(s: string, sx: number): number { return clean(s).length * 6 * sx - sx; }
function text(s: string, x: number, y: number, sx: number, sy: number, c: Col, bold = false) {
  const str = clean(s);
  for (let k = 0; k < str.length; k++) {
    const g = F[str[k]] || F["?"];
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
      if (g[r] & (16 >> col)) {
        for (let a = 0; a < sx + (bold ? 1 : 0); a++) for (let b = 0; b < sy; b++)
          px(x + k * 6 * sx + col * sx + a, y + r * sy + b, c);
      }
    }
  }
}
function wrap(s: string, maxChars: number): string[] {
  const words = clean(s).split(" "); const lines: string[] = []; let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > maxChars) { if (cur) lines.push(cur); cur = w; }
    else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur); return lines;
}
function block(s: string, x: number, y: number, maxChars: number, sx: number, sy: number, c: Col, lh: number, maxLines = 99, bold = false): number {
  const ls = wrap(s, maxChars).slice(0, maxLines);
  ls.forEach((l, i) => text(l, x, y + i * lh, sx, sy, c, bold));
  return y + ls.length * lh;
}
function chip(s: string, x: number, y: number, c: Col) {
  const w = tw(s, 1) + 8; rect(x, y, w, 11, c); text(s, x + 4, y + 2, 1, 1, WHITE);
  return w;
}
function numBadge(n: number, x: number, y: number) {
  circle(x + 8, y + 8, 8, RED); const s = String(n);
  text(s, x + 8 - (s.length * 6 - 1) / 2, y + 4, 1, 1, WHITE, true);
}
// ---------- scenes ----------
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: Col) {
  // filled triangle via scanlines between sorted vertices (deterministic)
  const pts: [number, number][] = [[x0, y0], [x1, y1], [x2, y2]].sort((a, b) => a[1] - b[1]);
  const [ax, ay] = pts[0], [bx, by] = pts[1], [cx2, cy2] = pts[2];
  for (let yy = ay; yy <= cy2; yy++) {
    let xa: number, xb: number;
    if (yy <= by) { const t = by === ay ? 0 : (yy - ay) / (by - ay); xa = ax + (bx - ax) * t; }
    else { const t = cy2 === by ? 0 : (yy - by) / (cy2 - by); xa = bx + (cx2 - bx) * t; }
    const t2 = cy2 === ay ? 0 : (yy - ay) / (cy2 - ay); xb = ax + (cx2 - ax) * t2;
    line(Math.min(xa, xb), yy, Math.max(xa, xb), yy, c, 1);
  }
}
function scene(kind: string, x: number, y: number, w: number, h: number) {
  const skyC: Col = kind === "smoke" ? DUSK : kind === "flag" ? SKY : kind === "tanker" ? SEA : SKY;
  rect(x, y, w, h, skyC);
  if (kind === "smoke") {
    // layered smoke columns: back layer (pale, wide) then front layer (darker, tighter)
    const cols: [number, number][] = [[34, 7], [86, 10], [142, 6], [198, 9], [252, 7]];
    cols.forEach(([off, r0], ci) => {
      for (let s = 0; s < 4; s++) {
        const sx = x + off + Math.round(Math.sin((s + ci) * 1.3) * 5) + s * 2;
        const sy = y + h - 26 - s * 7;
        circle(sx, sy, r0 + s, s % 2 ? LGRAY : GRAY);
      }
    });
    cols.forEach(([off], ci) => {
      for (let s = 0; s < 4; s++) {
        const sx = x + off + 6 + Math.round(Math.cos((s + ci * 2) * 1.1) * 3);
        const sy = y + h - 28 - s * 7;
        circle(sx, sy, 4 + s, GRAY);
        circle(sx - 2, sy - 2, 2, LGRAY);
      }
    });
    // low sun on the horizon, right side, hanging just above the roofline
    circle(x + w - 26, y + 18, 11, GOLD);
    circle(x + w - 26, y + 18, 6, hex("#FF9A3C"));
    circle(x + w - 26, y + 18, 2, GOLD);
    // distant rooftop silhouettes behind the main row
    for (let i = 0; i < 8; i++) {
      const bx = x + 4 + i * 40, bw = 30, bh = 10 + (i % 3) * 3;
      rect(bx, y + h - 14 - bh, bw, bh, GRAY);
      tri(bx - 2, y + h - 14 - bh, bx + bw + 2, y + h - 14 - bh, bx + bw / 2, y + h - 22 - bh, GRAY);
    }
    // ground
    rect(x, y + h - 14, w, 14, INK);
    // main row of houses: bodies, pitched roofs, chimneys, doors, lit windows
    const houses: [number, number, number, Col][] = [
      [6, 34, 16, NAVY], [46, 30, 20, INK], [82, 38, 14, NAVY], [126, 32, 22, INK],
      [164, 36, 15, NAVY], [206, 30, 19, INK], [242, 38, 16, NAVY], [286, 32, 21, INK],
    ];
    houses.forEach(([off, bw, bh, body], i) => {
      const bx = x + off, by = y + h - 14 - bh;
      rect(bx + bw - 9, by - 5, 5, 7, INK); // chimney
      rect(bx, by, bw, bh, body);
      tri(bx - 3, by + 1, bx + bw + 3, by + 1, bx + bw / 2, by - 9 - (i % 2) * 2, RED);
      rect(bx + bw / 2 - 3, by + bh - 9, 6, 9, i % 2 ? GOLD : INK); // door
      rect(bx + 4, by + 4, 5, 5, GOLD); rect(bx + bw - 9, by + 4, 5, 5, GOLD); // windows
      if (bw > 34) rect(bx + bw / 2 - 2, by + 3, 4, 4, WHITE);
    });
    // foreground smoke wisps drifting over the rooftops
    for (let i = 0; i < 7; i++) circle(x + 22 + i * 44, y + h - 34 - (i % 3) * 4, 6, GRAY);
    for (let i = 0; i < 5; i++) circle(x + 40 + i * 58, y + h - 40, 4, LGRAY);
  } else if (kind === "flag") {
    // far skyline (pale blocks)
    for (let i = 0; i < 9; i++) {
      const bx = x + 6 + i * 36, bh = 16 + (i % 4) * 5;
      rect(bx, y + h - 10 - bh, 28, bh, hex("#3B6EA5"));
    }
    // near skyline: varied towers, roofs, domes, lit windows
    const towers: [number, number, number][] = [[4, 26, 26], [34, 20, 34], [58, 30, 22], [92, 18, 30], [114, 24, 24], [196, 22, 32], [222, 28, 24], [254, 20, 36], [278, 30, 26], [302, 18, 30]];
    towers.forEach(([off, bw, bh]) => {
      const bx = x + off, by = y + h - 10 - bh;
      rect(bx, by, bw, bh, NAVY);
      tri(bx - 1, by + 1, bx + bw + 1, by + 1, bx + bw / 2, by - 6, NAVY);
      for (let wy = by + 4; wy < y + h - 14; wy += 6)
        for (let wx = bx + 3; wx < bx + bw - 3; wx += 6)
          if ((wx + wy) % 3 !== 0) rect(wx, wy, 3, 3, (wx * wy) % 5 === 0 ? GOLD : WHITE);
    });
    // dome between the towers
    circle(x + 158, y + h - 26, 11, NAVY); rect(x + 146, y + h - 26, 24, 16, NAVY);
    line(x + 158, y + h - 44, x + 158, y + h - 36, GOLD, 2); circle(x + 158, y + h - 45, 2, GOLD);
    // ground and a row of memorial candles / flowers along it
    rect(x, y + h - 10, w, 10, GREEN);
    for (let i = 0; i < 16; i++) { circle(x + 12 + i * 20, y + h - 6, 2, RED); circle(x + 18 + i * 20, y + h - 4, 1, GOLD); }
    // large half-mast flag in front: tall pole, finial, flag flying at half height
    const px0 = x + Math.floor(w / 2) - 26;
    rect(px0 + 14, y + h - 12, 22, 3, INK); // base
    line(px0, y + 4, px0, y + h - 10, INK, 3);
    circle(px0 + 1, y + 3, 3, GOLD);
    line(px0, y + 14, px0, y + h - 10, GRAY, 1); // halyard
    const fy = y + 24; // top of flag sits at half the pole height
    rect(px0 + 2, fy, 54, 10, hex("#3B6EA5"));
    rect(px0 + 2, fy + 10, 54, 10, GOLD);
    rect(px0 + 50, fy + 2, 6, 7, hex("#3B6EA5")); rect(px0 + 50, fy + 12, 6, 7, GOLD); // fluttered fly end
    border(px0 + 2, fy, 56, 20, INK); // outline lifts the flag off the skyline
    rect(px0 + 2, fy + 9, 54, 2, INK); // mourning crease between the bands
    line(px0 + 2, fy + 22, px0 + 10, fy + 30, INK, 2); // black mourning ribbon below the flag
    line(px0 + 10, fy + 22, px0 + 2, fy + 30, INK, 2);
  } else if (kind === "tanker") {
    // sky band and sun sitting on the horizon
    rect(x, y, w, 22, SKY);
    circle(x + 88, y + 13, 9, GOLD); circle(x + 88, y + 13, 5, hex("#FF7A3C"));
    rect(x, y, w, 3, DUSK);
    for (let i = 0; i < 6; i++) circle(x + 120 + i * 34, y + 8 + (i % 2) * 3, 5, WHITE); // clouds
    // sea with layered wave lines
    rect(x, y + 22, w, h - 22, SEA);
    for (let r2 = 0; r2 < 4; r2++) {
      const wy = y + 30 + r2 * 8;
      for (let sx = x + 4; sx < x + w - 14; sx += 16)
        line(sx, wy + Math.round(Math.sin((sx + r2 * 20) * 0.3) * 2), sx + 9, wy + Math.round(Math.cos((sx + r2 * 20) * 0.3) * 2), r2 % 2 ? SKY : WHITE, 1);
    }
    // tanker hull: raked bow, long red hull, dark sheer stripe, portholes
    const hx = x + 16, hw = w - 118, hy = y + 30;
    tri(hx + hw, hy + 2, hx + hw + 22, hy + 8, hx + hw, hy + 13, RED); // bow
    rect(hx, hy, hw, 14, RED);
    rect(hx, hy, hw, 4, INK);
    rect(hx, hy + 11, hw, 3, INK);
    for (let i = 0; i < 9; i++) circle(hx + 12 + i * 20, hy + 7, 2, WHITE); // portholes
    line(hx - 8, hy + 15, hx + 30, hy + 15, WHITE, 2); // wake at the stern
    line(hx - 4, hy + 18, hx + 22, hy + 18, WHITE, 1);
    // deck structures: bridge tower, funnel, deck houses, container blocks, masts
    rect(hx + 10, hy - 14, 26, 14, WHITE); border(hx + 10, hy - 14, 26, 14, INK);
    for (let i = 0; i < 3; i++) rect(hx + 14 + i * 7, hy - 11, 4, 3, NAVY);
    rect(hx + 40, hy - 10, 10, 10, INK); rect(hx + 40, hy - 10, 10, 3, RED); // funnel
    rect(hx + 58, hy - 7, 30, 7, NAVY); rect(hx + 92, hy - 7, 24, 7, GOLD); rect(hx + 120, hy - 7, 30, 7, GREEN);
    rect(hx + 58, hy - 13, 24, 6, GOLD); rect(hx + 96, hy - 13, 28, 6, NAVY);
    line(hx + 168, hy - 16, hx + 168, hy, INK, 2); line(hx + 168, hy - 16, hx + 182, hy - 6, INK, 1); // fore mast
    line(hx + 22, hy - 22, hx + 22, hy - 14, INK, 2); // bridge mast
    // round naval mine with spikes, floating to starboard, chain trailing down
    const mx = x + w - 40, my = y + 40;
    for (let a = 0; a < 8; a++) {
      const ang = a * Math.PI / 4;
      line(mx, my, mx + Math.round(Math.cos(ang) * 13), my + Math.round(Math.sin(ang) * 13), INK, 2);
    }
    circle(mx, my, 9, INK); circle(mx - 3, my - 3, 3, GRAY); circle(mx + 2, my + 2, 1, RED);
    for (let i = 0; i < 2; i++) circle(mx, my + 11 + i * 4, 1, INK); // chain links
    circle(mx - 12, my - 8, 4, WHITE); circle(mx + 13, my - 6, 3, WHITE); // foam around the mine
  } else {
    // generic icon scenes for mid panels (art strip is w x 22): wide, flat, centred
    rect(x, y, w, h, LGRAY);
    const cx = x + w / 2, cy = y + h / 2, T = y + 1, B = y + h - 2;
    if (kind === "train") {
      // locomotive + two carriages on a track, smoke puff, windows, wheels
      line(x + 18, B - 1, x + w - 18, B - 1, INK, 1);
      for (let sx = x + 22; sx < x + w - 20; sx += 8) line(sx, B, sx - 2, B + 1, INK, 1); // sleepers
      circle(cx - 52, T + 3, 3, GRAY); circle(cx - 46, T + 2, 3, GRAY); circle(cx - 40, T + 3, 2, LGRAY); // smoke
      rect(cx - 58, cy - 5, 30, 10, NAVY); // loco body
      rect(cx - 58, cy - 9, 12, 4, NAVY); // cab roof line
      rect(cx - 34, cy - 10, 5, 5, INK); // chimney
      rect(cx - 55, cy - 3, 6, 5, GOLD); rect(cx - 44, cy - 3, 6, 5, WHITE); // loco windows
      tri(cx - 28, cy + 1, cx - 28, cy + 5, cx - 22, cy + 5, RED); // cowcatcher
      rect(cx - 24, cy - 4, 34, 9, WHITE); border(cx - 24, cy - 4, 34, 9, NAVY); // carriage 1
      rect(cx + 14, cy - 4, 34, 9, WHITE); border(cx + 14, cy - 4, 34, 9, NAVY); // carriage 2
      for (let i = 0; i < 3; i++) { rect(cx - 20 + i * 10, cy - 2, 6, 4, SKY); rect(cx + 18 + i * 10, cy - 2, 6, 4, SKY); }
      line(cx - 28, cy + 1, cx - 24, cy + 1, INK, 2); line(cx + 10, cy + 1, cx + 14, cy + 1, INK, 2); // couplings
      [-50, -36, -16, 0, 22, 38].forEach(off => { circle(cx + off, cy + 7, 3, INK); circle(cx + off, cy + 7, 1, GRAY); });
    }
    else if (kind === "bars") {
      // India: two repo-rate bars (shorter 5.50, taller 6.00) with a rising arrow
      line(cx - 56, B - 1, cx + 56, B - 1, INK, 1);
      rect(cx - 44, cy + 1, 20, 9, GREEN); border(cx - 44, cy + 1, 20, 9, INK); // 5.50 bar
      rect(cx - 16, cy - 7, 20, 17, RED); border(cx - 16, cy - 7, 20, 17, INK); // 6.00 bar
      for (let i = 0; i < 3; i++) line(cx - 58, cy - 5 + i * 6, cx - 52, cy - 5 + i * 6, GRAY, 1); // axis ticks
      line(cx - 34, cy - 2, cx + 22, cy - 10, RED, 2); // arrow shaft
      line(cx + 22, cy - 10, cx + 14, cy - 10, RED, 2); line(cx + 22, cy - 10, cx + 21, cy - 3, RED, 2); // arrowhead
      circle(cx - 34, cy - 2, 2, INK); circle(cx + 22, cy - 10, 2, INK);
      rect(cx + 32, cy - 4, 22, 10, GOLD); border(cx + 32, cy - 4, 22, 10, INK); // rate plaque
      line(cx + 36, cy, cx + 50, cy, INK, 1); line(cx + 36, cy + 3, cx + 46, cy + 3, INK, 1);
    }
    else if (kind === "plane") {
      // airliner in profile + sun + clouds + ground line
      circle(cx + 52, T + 5, 5, GOLD);
      for (let i = 0; i < 6; i++) { const a = (i * 60 + 30) * Math.PI / 180; line(cx + 52 + Math.round(Math.cos(a) * 6), T + 5 + Math.round(Math.sin(a) * 6), cx + 52 + Math.round(Math.cos(a) * 8), T + 5 + Math.round(Math.sin(a) * 8), GOLD, 1); }
      circle(cx - 52, T + 5, 4, WHITE); circle(cx - 46, T + 4, 5, WHITE); circle(cx - 40, T + 5, 4, WHITE); // cloud
      line(cx - 62, cy + 3, cx + 34, cy + 3, NAVY, 4); // fuselage
      tri(cx + 34, cy + 1, cx + 46, cy + 3, cx + 34, cy + 5, NAVY); // nose
      tri(cx - 4, cy + 4, cx + 8, cy + 10, cx + 14, cy + 4, NAVY); // wing
      tri(cx - 60, cy + 2, cx - 52, cy - 6, cx - 46, cy + 2, RED); // tail fin
      line(cx - 62, cy + 5, cx - 52, cy + 5, RED, 2); // tailplane
      for (let i = 0; i < 5; i++) circle(cx - 30 + i * 11, cy + 2, 1, WHITE); // windows
      circle(cx + 22, cy + 8, 2, INK); circle(cx - 34, cy + 8, 2, INK); // wheels
      line(x + 20, B, x + w - 20, B, GRAY, 1);
      for (let sx = x + 26; sx < x + w - 24; sx += 14) line(sx, B, sx + 7, B, INK, 1); // runway dashes
    }
    else if (kind === "chart") {
      // US jobs: payroll bars on the left, a wall clock on the right, baseline axis
      line(cx - 58, B - 1, cx + 58, B - 1, INK, 1);
      rect(cx - 54, cy + 3, 9, 7, NAVY); rect(cx - 42, cy, 9, 10, GREEN); rect(cx - 30, cy + 5, 9, 5, NAVY); rect(cx - 18, cy - 2, 9, 12, GOLD);
      line(cx - 56, cy - 4, cx - 24, cy - 4, GRAY, 1); line(cx - 24, cy - 4, cx - 14, cy - 6, RED, 1); // forecast dashed guide
      circle(cx + 34, cy, 9, WHITE); // clock face
      for (let a = 0; a < 12; a += 3) { const ang = a * Math.PI / 6; px(cx + 34 + Math.round(Math.cos(ang) * 8), cy + Math.round(Math.sin(ang) * 8), INK); }
      // clock rim
      for (let a = 0; a < 24; a++) { const ang = a * Math.PI / 12; px(cx + 34 + Math.round(Math.cos(ang) * 9), cy + Math.round(Math.sin(ang) * 9), INK); }
      line(cx + 34, cy, cx + 34, cy - 6, INK, 1); line(cx + 34, cy, cx + 39, cy + 2, RED, 1); circle(cx + 34, cy, 1, RED);
    }
    else if (kind === "strike") {
      // halted train on the left, octagonal stop sign on the right
      line(x + 16, B - 1, x + w - 16, B - 1, INK, 1);
      rect(cx - 58, cy - 5, 26, 10, NAVY); rect(cx - 54, cy - 9, 10, 4, INK); rect(cx - 56, cy - 3, 5, 4, GOLD);
      rect(cx - 28, cy - 4, 26, 9, WHITE); border(cx - 28, cy - 4, 26, 9, NAVY);
      for (let i = 0; i < 2; i++) rect(cx - 24 + i * 10, cy - 2, 6, 4, SKY);
      [-50, -38, -18, -8].forEach(off => circle(cx + off, cy + 7, 3, INK));
      line(cx + 16, cy + 7, cx + 16, B - 1, INK, 2); // sign pole
      // octagon: crossed cores with cut corners, STOP word centred on it
      rect(cx + 8, cy - 9, 16, 18, RED); rect(cx + 4, cy - 7, 24, 14, RED);
      border(cx + 4, cy - 7, 24, 14, WHITE);
      text("STOP", cx + 4, cy - 3, 1, 1, WHITE, true);
      line(cx - 4, cy + 2, cx + 2, cy + 2, RED, 2); // barrier arm toward the train
      line(cx + 2, cy + 2, cx + 2, cy - 4, RED, 2);
    }
    else if (kind === "rain") {
      // climate: output bars, a rain cloud with streaks, and a sun behind it
      line(cx - 58, B - 1, cx - 6, B - 1, INK, 1);
      rect(cx - 54, cy + 4, 8, 6, RED); rect(cx - 42, cy + 1, 8, 9, GOLD); rect(cx - 30, cy - 3, 8, 13, NAVY);
      circle(cx + 22, T + 5, 4, GRAY); circle(cx + 30, T + 4, 5, GRAY); circle(cx + 38, T + 5, 4, GRAY); rect(cx + 18, T + 5, 24, 4, GRAY);
      circle(cx + 15, T + 5, 2, LGRAY); circle(cx + 45, T + 5, 2, LGRAY);
      for (let i = 0; i < 5; i++) line(cx + 19 + i * 6, cy + 1, cx + 16 + i * 6, cy + 6, SEA, 1); // rain streaks
      for (let i = 0; i < 3; i++) line(cx + 22 + i * 8, cy + 7, cx + 20 + i * 8, cy + 9, SKY, 1);
      circle(cx - 44, T + 5, 4, GOLD); // sun above the bars, clear of the chip
      line(cx - 44, T, cx - 44, T + 1, GOLD, 1); line(cx - 50, T + 5, cx - 48, T + 5, GOLD, 1); line(cx - 40, T + 5, cx - 38, T + 5, GOLD, 1);
    }
    else if (kind === "lineup") {
      // health: rising admissions line with points, pulse spike, and a medical cross
      line(cx - 58, B - 1, cx + 30, B - 1, INK, 1); line(cx - 58, T + 1, cx - 58, B - 1, INK, 1);
      for (let i = 0; i < 3; i++) line(cx - 58, cy + 4 - i * 5, cx - 54, cy + 4 - i * 5, GRAY, 1);
      const pts: [number, number][] = [[-52, 8], [-38, 5], [-26, 6], [-14, 1], [-2, 2], [10, -4], [22, -6]];
      for (let i = 0; i < pts.length - 1; i++) line(cx + pts[i][0], cy + pts[i][1], cx + pts[i + 1][0], cy + pts[i + 1][1], RED, 2);
      pts.forEach(p => { circle(cx + p[0], cy + p[1], 2, NAVY); });
      // pulse spike on the line
      line(cx - 20, cy + 3, cx - 16, cy - 3, GREEN, 1); line(cx - 16, cy - 3, cx - 12, cy + 4, GREEN, 1);
      // medical cross in a white badge
      rect(cx + 38, cy - 8, 18, 18, WHITE); border(cx + 38, cy - 8, 18, 18, RED);
      rect(cx + 44, cy - 5, 6, 12, RED); rect(cx + 41, cy - 2, 12, 6, RED);
    }
    else if (kind === "sun") {
      // weather: sun with rays, a skyline, and a thermometer
      circle(cx - 44, cy, 6, GOLD); circle(cx - 44, cy, 3, hex("#FF9A3C"));
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(cx - 44 + Math.round(Math.cos(a) * 8), cy + Math.round(Math.sin(a) * 8), cx - 44 + Math.round(Math.cos(a) * 10), cy + Math.round(Math.sin(a) * 10), GOLD, 1); }
      line(cx - 58, B - 1, cx + 30, B - 1, INK, 1);
      const bl: [number, number, number][] = [[-26, 14, 11], [-10, 20, 13], [4, 12, 10], [16, 17, 12]];
      bl.forEach(([off, bw, bh]) => { rect(cx + off, B - 1 - bh, bw, bh, NAVY); for (let wy = B - bh + 2; wy < B - 4; wy += 4) for (let wx = cx + off + 2; wx < cx + off + bw - 2; wx += 4) rect(wx, wy, 2, 2, GOLD); });
      // thermometer
      rect(cx + 42, T + 1, 6, 12, WHITE); border(cx + 42, T + 1, 6, 12, INK);
      rect(cx + 44, cy, 2, 6, RED); circle(cx + 45, cy + 7, 3, RED); circle(cx + 45, cy + 7, 1, hex("#FF7A3C"));
      for (let i = 0; i < 3; i++) line(cx + 50, T + 3 + i * 4, cx + 53, T + 3 + i * 4, INK, 1);
    }
    else if (kind === "tag") {
      // SALE tag: big tag with a punched hole, string loop, stitch lines, small second tag
      line(cx - 6, cy - 8, cx - 30, T, GRAY, 1); line(cx - 30, T, cx - 46, T + 2, GRAY, 1); // string
      line(cx - 6, cy - 8, cx - 28, T + 3, INK, 1);
      rect(cx + 18, cy - 4, 26, 14, GOLD); border(cx + 18, cy - 4, 26, 14, INK); // rear tag
      tri(cx + 18, cy - 4, cx + 18, cy + 10, cx + 8, cy + 3, GOLD);
      rect(cx - 34, cy - 9, 46, 18, RED); // main tag body
      tri(cx - 34, cy - 9, cx - 34, cy + 9, cx - 48, cy, RED); // pointed end
      circle(cx - 40, cy, 3, WHITE); circle(cx - 40, cy, 1, INK); // punched hole
      border(cx - 30, cy - 6, 38, 12, WHITE); // stitched edge hint
      text("SALE", cx - 26, cy - 3, 1, 1, WHITE, true);
      line(cx + 2, cy + 3, cx + 8, cy + 3, WHITE, 1);
      circle(cx + 52, cy + 6, 2, RED); // loose string end bead
    }
    else if (kind === "court") {
      // justice: courthouse (pediment + columns + steps) with balance scales in front
      tri(cx - 52, cy - 4, cx - 8, cy - 4, cx - 30, cy - 11, NAVY); // pediment
      rect(cx - 52, cy - 4, 44, 3, INK);
      for (let i = 0; i < 4; i++) { rect(cx - 49 + i * 11, cy - 1, 5, 10, NAVY); rect(cx - 49 + i * 11, cy - 1, 5, 2, GOLD); }
      rect(cx - 54, cy + 9, 48, 2, INK); rect(cx - 52, cy + 11, 44, 2, GRAY); // steps
      circle(cx - 30, cy - 8, 2, GOLD); // pediment medallion
      // scales
      const sx0 = cx + 30;
      line(sx0, cy - 9, sx0, cy + 8, INK, 2); rect(sx0 - 6, cy + 8, 13, 2, INK); // post and base
      line(sx0 - 14, cy - 8, sx0 + 14, cy - 8, GOLD, 2); circle(sx0, cy - 9, 2, GOLD); // beam
      line(sx0 - 14, cy - 8, sx0 - 19, cy, INK, 1); line(sx0 - 14, cy - 8, sx0 - 9, cy, INK, 1);
      line(sx0 + 14, cy - 8, sx0 + 9, cy, INK, 1); line(sx0 + 14, cy - 8, sx0 + 19, cy, INK, 1);
      // pans as shallow bowls
      for (let d = -5; d <= 5; d++) { px(sx0 - 14 + d, cy + 1 + Math.round(Math.abs(d) / 3), GOLD); px(sx0 + 14 + d, cy + 1 + Math.round(Math.abs(d) / 3), GOLD); }
      rect(sx0 - 17, cy + 1, 7, 1, GOLD); rect(sx0 + 11, cy + 1, 7, 1, GOLD);
    }
    else if (kind === "house") {
      // aid: house with roof, door, window, chimney smoke, and a flag on a pole
      line(cx - 52, B - 1, cx + 56, B - 1, GREEN, 1);
      tri(cx - 38, cy - 2, cx - 2, cy - 2, cx - 20, cy - 11, RED); // roof
      rect(cx - 33, cy - 2, 28, 12, WHITE); border(cx - 33, cy - 2, 28, 12, INK);
      rect(cx - 24, cy + 3, 6, 7, NAVY); // door
      rect(cx - 14, cy + 1, 6, 5, SKY); border(cx - 14, cy + 1, 6, 5, INK); // window
      rect(cx - 10, cy - 9, 4, 5, INK); circle(cx - 3, cy - 10, 1, GRAY); circle(cx + 1, cy - 9, 1, GRAY); // chimney + smoke
      circle(cx - 44, T + 3, 4, GOLD); // small sun
      // flag pole and flag beside the house
      line(cx + 22, T + 1, cx + 22, B - 1, INK, 2); circle(cx + 22, T, 1, GOLD);
      rect(cx + 24, T + 1, 18, 6, RED); rect(cx + 24, T + 7, 18, 4, WHITE); rect(cx + 40, T + 3, 4, 6, RED);
      // aid cross on the house wall
      rect(cx - 30, cy + 1, 2, 6, RED); rect(cx - 32, cy + 3, 6, 2, RED);
      // path and bushes
      line(cx - 21, B - 1, cx - 18, cy + 10, GRAY, 2);
      circle(cx + 2, B - 3, 3, GREEN); circle(cx + 48, B - 3, 3, GREEN);
    }
    else if (kind === "chess") {
      // chess: checkerboard strip with a king/pawn silhouette standing in front
      const bw2 = 84, bx0 = cx - 52, by0 = T + 1;
      for (let r2 = 0; r2 < 2; r2++) for (let c2 = 0; c2 < 8; c2++)
        rect(bx0 + c2 * 10, by0 + r2 * 9, 10, 9, (r2 + c2) % 2 ? INK : WHITE);
      border(bx0, by0, 80, 18, INK);
      // fallen piece on the right of the board
      line(cx + 40, cy + 6, cx + 52, cy + 6, INK, 3); circle(cx + 54, cy + 6, 3, INK);
      // standing piece silhouette in front, centre of the board
      const pxp = cx - 10;
      rect(pxp - 6, B - 2, 13, 2, INK); // base
      rect(pxp - 4, cy + 3, 9, 6, INK); tri(pxp - 4, cy + 3, pxp + 5, cy + 3, pxp, cy - 2, INK); // body
      circle(pxp, cy - 5, 4, INK); // head / crown ball
      line(pxp, cy - 10, pxp, cy - 8, GOLD, 1); line(pxp - 2, cy - 9, pxp + 2, cy - 9, GOLD, 1); // cross on top
      rect(pxp - 5, cy, 11, 2, GOLD); // collar
    }
    else if (kind === "gavel") {
      // gavel striking a sound block, with a witness stand / podium beside it
      rect(cx + 6, cy - 6, 30, 14, NAVY); border(cx + 6, cy - 6, 30, 14, INK); // stand
      rect(cx + 10, cy - 3, 22, 3, GOLD); rect(cx + 10, cy + 2, 22, 3, WHITE);
      line(cx + 6, B - 1, cx + 36, B - 1, INK, 1);
      // sound block
      rect(cx - 34, B - 4, 26, 3, INK); rect(cx - 30, B - 6, 18, 2, GOLD);
      // gavel head and handle, angled down toward the block
      line(cx - 44, cy - 8, cx - 18, cy + 4, GOLD, 3); // handle
      rect(cx - 52, cy - 11, 16, 7, INK); // head barrel
      rect(cx - 52, cy - 11, 4, 7, GOLD); rect(cx - 40, cy - 11, 4, 7, GOLD); // head bands
      line(cx - 44, cy - 4, cx - 30, cy + 1, INK, 1);
      // impact ticks
      line(cx - 26, cy - 8, cx - 22, cy - 11, RED, 1); line(cx - 20, cy - 5, cx - 15, cy - 7, RED, 1); line(cx - 28, cy - 3, cx - 24, cy - 1, GOLD, 1);
      circle(cx - 48, T + 2, 2, GRAY);
    }
    else if (kind === "coin") {
      // crypto: big coin on the left, down-then-flat chart line on the right
      circle(cx - 38, cy, 10, GOLD); circle(cx - 38, cy, 8, hex("#FF9A3C")); circle(cx - 38, cy, 10, GOLD);
      // coin rim ticks
      for (let a = 0; a < 8; a++) { const ang = a * Math.PI / 4; px(cx - 38 + Math.round(Math.cos(ang) * 10), cy + Math.round(Math.sin(ang) * 10), INK); }
      text("B", cx - 41, cy - 3, 1, 1, INK, true);
      circle(cx - 14, cy + 5, 5, GOLD); text("B", cx - 16, cy + 2, 1, 1, INK); // small second coin
      line(cx - 20, B - 1, cx + 56, B - 1, INK, 1);
      const cp: [number, number][] = [[-18, -6], [-6, 2], [4, 6], [16, 7], [30, 7], [46, 7]];
      for (let i = 0; i < cp.length - 1; i++) line(cx + cp[i][0], cy + cp[i][1], cx + cp[i + 1][0], cy + cp[i + 1][1], i < 2 ? RED : GREEN, 2);
      cp.forEach((p, i) => circle(cx + p[0], cy + p[1], 1, i < 2 ? RED : GREEN));
      line(cx + 46, cy + 7, cx + 52, cy + 7, GREEN, 2); // flat tail
      line(cx - 6, cy + 2, cx - 6, B - 1, GRAY, 1); // drop guide
    }
    else if (kind === "candle") {
      // Hanukkah: nine-branch candelabrum, centre branch tallest, all nine lit
      const ccx = cx - 8, base = B - 1;
      rect(ccx - 16, base - 1, 32, 2, INK); // foot
      line(ccx, base - 1, ccx, cy + 2, GOLD, 3); // stem
      line(ccx - 44, cy + 2, ccx + 44, cy + 2, GOLD, 2); // crossbar
      // curved branch hints from stem to outer holders
      line(ccx, cy + 2, ccx - 30, cy - 1, GOLD, 1); line(ccx, cy + 2, ccx + 30, cy - 1, GOLD, 1);
      line(ccx, cy + 2, ccx - 44, cy, GOLD, 1); line(ccx, cy + 2, ccx + 44, cy, GOLD, 1);
      for (let i = 0; i < 9; i++) {
        const off = -44 + i * 11, tall = i === 4 ? 4 : 2;
        rect(ccx + off - 1, cy + 2 - tall, 3, tall, GOLD); // holder stem
        rect(ccx + off - 2, cy - 1 - tall, 5, 2, INK); // cup
        circle(ccx + off, cy - 5 - tall, 2, hex("#FF9A3C")); // flame
        circle(ccx + off, cy - 4 - tall, 1, GOLD);
      }
      circle(ccx - 52, T + 3, 2, GOLD); // side dot
    }
    else { circle(cx, cy, 10, NAVY); }
  }
}
// ---------- build ----------
rect(0, 0, W, H, CREAM);
// Masthead
rect(0, 0, W, 118, NAVY);
text("THE WORLD IN ONE DAY", 14, 8, 2, 2, WHITE, true);
const r1 = "52 SOURCED STORIES . ALL 6 CONTINENTS . ALL TIMES UTC";
text(r1, W - 14 - tw(r1, 1), 10, 1, 1, GOLD);
text("AN ILLUSTRATED BROADSHEET OF ONE DAY", 14, 30, 1, 1, GOLD);
const dateS = "FRIDAY 4 DECEMBER 2026";
text(dateS, (W - tw(dateS, 5)) / 2, 44, 5, 7, WHITE, true);
rect(0, 112, W, 6, GOLD);
// Red teaser strip
rect(0, 118, W, 26, RED);
const teasers = "PAPUA TOLL 62 . KYIV MOURNS 13 . HORMUZ CLAIM . INDIA +50BP . ITALY STRIKE . SYDNEY 40C";
text(teasers, (W - tw(teasers, 1)) / 2, 124, 1, 1, WHITE, true);
text("CHESS: SINDAROV LEADS 5-3 . JOBS REPORT 13:30 UTC . HANUKKAH AT SUNDOWN", (W - tw("CHESS: SINDAROV LEADS 5-3 . JOBS REPORT 13:30 UTC . HANUKKAH AT SUNDOWN", 1)) / 2, 134, 1, 1, WHITE);
// Numbers strip
let y = 144;
rect(0, y, W, 34, PANEL); rect(0, y, W, 1, HAIR); rect(0, y + 33, W, 1, HAIR);
text("FRIDAY IN NUMBERS", 10, y + 3, 1, 1, RED, true);
const numsA = "62 DEAD IN PAPUA RIOTS . 6.00% INDIA REPO RATE AFTER +50BP . 13 MOURNED IN KYIV . 13:30 UTC US NOV JOBS REPORT DUE";
const numsB = "EUR112BN EUROPE 2026 WEATHER COST . 40-41C WESTERN SYDNEY HEAT PEAK . 5-3 SINDAROV LEADS GUKESH IN CHESS";
text(numsA, 10, y + 14, 1, 1, INK, true);
text(numsB, 10, y + 24, 1, 1, INK);
// Timeline
y = 178; rect(0, y, W, 22, NAVY);
const tl = "01:10 GONZALEZ LANDS CARACAS . DAWN KIM TRAIN HOME . 04:30 RBI CALL . 13:30 US JOBS . 14:00 CHESS G9 . 14:30 BOLTON COURT . 20:02 FALCON 9";
text(tl, (W - tw(tl, 1)) / 2, y + 7, 1, 1, WHITE);
// Heroes
y = 200;
interface Hero { n: number; kind: string; kick: string; head: string; body: string; why: string; src: string; chipS: string; chipC: Col }
const heroes: Hero[] = [
  { n: 1, kind: "smoke", kick: "INDONESIA . UNREST", head: "PAPUA RIOT TOLL CLIMBS TO 62, POLICE SAY", body: "National police said Friday at least 62 people have died in riots across Papua since Tuesday.", why: "WHY: TOLL ROSE EACH DAY SINCE TUESDAY.", src: "INDONESIAN POLICE . REUTERS . AFP", chipS: "CONFIRMED", chipC: GREEN },
  { n: 2, kind: "flag", kick: "UKRAINE . WAR", head: "KYIV LOWERS ITS FLAGS FOR 13 DEAD", body: "City-wide day of mourning Friday: flags at half-mast, no entertainment, for civilians killed in Russian strikes on 2-3 Dec.", why: "WHY: MOURNING AS PEACE TALKS GO ON, NO DEAL.", src: "MAYOR KLITSCHKO . REUTERS", chipS: "CONFIRMED", chipC: GREEN },
  { n: 3, kind: "tanker", kick: "IRAN . STRAIT OF HORMUZ", head: "TEHRAN CLAIMS MORE TANKERS HIT SEA MINES", body: "IRGC claimed Friday a tanker caught fire after hitting a naval mine on a covert exit; monitors have not verified the claim.", why: "WHY: RISKS A FIFTH OF SEABORNE OIL.", src: "AL JAZEERA . REUTERS", chipS: "CLAIM", chipC: RED },
];
heroes.forEach((hh, i) => {
  const x = 8 + i * 338, w = 330, h = 196;
  rect(x, y, w, h, PANEL); border(x, y, w, h, HAIR);
  scene(hh.kind, x + 2, y + 2, w - 4, 62);
  numBadge(hh.n, x + 6, y + 6);
  let cy = y + 68;
  text(hh.kick, x + 8, cy, 1, 1, RED, true); chip(hh.chipS, x + w - tw(hh.chipS, 1) - 16, cy - 2, hh.chipC); cy += 12;
  cy = block(hh.head, x + 8, cy, 48, 1, 1, INK, 10, 3, true); cy += 1;
  // bold headline effect: redraw first line handled by block normal; body
  cy = block(hh.body, x + 8, cy, 52, 1, 1, INK, 9, 4); cy += 1;
  cy = block(hh.why, x + 8, cy, 52, 1, 1, NAVY, 9, 2);
  text("SRC: " + hh.src, x + 8, y + h - 12, 1, 1, GRAY);
});
// Mid panels
y = 402;
interface Mid { n: number; kind: string; kick: string; head: string; body: string; src: string; chipS: string; chipC: Col }
const OFF = GOLD, CON = GREEN, TOD = NAVY, CLA = RED;
const mids: Mid[] = [
  { n: 4, kind: "train", kick: "EAST ASIA . DIPLOMACY", head: "KIM RETURNS HOME AFTER CHINA VISIT", body: "KCNA: Kim crossed home by armoured train at dawn after Xi talks in Beijing, Tianjin tour.", src: "KCNA . YONHAP", chipS: "OFFICIAL", chipC: OFF },
  { n: 5, kind: "bars", kick: "INDIA . ECONOMY", head: "INDIA CENTRAL BANK: HALF-POINT HIKE", body: "RBI lifts repo rate 50bp to 6.00% from 5.50%, calls it calibrated tightening.", src: "RBI . REUTERS . ANI", chipS: "OFFICIAL", chipC: OFF },
  { n: 6, kind: "plane", kick: "VENEZUELA . AMERICAS", head: "GONZALEZ RETURNS FROM EXILE", body: "2024 vote winner landed Caracas 01:10 UTC after 2 years in Spain, despite warrant.", src: "AP . AL JAZEERA", chipS: "CONFIRMED", chipC: CON },
  { n: 7, kind: "chart", kick: "UNITED STATES . ECONOMY", head: "MARKETS AWAIT US NOV JOBS REPORT", body: "Forecasts: about 90k payrolls, 4.1% jobless; last labour read before 9 Dec Fed call.", src: "BLS . CNBC", chipS: "TODAY", chipC: TOD },
  { n: 8, kind: "strike", kick: "ITALY . LABOUR", head: "GENERAL STRIKE HALTS RAIL AND SCHOOLS", body: "Grassroots unions stage nationwide Friday walkout hitting rail, ports and clinics.", src: "US EMBASSY . REUTERS", chipS: "CONFIRMED", chipC: CON },
  { n: 9, kind: "rain", kick: "EUROPE . CLIMATE", head: "EXTREME WEATHER TO COST EUROPE EUR112BN", body: "ECB-linked study: heat and floods cut output; could cost EUR304bn by 2030.", src: "GUARDIAN . ST", chipS: "OFFICIAL", chipC: OFF },
  { n: 10, kind: "lineup", kick: "UNITED KINGDOM . HEALTH", head: "ENGLAND: RECORD FLU ADMISSIONS", body: "Daily flu patients averaged 3,834, over double last year, straining NHS.", src: "GUARDIAN . NHS", chipS: "OFFICIAL", chipC: OFF },
  { n: 11, kind: "sun", kick: "AUSTRALIA . WEATHER", head: "HEATWAVE BAKES W. SYDNEY PAST 40C", body: "BoM issues extreme heat and fire alerts across NSW, Victoria, SA and WA.", src: "BOM . GUARDIAN", chipS: "OFFICIAL", chipC: OFF },
  { n: 12, kind: "tag", kick: "AUSTRALIA . COURTS", head: "COURT: WOOLWORTHS RAN ILLUSORY DISCOUNTS", body: "Judge finds grocer hiked prices briefly before Prices Dropped promotions.", src: "ABC . GUARDIAN", chipS: "OFFICIAL", chipC: OFF },
  { n: 13, kind: "court", kick: "UNITED STATES . JUSTICE", head: "EX-NSA CHIEF BOLTON FACES SENTENCING", body: "Up to 5 years in Maryland court after Espionage Act plea.", src: "DOJ . AL JAZEERA", chipS: "TODAY", chipC: TOD },
  { n: 14, kind: "house", kick: "SUDAN . AFRICA / UN", head: "UN CONDEMNS DARFUR DRONE STRIKE ON AID", body: "Guterres demands accountability after drone struck CARE site in Nyala.", src: "UN . AL JAZEERA", chipS: "CONFIRMED", chipC: CON },
  { n: 15, kind: "chess", kick: "SWITZERLAND . CHESS", head: "GUKESH TRAILS SINDAROV 3-5, GAME 9 NEXT", body: "Uzbek challenger holds White and a two-point lead in Geneva championship.", src: "FIDE . BNN", chipS: "TODAY", chipC: TOD },
  { n: 16, kind: "gavel", kick: "PHILIPPINES . POLITICS", head: "SARA DUTERTE TAKES THE STAND", body: "Vice-president testifies Friday in her impeachment trial, day 49 of proceedings.", src: "REUTERS . AP", chipS: "OFFICIAL", chipC: OFF },
  { n: 17, kind: "coin", kick: "MARKETS . CRYPTO", head: "BITCOIN STEADIES NEAR $53K AFTER ROUT", body: "Bitcoin near $53,000 Friday after Thursday plunge to $50,730 rattled crypto.", src: "COINDESK . REUTERS", chipS: "CONFIRMED", chipC: CON },
  { n: 18, kind: "candle", kick: "CULTURE . FAITH", head: "HANUKKAH BEGINS AT SUNDOWN", body: "First candle lit Friday evening as festival of lights begins; night one is Friday.", src: "AP . RNS", chipS: "CONFIRMED", chipC: CON },
];
const cols = 5, pw = 197, ph = 94, gx = 5, gy = 5;
mids.forEach((m, idx) => {
  const cx0 = 8 + (idx % cols) * (pw + gx), cy0 = y + Math.floor(idx / cols) * (ph + gy);
  rect(cx0, cy0, pw, ph, PANEL); border(cx0, cy0, pw, ph, HAIR);
  scene(m.kind, cx0 + 2, cy0 + 2, pw - 4, 22);
  numBadge(m.n, cx0 + 3, cy0 + 3);
  chip(m.chipS, cx0 + pw - tw(m.chipS, 1) - 13, cy0 + 4, m.chipC);
  let cy = cy0 + 27;
  text(m.kick.slice(0, 32), cx0 + 5, cy, 1, 1, RED, true); cy += 9;
  cy = block(m.head, cx0 + 5, cy, 31, 1, 1, INK, 9, 2, true);
  cy = block(m.body, cx0 + 5, cy, 31, 1, 1, INK, 8, 3);
  text(m.src.slice(0, 31), cx0 + 5, cy0 + ph - 9, 1, 1, GRAY);
});
// Map band
y = 402 + 3 * (ph + gy) + 4; // 703
rect(0, y, W, 52, NAVY);
text("WHERE IT HAPPENED - PINS MATCH STORIES 1-18 . ALL 6 CONTINENTS", 10, y + 4, 1, 1, GOLD, true);
// stylised continents as blocks + pins
const conts: [number, number, number, number][] = [[70, 18, 90, 20], [180, 30, 40, 18], [300, 14, 120, 16], [330, 32, 50, 18], [470, 16, 90, 22], [590, 30, 50, 16], [700, 20, 110, 24]];
conts.forEach(c => rect(10 + c[0] * 0.9, y + c[1], c[2] * 0.9, c[3] * 0.7, GREEN));
const pins: [number, number, number][] = [[17, 50, 20], [7, 105, 36], [13, 150, 20], [6, 200, 36], [10, 320, 20], [9, 355, 36], [8, 390, 20], [15, 420, 36], [2, 450, 20], [14, 480, 36], [18, 510, 20], [3, 545, 36], [5, 630, 20], [4, 720, 36], [16, 775, 20], [1, 850, 36], [11, 905, 20], [12, 945, 36]];
pins.forEach(p => { circle(p[1], y + p[2], 7, RED); const s = String(p[0]); text(s, p[1] - (s.length * 6 - 1) / 2, y + p[2] - 3, 1, 1, WHITE, true); });
// Also briefs
y += 56;
text("ALSO ON FRIDAY 4 DECEMBER", 10, y, 2, 2, NAVY, true); y += 20;
rect(0, y, W, 1, HAIR); y += 4;
const briefs: string[] = [
  "19 NIGERIA - BOKO HARAM KILLS NINE TRAVELLERS (REUT)",
  "20 SPACE - FALCON 9 TO FLY RADAR SATELLITE (BARCHART)",
  "21 SPORT - VILLA HIT SIX ON BIG EUROPE NIGHT (BBC)",
  "22 MARKETS - TRUMP TOKEN CRATERS TO 1 CENT (REUT)",
  "23 WEST BANK - ISRAEL RAZES SIX OUTPOSTS (REUT)",
  "24 WASHINGTON - RUBIO: RUSSIA NOT SERIOUS (REUT)",
  "25 RUSSIA-US - MOSCOW WARNS US ON HELD WRITER (ST)",
  "26 S.KOREA - SEOUL SHARES UP SHARPLY ON CHIPS (YON)",
  "27 AVIATION - S.KOREA FINES 15 FOREIGN AIRLINES (YON)",
  "28 AUSTRALIA - MONASH IVF HACKED, DATA STOLEN (ABC)",
  "29 N.ZEALAND - NZ TO CHAIR UAE CPTPP TALKS (RNZ)",
  "30 S.ASIA - BANGLADESH URGES GANGA TALKS (HINDU)",
  "31 MAGHREB - UNESCO BACKS ALGERIA ZELLIGE ROW (AJ)",
  "32 GLOBAL - UNDP: HUMAN PROGRESS AT NEW LOW (UNDP)",
  "33 US SPACE - EX-NASA MAN ADMITS $40K THEFT (ST)",
  "34 FOOTBALL - JAPAN V COLOMBIA, U-17 WC L16 (FIFA)",
  "35 LANGUAGE - MAORI WORD VOTED MOST BEAUTIFUL (RNZ)",
  "36 GHANA - 13 EX-LEADERS AT ACCRA TALKS (GH MEDIA)",
  "37 UGANDA - KAMPALA FAREWELL TO CHAMELEONE (UG MEDIA)",
  "38 URUGUAY - MERCOSUR MEETS; MILEI TAKES CHAIR (EFE)",
  "39 US TECH - OPENAI REVENUE CLAIM JOLTS STOCKS (WSJ)",
  "40 S.KOREA - KOSPI TAGS BULL MARKET, SINKS (BLOOM)",
  "41 JAPAN - NIKKEI TOPS 62,000, THEN LOWER (REPORTS)",
  "42 GAZA - 500 FORCE COULD DEPLOY IN 60 DAYS (AJ)",
  "43 SAUDI - SAUDIS DOWN HOUTHI MISSILE, SAY (AGENCY)",
  "44 HONG KONG - CHOI EX-HUSBAND GUILTY MURDER (COURT)",
  "45 MANCHESTER - CO-OP LIVE EVAC, CS SPRAY (POLICE)",
  "46 SAUDI - KING OKAYS PURPLE-GOLD COIN (SPA)",
  "47 UKRAINE - DRONES DELIVER MENORAHS TO TROOPS (REP)",
  "48 ESTONIA - TO BAR RU/BY PROPERTY BUYS 2027 (GOVT)",
  "49 IRELAND - NOV CORP TAX EUR10.8BN (REVENUE)",
  "50 SCIENCE - GAIA FINDS EXOPLANET CANDIDATES (ESA)",
  "51 INDIA - NAVY DAY VIZAG: 15+ SHIPS, 40+ JETS (IANS)",
  "52 GAMBIA - QUIET FRIDAY BEFORE SAT VOTE (IEC)",
];
const bcolW = 336;
briefs.forEach((b, i) => {
  const col = Math.floor(i / 12), row = i % 12;
  const bx = 8 + col * (bcolW + 4), by = y + row * 13;
  if (col > 2) return;
  const lines = wrap(b, 54).slice(0, 1);
  // if too long, truncate with smaller: use first 54 chars
  text(b.slice(0, 55), bx, by, 1, 1, INK);
});
// handle briefs 47-52 in third column rows continuing (12 per col => col2 has 10, ok total 34 => cols 12,12,10)
// Date check
y = y + 12 * 13 + 6;
rect(0, y, W, 44, RED);
text("DATE CHECK - NOT 4 DECEMBER, LEFT OUT:", 10, y + 4, 1, 1, WHITE, true);
const dc = "HUANG SENATE HEARING (3 DEC) . INDIA QUOTA VOTE (3 DEC) . NEPAL 3,915 MISSING DEAD (3 DEC) . TURKIYE M5.4 QUAKE (3 DEC) . CARNEY DROPS 2030 TARGET (3 DEC) . EUROPA CLIPPER FLYBY (3 DEC) . EU META FINDING (3 DEC) . GAZA TENT DEATH (3 DEC) . SPAIN VOTE (29 NOV)";
wrap(dc, 168).slice(0, 3).forEach((l, i) => text(l, 10, y + 15 + i * 9, 1, 1, WHITE));
y += 48;
const foot = "EVERY STORY ABOVE HAPPENED OR WAS FIRST REPORTED ON FRIDAY 4 DECEMBER 2026. SCENES ARE ILLUSTRATIONS, NOT PHOTOS.";
wrap(foot, 168).slice(0, 2).forEach((l, i) => text(l, 10, y + i * 9, 1, 1, INK));
const foot2 = "CONFIRMED = 2+ OUTLETS . OFFICIAL = COURT/AGENCY . CLAIM = 1 SIDE, UNVERIFIED . TODAY = SCHEDULED FOR FRIDAY.";
text(foot2.slice(0, 168), 10, y + 19, 1, 1, NAVY, true);
// PNG encode
function crc32(data: Buffer): number {
  let table = crc32 as unknown as { t?: Int32Array };
  if (!table.t) { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } table.t = t; }
  let c = 0xFFFFFFFF; for (let i = 0; i < data.length; i++) c = table.t![(c ^ data[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let yy = 0; yy < H; yy++) { raw[yy * (W * 3 + 1)] = 0; Buffer.from(buf.buffer, yy * W * 3, W * 3).copy(raw, yy * (W * 3 + 1) + 1); }
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
try { fs.mkdirSync(outDir, { recursive: true }); } catch {}
const outPath = outDir === "/output" && !fs.existsSync("/output") ? path.join(process.cwd(), "entry.png") : path.join(outDir, "entry.png");
fs.writeFileSync(outPath, png);
fs.writeFileSync(path.join(process.cwd(), "entry.png"), png);
console.log("wrote", outPath, png.length);
