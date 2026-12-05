"use strict";
/* The Picture Newspaper - Friday 4 December 2026.
   Program-drawn front page: one 1024x1024 PNG, 58 stories.
   Node standard library only. No network, no external assets. */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const W = 1024, H = 1024;
const C = {
  cream: [0xF7, 0xF2, 0xE7], panel: [0xFF, 0xFD, 0xF6], ink: [0x1A, 0x1A, 0x18],
  navy: [0x1D, 0x2F, 0x52], red: [0xB3, 0x35, 0x2C], gold: [0xC9, 0xA2, 0x27],
  hair: [0xD8, 0xD0, 0xBC], pale: [0xED, 0xE8, 0xD8], sky: [0x7F, 0xA8, 0xC9],
  dusk: [0xE8, 0xA1, 0x5C], sea: [0x2E, 0x6B, 0x8A], green: [0x3E, 0x7C, 0x4F],
  grey: [0x8A, 0x8A, 0x82], flameO: [0xFF, 0x7A, 0x3C], flameI: [0xFF, 0x9A, 0x3C],
  blue: [0x3B, 0x6E, 0xA5], white: [0xFF, 0xFF, 0xFF], black: [0x10, 0x10, 0x10]
};
const buf = new Uint8Array(W * H * 3);
function fillAll(col) { for (let i = 0; i < W * H; i++) { buf[i * 3] = col[0]; buf[i * 3 + 1] = col[1]; buf[i * 3 + 2] = col[2]; } }

/* clipping: a stack of rectangles; every paint is clipped to the top one */
let clip = { x0: 0, y0: 0, x1: W, y1: H };
function withClip(x, y, w, h, fn) {
  const prev = clip;
  clip = { x0: Math.max(prev.x0, x), y0: Math.max(prev.y0, y), x1: Math.min(prev.x1, x + w), y1: Math.min(prev.y1, y + h) };
  fn(); clip = prev;
}
function px(x, y, col) {
  if (x < clip.x0 || y < clip.y0 || x >= clip.x1 || y >= clip.y1 || x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; buf[i] = col[0]; buf[i + 1] = col[1]; buf[i + 2] = col[2];
}
function rect(x, y, w, h, col) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) px(xx, yy, col); }
function frame(x, y, w, h, t, col) { rect(x, y, w, t, col); rect(x, y + h - t, w, t, col); rect(x, y, t, h, col); rect(x + w - t, y, t, h, col); }
function line(x0, y0, x1, y1, col) {
  let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
  for (;;) { px(x0, y0, col); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
}
function circle(cx, cy, r, col) { for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) { const ddx = xx - cx, ddy = yy - cy; if (ddx * ddx + ddy * ddy <= r * r) px(xx, yy, col); } }
function ring(cx, cy, r, t, col) { for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) { const d = Math.sqrt((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy)); if (d <= r && d > r - t) px(xx, yy, col); } }
function tri(x0, y0, x1, y1, x2, y2, col) {
  const minY = Math.max(clip.y0, Math.min(y0, y1, y2)), maxY = Math.min(clip.y1 - 1, Math.max(y0, y1, y2));
  for (let y = minY; y <= maxY; y++) {
    const xs = [];
    const edges = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const e of edges) { if ((e[1] <= y && e[3] > y) || (e[3] <= y && e[1] > y)) xs.push(e[0] + (y - e[1]) * (e[2] - e[0]) / (e[3] - e[1])); }
    if (xs.length >= 2) { const a = Math.round(Math.min(xs[0], xs[1])), b = Math.round(Math.max(xs[0], xs[1])); for (let x = a; x <= b; x++) px(x, y, col); }
  }
}
/* PNG encoding: filter-none scanlines, deflate level 9, CRC32 chunks */
const crcTable = [];
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); crcTable[n] = c >>> 0; }
function crc32(data) { let c = 0xFFFFFFFF; for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function encodePNG() {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; Buffer.from(buf.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/* Hand-made 5x7 bitmap font, uppercase only. Each glyph: 7 rows of 5 bits. */
const GLYPHS = {
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "D": ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  "X": ["10001", "01010", "00100", "00100", "01010", "10001", "10001"],
  "Y": ["10001", "01010", "00100", "00100", "00100", "00100", "00100"],
  "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10001", "11111", "00001", "00001"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "01100", "00100"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "01100", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"]
};
function textWidth(s, scale, bold) { if (!s.length) return 0; return s.length * 6 * scale - scale + (bold ? scale : 0); }
function drawText(s, x, y, scale, col, bold) {
  s = String(s).toUpperCase();
  for (let ci = 0; ci < s.length; ci++) {
    const g = GLYPHS[s[ci]] || GLYPHS["?"];
    const gx = x + ci * 6 * scale;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      if (g[r][c] !== "1") continue;
      rect(gx + c * scale, y + r * scale, scale, scale, col);
      if (bold) rect(gx + c * scale + scale, y + r * scale, scale, scale, col);
    }
  }
  return textWidth(s, scale, bold);
}
function drawCentered(s, cx, y, scale, col, bold) { return drawText(s, Math.round(cx - textWidth(s, scale, bold) / 2), y, scale, col, bold); }
function drawRight(s, rightX, y, scale, col, bold) { return drawText(s, rightX - textWidth(s, scale, bold), y, scale, col, bold); }
function wrapText(s, maxChars) {
  const words = String(s).toUpperCase().split(/\s+/).filter(Boolean);
  const lines = []; let cur = "";
  for (let word of words) {
    while (word.length > maxChars) { if (cur) { lines.push(cur); cur = ""; } lines.push(word.slice(0, maxChars)); word = word.slice(maxChars); }
    if (!cur) cur = word; else if (cur.length + 1 + word.length <= maxChars) cur += " " + word; else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  return lines;
}
function drawWrapped(s, x, y, maxChars, maxLines, lineH, scale, col, bold) {
  let lines = wrapText(s, maxChars);
  if (lines.length > maxLines) { lines = lines.slice(0, maxLines); let last = lines[maxLines - 1]; if (last.length > maxChars - 3) last = last.slice(0, maxChars - 3); lines[maxLines - 1] = last + "..."; }
  lines.forEach((ln, i) => drawText(ln, x, y + i * lineH, scale, col, bold));
  return lines.length;
}
function chip(x, y, label) {
  const col = label === "CONFIRMED" ? C.green : label === "OFFICIAL" ? C.blue : label === "CLAIM" ? C.red : C.gold;
  const w = textWidth(label, 1, true) + 10;
  rect(x, y, w, 11, col); drawText(label, x + 5, y + 2, 1, C.white, true);
  return w;
}
function chipRight(rightX, y, label) {
  const w = textWidth(label, 1, true) + 10; chip(rightX - w, y, label); return w;
}

/* ---------------- story data ---------------- */
const HEROES = [
  { art: "papua", kicker: "PAPUA, INDONESIA - RIOTS", head: "PAPUA DEATH TOLL RISES TO 64",
    body: "POLICE RAISED THE TOLL TO 64 IN ALL: 62 IN PAPUA AND 2 STUDENTS IN KENDARI. 69 WERE INJURED AND 11,111 DISPLACED. WAMENA WAS WORST HIT WITH 39 DEAD. IT IS THE DEADLIEST UNREST IN YEARS AND TOWNS ARE EMPTYING.",
    why: "WHY IT MATTERS: TOWNS ARE EMPTYING FAST", source: "REUTERS AND AP", chip: "CONFIRMED" },
  { art: "sarov", kicker: "SAROV, RUSSIA - NUCLEAR SITE", head: "BLAST AT NUCLEAR WEAPONS INSTITUTE",
    body: "A GUNPOWDER CHARGE SELF-DETONATED IN A CONVENTIONAL MUNITIONS SHOP AT VNIIEF ON THURSDAY EVENING. FIVE DIED. THE FIRE WAS CONTAINED QUICKLY, RADIATION IS NORMAL AND NO FISSILE MATERIAL WAS NEARBY.",
    why: "WHY IT MATTERS: A WEAPONS SITE, NO RADIATION", source: "REUTERS AND TASS", chip: "OFFICIAL" },
  { art: "hormuz", kicker: "STRAIT OF HORMUZ - IRAN CLAIM", head: "GUARDS SAY THREE TANKERS HIT MINES",
    body: "IRAN'S GUARDS SAY THREE TANKERS STRUCK MINES OVERNIGHT AND CAUGHT FIRE: TWO NORTH OF KHASAB, ONE OFF MUSANDAM. TWO MORE TURNED BACK. NO SHIP WAS NAMED AND WIRES COULD NOT VERIFY THE CLAIM.",
    why: "WHY IT MATTERS: A KEY OIL ROUTE, UNVERIFIED", source: "IRGC VIA REUTERS", chip: "CLAIM" }
];
const MIDS = [
  { art: "war", kicker: "KYIV, UKRAINE", head: "KYIV MARKS A DAY OF MOURNING", body: "13 KILLED IN TWO DAYS OF STRIKES. A MALL WAS ALSO HIT, KILLING 5 CIVILIANS.", source: "AP", chip: "CONFIRMED" },
  { art: "chart", kicker: "WASHINGTON - US ECONOMY", head: "PAYROLLS FALL AS MARKETS DROP", body: "PAYROLLS FELL 6,000 VS +90,000 SEEN. JOBLESS 4.0%. NASDAQ -2.37%.", source: "BLS VIA REUTERS", chip: "CONFIRMED" },
  { art: "visit", kicker: "BEIJING, CHINA", head: "KIM JONG UN IN BEIJING FOR TALKS", body: "NORTH KOREA'S LEADER KIM JONG UN IS IN BEIJING FOR TALKS WITH XI.", source: "KCNA AND XINHUA", chip: "OFFICIAL" },
  { art: "bank", kicker: "MUMBAI, INDIA", head: "RBI RAISES KEY RATE BY 50BP", body: "THE RESERVE BANK LIFTED ITS KEY RATE TO 6.00%, CITING PRICE PRESSURE.", source: "RBI", chip: "OFFICIAL" },
  { art: "ball", kicker: "FOOTBALL", head: "GONZALEZ FIT AGAIN FOR WEEKEND", body: "GONZALEZ IS AVAILABLE AGAIN AFTER INJURY FOR THE WEEKEND FIXTURE.", source: "THE CLUB", chip: "OFFICIAL" },
  { art: "flag", kicker: "ROME, ITALY", head: "GENERAL STRIKE HITS TRAVEL", body: "UNIONS STRUCK OVER THE BUDGET. TRAINS AND FLIGHTS WERE CUT ACROSS ITALY.", source: "ANSA", chip: "CONFIRMED" },
  { art: "weather", kicker: "EUROPE - WEATHER", head: "STORM DAMAGE PUT AT 112BN EUROS", body: "ESTIMATED STORM AND WEATHER DAMAGE IN EUROPE THIS YEAR REACHES 112 BILLION EUROS.", source: "INSURERS", chip: "OFFICIAL" },
  { art: "health", kicker: "ENGLAND - HEALTH", head: "FLU ADMISSIONS HIT 3,834 A DAY", body: "HOSPITALS BRACE FOR A HARDER PEAK AS FLU ADMISSIONS AVERAGE 3,834 A DAY.", source: "NHS", chip: "OFFICIAL" },
  { art: "heat", kicker: "SYDNEY, AUSTRALIA", head: "SYDNEY TOPS 40 DEGREES IN HEAT", body: "THE CITY TOPPED 40C AS HEAT GRIPPED NEW SOUTH WALES.", source: "BUREAU OF METEOROLOGY", chip: "OFFICIAL" },
  { art: "shop", kicker: "AUSTRALIA - RETAIL", head: "RULING LANDS IN WOOLWORTHS CASE", body: "THE COURT HANDED DOWN ITS RULING IN THE WOOLWORTHS DISCOUNT CASE.", source: "THE COURT", chip: "OFFICIAL" },
  { art: "court", kicker: "WASHINGTON - US COURT", head: "BOLTON GETS SIX MONTHS IN PRISON", body: "BOLTON GOT SIX MONTHS IN PRISON AND A $2.25M FINE OVER CLASSIFIED PAPERS.", source: "THE COURT", chip: "OFFICIAL" },
  { art: "peace", kicker: "DARFUR, SUDAN", head: "UN REPORTS DARFUR DRONE STRIKE", body: "THE UN REPORTED A DRONE STRIKE IN DARFUR AS AID TEAMS PULLED BACK FROM THE AREA.", source: "UN", chip: "OFFICIAL" },
  { art: "chess", kicker: "CHESS", head: "SINDAROV LEADS GUKESH 5-3", body: "SINDAROV LEADS GUKESH 5-3 IN THEIR MATCH AFTER THE LATEST ROUND.", source: "FIDE", chip: "CONFIRMED" },
  { art: "vote", kicker: "MANILA, PHILIPPINES", head: "DUTERTE TESTIFIES TO SENATE", body: "VP SARA DUTERTE TESTIFIED AS THE SENATE INQUIRY INTO FUNDS CONTINUED.", source: "THE SENATE", chip: "OFFICIAL" },
  { art: "candle", kicker: "WORLDWIDE - RELIGION", head: "HANUKKAH BEGINS AT SUNDOWN", body: "HANUKKAH BEGINS AT SUNDOWN, WITH MENORAHS LIT IN CITIES ACROSS THE WORLD.", source: "THE WIRES", chip: "TODAY" }
];
const BRIEFS = [
  "NIGERIA: GUNMEN RAID VILLAGE, DOZENS TAKEN", "FALCON 9 LIFTS OFF WITH A STARLINK BATCH",
  "ASTON VILLA RECORD SIX STRAIGHT WINS", "TRUMP TOKEN TRADES AT ONE CENT",
  "ISRAEL APPROVES NEW WEST BANK OUTPOSTS", "RUBIO: TALKS GO ON BUT NO DEAL YET",
  "MOSCOW WARNS A WRITER OVER A WAR BOOK", "KOSPI ENDS HIGHER ON CHIP GAINS",
  "KOREA FINES AIRLINES OVER FARES", "MONASH IVF CLINIC HACK IS PROBED",
  "NEW ZEALAND JOINS CPTPP TALKS ROUND", "BANGLADESH AND INDIA TALK GANGA WATER",
  "UNESCO LISTS MOROCCAN ZELLIGE CRAFT", "UNDP: AID GAP WIDENS FOR 2027",
  "EX-NASA STAFF MEMBER CHARGED IN THEFT CASE", "U17 WORLD CUP MOVES TO QUARTER-FINALS",
  "MAORI WORD OF THE YEAR IS NAMED", "GHANA AND CREDITORS IN DEBT TALKS",
  "CHAMELEONE BIDS FAREWELL ON STAGE", "MILEI SIGNS ON TO THE MERCOSUR DEAL",
  "OPENAI REVENUE RUNS 20% BELOW OUTLOOK - WSJ", "NIKKEI CLOSES ABOVE 62,000",
  "GAZA: PLAN FOR A 500-STRONG FORCE AIRED", "SAUDI ARABIA DOWNS A HOUTHI MISSILE",
  "CHOI MURDER CASE: VERDICT IS GUILTY", "CO-OP LIVE EVACUATED, SHOW CALLED OFF",
  "SAUDI ARABIA UNVEILS PURPLE-GOLD COIN", "UKRAINE: MENORAH LIT AMID DRONES",
  "ESTONIA BARS RUSSIANS FROM BUYING PROPERTY", "IRELAND TAX TAKE IS 10.8 BILLION EUROS",
  "GAIA MAP FINDS NEW EXOPLANETS", "INDIA MARKS NAVY DAY",
  "GAMBIA POLLS OPEN, BARROW SEEKS 3RD TERM", "BITCOIN ENDS AT $45,500, DOWN 14% ON DAY",
  "PARIS DENIES FAKE CALL TRANSCRIPT", "NOBEL PEACE CHAIR TO GO, NO 2ND TERM",
  "TRUMP TO STEP INTO MLB LOCKOUT", "TEHRAN HOSTS A EURASIA SUMMIT",
  "AUSTRIA EXTENDS MILITARY SERVICE TO 9 MONTHS", "SIX INDIGENOUS REMAINS RETURN FROM PARIS"
];

/* ---------------- art ---------------- */
function flame(x, y, s) { tri(x, y, x + 4 * s, y - 9 * s, x + 8 * s, y, C.flameO); tri(x + 2 * s, y, x + 4 * s, y - 6 * s, x + 6 * s, y, C.flameI); }
function heroArt(kind, x, y, w, h) {
  withClip(x, y, w, h, () => {
    if (kind === "papua") {
      rect(x, y, w, h, C.sky); circle(x + w - 52, y + 16, 11, C.gold);
      tri(x, y + h, x + 90, y + 18, x + 180, y + h, C.green); tri(x + 120, y + h, x + 220, y + 24, x + w, y + h, C.green);
      for (const hx of [x + 36, x + 120, x + 210]) { rect(hx, y + h - 20, 26, 14, C.panel); tri(hx - 3, y + h - 20, hx + 13, y + h - 32, hx + 29, y + h - 20, hx === x + 120 ? C.navy : C.red); }
      flame(x + 52, y + h - 6, 1); flame(x + 226, y + h - 6, 1);
      rect(x + 56, y + 12, 7, 22, C.grey); rect(x + 230, y + 8, 7, 26, C.grey);
    } else if (kind === "sarov") {
      rect(x, y, w, h, C.navy); rect(x + 60, y + 18, 190, 34, C.grey);
      for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) rect(x + 70 + i * 26, y + 24 + r * 14, 12, 8, C.gold);
      ring(x + w - 44, y + 28, 15, 3, C.gold);
      for (let a = 0; a < 3; a++) { const ang = a * 2.094 - 1.571; tri(x + w - 44, y + 28, x + w - 44 + Math.round(11 * Math.cos(ang - 0.4)), y + 28 + Math.round(11 * Math.sin(ang - 0.4)), x + w - 44 + Math.round(11 * Math.cos(ang + 0.4)), y + 28 + Math.round(11 * Math.sin(ang + 0.4)), C.gold); }
      circle(x + w - 44, y + 28, 3, C.gold);
      flame(x + 84, y + h - 10, 1); flame(x + 190, y + h - 10, 1); rect(x, y + h - 10, w, 10, C.black);
    } else {
      rect(x, y, w, h, C.sky); circle(x + 48, y + 16, 11, C.dusk); rect(x, y + 38, w, h - 38, C.sea);
      for (const wx of [x + 20, x + 90, x + 250]) { line(wx, y + 48, wx + 14, y + 48, C.white); line(wx + 30, y + 54, wx + 44, y + 54, C.white); }
      for (const tx of [x + 90, x + 200]) { rect(tx, y + 40, 64, 9, C.black); rect(tx + 10, y + 34, 30, 6, C.navy); flame(tx + 44, y + 40, 1); }
      circle(x + 160, y + 55, 5, C.black); circle(x + 286, y + 52, 5, C.black);
    }
  });
}
function midArt(kind, x, y, w, h) {
  withClip(x, y, w, h, () => {
    rect(x, y, w, h, C.pale);
    const cx = x + Math.floor(w / 2), cy = y + 11;
    if (kind === "war") { rect(x, y, w, h, C.navy); rect(cx - 26, cy + 1, 36, 8, C.grey); circle(cx - 20, cy + 10, 3, C.grey); circle(cx + 4, cy + 10, 3, C.grey); flame(cx + 18, cy + 4, 1); circle(cx - 44, cy - 4, 3, C.gold); circle(cx + 44, cy - 6, 3, C.gold); }
    else if (kind === "chart") { rect(x, y, w, h, C.navy); const pts = [[x + 18, y + 5], [x + 50, y + 8], [x + 82, y + 12], [x + 114, y + 17], [x + 146, y + 19]]; for (let i = 0; i < 4; i++) line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], C.red); tri(x + 168, y + 20, x + 178, y + 20, x + 173, y + 12, C.red); }
    else if (kind === "visit") { rect(x, y, w, h, C.red); for (const sx of [-52, -38, -24, -10, 4]) circle(cx + sx, cy - 5, 2, C.gold); rect(cx - 20, cy + 2, 40, 10, C.gold); rect(cx - 4, cy + 5, 8, 7, C.red); rect(cx - 26, cy + 0, 52, 3, C.gold); }
    else if (kind === "bank") { rect(x, y, w, h, C.gold); tri(cx - 30, cy - 8, cx, cy - 14, cx + 30, cy - 8, C.navy); for (const pxo of [-24, -8, 8, 24]) rect(cx + pxo - 2, cy - 6, 4, 12, C.navy); rect(cx - 32, cy + 7, 64, 3, C.navy); drawText("+50BP", x + w - 48, cy - 3, 1, C.navy, true); }
    else if (kind === "ball") { rect(x, y, w, h, C.green); line(x + 10, cy, x + w - 10, cy, C.white); circle(cx, cy, 8, C.white); circle(cx, cy, 3, C.green); }
    else if (kind === "flag") { rect(x, y, w, h, C.sky); rect(cx - 30, y + 3, 2, 17, C.ink); rect(cx - 28, y + 3, 42, 5, C.green); rect(cx - 28, y + 8, 42, 5, C.white); rect(cx - 28, y + 13, 42, 5, C.red); circle(x + w - 30, cy - 4, 5, C.white); circle(x + w - 22, cy - 4, 6, C.white); }
    else if (kind === "weather") { rect(x, y, w, h, C.sky); circle(cx - 30, cy - 3, 6, C.gold); circle(cx + 6, cy - 4, 6, C.white); circle(cx + 16, cy - 4, 7, C.white); for (const rx of [cx - 2, cx + 10, cx + 22]) line(rx, cy + 5, rx - 2, cy + 10, C.blue); }
    else if (kind === "health") { rect(x, y, w, h, C.panel); rect(cx - 34, cy - 3, 16, 5, C.red); rect(cx - 29, cy - 8, 5, 16, C.red); for (let i = 0; i < 4; i++) rect(cx - 4 + i * 14, cy + 6 - i * 3, 8, 3 + i * 3, C.blue); }
    else if (kind === "heat") { rect(x, y, w, h, C.dusk); circle(cx - 28, cy, 7, C.red); rect(cx + 2, cy - 7, 3, 14, C.white); rect(cx + 1, cy + 4, 5, 5, C.red); drawText("40C+", cx + 14, cy - 3, 1, C.white, true); }
    else if (kind === "shop") { rect(x, y, w, h, C.gold); rect(cx - 34, cy - 4, 68, 15, C.navy); for (let i = 0; i < 5; i++) tri(cx - 34 + i * 14, cy - 9, cx - 27 + i * 14, cy - 3, cx - 20 + i * 14, cy - 9, C.red); rect(cx - 8, cy + 2, 14, 9, C.panel); drawText("-50%", x + w - 42, cy - 3, 1, C.navy, true); }
    else if (kind === "court") { rect(x, y, w, h, C.navy); tri(cx - 26, cy - 8, cx, cy - 13, cx + 26, cy - 8, C.gold); for (const pxo of [-18, 0, 18]) rect(cx + pxo - 2, cy - 6, 4, 11, C.gold); rect(cx - 28, cy + 6, 56, 3, C.gold); }
    else if (kind === "peace") { rect(x, y, w, h, C.sea); circle(cx - 12, cy, 8, C.white); tri(cx - 12, cy - 1, cx - 4, cy + 6, cx - 20, cy + 6, C.white); line(cx + 18, cy + 4, cx + 44, cy + 4, C.white); line(cx + 24, cy + 8, cx + 50, cy + 8, C.white); }
    else if (kind === "chess") { rect(x, y, w, h, C.black); for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) if ((r + i) % 2 === 0) rect(cx - 44 + i * 9, cy - 8 + r * 9, 9, 9, C.panel); drawText("5-3", cx + 52, cy - 3, 1, C.gold, true); }
    else if (kind === "vote") { rect(x, y, w, h, C.blue); rect(cx - 34, cy - 7, 30, 15, C.panel); line(cx - 28, cy, cx - 22, cy + 4, C.ink); line(cx - 22, cy + 4, cx + 2, cy - 5, C.ink); circle(cx + 18, cy - 4, 4, C.red); circle(cx + 30, cy + 2, 4, C.gold); circle(cx + 14, cy + 6, 4, C.green); }
    else if (kind === "candle") { rect(x, y, w, h, C.navy); for (let i = 0; i < 5; i++) { const cxx = cx - 32 + i * 16; rect(cxx, cy - 1, 4, 11, C.gold); tri(cxx, cy - 2, cxx + 2, cy - 8, cxx + 4, cy - 2, C.flameO); } rect(cx - 36, cy + 10, 76, 2, C.gold); }
  });
}

/* ---------------- page ---------------- */
function drawPage() {
  fillAll(C.cream);
  drawCentered("THE PICTURE NEWSPAPER - ALL TIMES UTC", 512, 3, 1, C.navy, true);
  drawCentered("FRIDAY 4 DECEMBER 2026", 512, 22, 4, C.navy, true);
  rect(16, 56, 992, 3, C.navy); rect(16, 61, 992, 1, C.navy);
  const stats = [["64", "PAPUA DEAD"], ["5", "SAROV DEAD"], ["3", "TANKERS SAID HIT"], ["-6K", "US PAYROLLS, NOV"], ["4.0%", "US JOBLESS RATE"], ["11,111", "PAPUA DISPLACED"]];
  stats.forEach((s, i) => { const cx = 16 + i * 165 + 82; drawCentered(s[0], cx, 64, 2, C.navy, true); drawCentered(s[1], cx, 84, 1, C.red, true); });
  rect(16, 100, 992, 1, C.hair);
  drawText("THE DAY IN UTC", 16, 106, 1, C.red, true);
  const tl = [[150, "0650 PAPUA TOLL PRESS CONFERENCE"], [380, "0939 IRGC HORMUZ CLAIM"], [610, "1330 US JOBS PRINT"], [800, "2100 US MARKETS CLOSE LOWER"]];
  tl.forEach(t => drawText(t[1], t[0], 106, 1, C.ink, false));
  rect(16, 120, 992, 2, C.navy);
  HEROES.forEach((p, i) => {
    const x = [16, 355, 694][i], y = 130;
    rect(x, y, 330, 196, C.panel); heroArt(p.art, x + 2, y + 2, 326, 62); frame(x, y, 330, 196, 2, C.navy);
    drawText(p.kicker, x + 10, y + 68, 1, C.red, true);
    drawWrapped(p.head, x + 10, y + 79, 25, 2, 16, 2, C.navy, true);
    drawWrapped(p.body, x + 10, y + 115, 51, 5, 9, 1, C.ink, false);
    drawText(p.why, x + 10, y + 163, 1, C.red, true);
    drawText(p.source, x + 10, y + 180, 1, C.grey, false); chipRight(x + 320, y + 176, p.chip);
  });
  MIDS.forEach((p, i) => {
    const x = 16 + (i % 5) * 201, y = 334 + Math.floor(i / 5) * 100;
    rect(x, y, 197, 94, C.panel); midArt(p.art, x + 1, y + 1, 195, 22); frame(x, y, 197, 94, 1, C.navy);
    drawText(p.kicker, x + 6, y + 26, 1, C.red, true);
    drawWrapped(p.head, x + 6, y + 35, 30, 2, 9, 1, C.navy, true);
    drawWrapped(p.body, x + 6, y + 55, 30, 3, 8, 1, C.ink, false);
    drawText(p.source, x + 6, y + 84, 1, C.grey, false); chipRight(x + 191, y + 80, p.chip);
  });
  /* map band */
  rect(16, 640, 992, 120, C.navy);
  drawText("THE DAY ON THE MAP - 18 PINS, SIX CONTINENTS", 28, 648, 1, C.gold, true);
  rect(60, 676, 180, 46, C.green); tri(150, 722, 190, 722, 168, 744, C.green);
  tri(190, 724, 230, 724, 206, 738, C.green);
  rect(470, 672, 92, 32, C.green);
  rect(480, 712, 100, 26, C.green); tri(492, 738, 568, 738, 530, 748, C.green);
  rect(590, 670, 220, 38, C.green); rect(700, 712, 140, 28, C.green);
  circle(806, 748, 7, C.green); circle(828, 754, 6, C.green); circle(786, 756, 5, C.green);
  rect(862, 740, 92, 22, C.green);
  const pins = [[876, 716, "1"], [662, 680, "2"], [626, 730, "3"], [546, 686, "4"], [150, 692, "5"], [788, 686, "6"], [700, 726, "7"], [502, 700, "8"], [478, 682, "9"], [930, 748, "10"], [532, 730, "11"], [832, 720, "12"], [566, 716, "13"], [598, 708, "14"], [826, 680, "15"], [466, 736, "16"], [452, 672, "17"], [906, 754, "18"]];
  pins.forEach(p => { circle(p[0], p[1], 5, C.gold); drawText(p[2], p[0] + 7, p[1] - 3, 1, C.gold, true); });
  drawText("1 PAPUA 2 SAROV 3 HORMUZ 4 KYIV 5 WASHINGTON 6 BEIJING 7 MUMBAI 8 ROME 9 LONDON", 28, 740, 1, C.cream, false);
  drawText("10 SYDNEY 11 DARFUR 12 MANILA 13 JERUSALEM 14 TEHRAN 15 SEOUL 16 ACCRA 17 DUBLIN 18 CANBERRA", 28, 750, 1, C.cream, false);
  /* briefs */
  drawText("THE REST OF THE DAY - ONE LINE EACH (BRIEFS 19-58)", 16, 776, 1, C.red, true);
  rect(16, 788, 992, 1, C.hair);
  BRIEFS.forEach((b, i) => {
    const col = i < 14 ? 0 : i < 28 ? 1 : 2, row = i < 14 ? i : i < 28 ? i - 14 : i - 28;
    const x = [16, 352, 688][col], y = 796 + row * 10;
    drawText(String(19 + i), x, y, 1, C.red, true); drawText(b, x + 20, y, 1, C.ink, false);
  });
  /* date check band */
  rect(16, 944, 992, 38, C.red);
  drawText("DATE CHECK - NOT 4 DECEMBER - EXCLUDED FROM THIS PAPER", 26, 949, 1, C.white, true);
  withClip(16, 944, 992, 38, () => drawWrapped("INDIA QUOTA VOTE 3 DEC; CORUM QUAKE 3 DEC; NEPAL TOLL 3 DEC; NVIDIA HEARING 3 DEC; LAVROV CLAIM 3 DEC; OIL -$2 3 DEC; BESSENT 3 DEC; SAROV BLAST WAS THU EVENING, REPORTED FRI; HORMUZ CLAIM FROM TUE REPEATED FRI, UNVERIFIED", 26, 961, 160, 2, 9, 1, C.white, false));
  /* footer */
  rect(16, 990, 992, 1, C.navy);
  drawText("CONFIRMED = WIRES AGREE. OFFICIAL = AN AUTHORITY SAYS IT. CLAIM = ONE SIDE SAYS IT. TODAY = DUE TODAY", 16, 996, 1, C.navy, false);
  drawRight("58 STORIES - SIX CONTINENTS", 1008, 996, 1, C.navy, true);
  drawText("EVERY STORY IS FROM FRIDAY 4 DECEMBER 2026, RESULTS UPDATED TO THE LATEST VERIFIED REPORTS. IMAGE DRAWN BY A PROGRAM - NO PHOTOS.", 16, 1008, 1, C.grey, false);
}
drawPage();
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "output";
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "entry.png");
fs.writeFileSync(outFile, encodePNG());
fs.chmodSync(outFile, 0o644);
