/** Code-made pixel art for Easy Job (CC0): job boards, job icons, customer busts, rank badges, task props. */
import type { JobKind, Look } from "../shared/types.js";
import { type Rgb, type RgbaImage, blob, createImage, hash, hex, mix, pick, ramp, rect, selOutline, setPx, stamp, stroke } from "./raster.js";

const INK = hex("#2a1c16");
/** Shaded box: light from the top-left, ordered dither between ramp tones. */
function box(img: RgbaImage, x: number, y: number, w: number, h: number, r: Rgb[], t0 = 0.6, grain = 0) {
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    let t = t0 + 0.18 * (1 - yy / Math.max(1, h - 1)) - 0.1 * (xx / Math.max(1, w - 1));
    if (grain) t += (hash(x + xx, Math.floor((y + yy) / 3), 3) - 0.5) * grain;
    setPx(img, x + xx, y + yy, pick(r, t, x + xx, y + yy));
  }
}
const disc = (img: RgbaImage, cx: number, cy: number, rx: number, ry: number, base: string, lit = 0) => blob(img, cx, cy, rx, ry, ramp(base), (nx, ny) => 0.6 + lit - ny * 0.35 - nx * 0.18);

// ---------------------------------------------------------------- job icons (16×16)
export function jobIcon(kind: JobKind): RgbaImage {
  const img = createImage(16, 16);
  if (kind === "driver") { // songthaew front: red cab, windscreen, two lamps, steering
    box(img, 2, 4, 12, 9, ramp("#c8423a"), 0.55);
    box(img, 3, 5, 10, 4, ramp("#9fd4e8"), 0.7);
    for (let x = 3; x < 13; x++) setPx(img, x, 9, hex("#5a1e1a"));
    rect(img, 3, 11, 2, 1, hex("#ffe48a")); rect(img, 11, 11, 2, 1, hex("#ffe48a"));
    rect(img, 6, 11, 4, 1, hex("#d8d0c0"));
    box(img, 2, 13, 3, 2, ramp("#2a2a30"), 0.5); box(img, 11, 13, 3, 2, ramp("#2a2a30"), 0.5);
    box(img, 3, 2, 10, 2, ramp("#e6d27a"), 0.6);
  } else if (kind === "seller") { // stall: striped awning, counter with a pot and a basket
    for (let x = 1; x < 15; x++) for (let y = 2; y < 6; y++) setPx(img, x, y, pick(ramp(Math.floor(x / 2) % 2 ? "#f2ead8" : "#2f9e6e"), 0.75 - (y - 2) * 0.08, x, y));
    for (let x = 1; x < 15; x += 2) setPx(img, x, 6, hex("#2f9e6e"));
    stroke(img, 2, 6, 2, 14, ramp("#8a5a34"), 1); stroke(img, 13, 6, 13, 14, ramp("#8a5a34"), 1);
    box(img, 1, 11, 14, 3, ramp("#a8703e"), 0.6, 0.2);
    disc(img, 6, 9.5, 2.6, 1.8, "#7a7f86", 0.1); rect(img, 4, 8, 5, 1, hex("#c7ccd2"));
    disc(img, 11, 10, 2.2, 1.4, "#d9a24a");
  } else if (kind === "clinic") { // first-aid case with a green cross + stethoscope loop
    box(img, 2, 5, 12, 9, ramp("#f0ece4"), 0.6);
    rect(img, 6, 3, 4, 2, hex("#8a8f96"));
    box(img, 7, 7, 2, 6, ramp("#3aa86a"), 0.65); box(img, 5, 9, 6, 2, ramp("#3aa86a"), 0.65);
    stroke(img, 12, 13, 14, 10, ramp("#5a6070"), 1); disc(img, 14, 9, 1.4, 1.4, "#a0a8b4", 0.2);
  } else if (kind === "teacher") { // chalkboard on an easel with chalk sums
    stroke(img, 4, 13, 6, 3, ramp("#8a5a34"), 1); stroke(img, 12, 13, 10, 3, ramp("#8a5a34"), 1);
    box(img, 2, 3, 12, 8, ramp("#8a5a34"), 0.55);
    box(img, 3, 4, 10, 6, ramp("#2f5a44"), 0.6);
    for (const [x, y] of [[4, 5], [5, 5], [6, 5], [8, 5], [9, 6], [4, 7], [6, 7], [7, 7], [10, 7], [11, 7], [5, 8], [9, 8]]) setPx(img, x!, y!, hex("#e8efe6"));
  } else if (kind === "hotel") { // brass service bell on a desk
    box(img, 1, 12, 14, 3, ramp("#7a4a2e"), 0.6, 0.2);
    blob(img, 8, 10.5, 5.5, 5, ramp("#d8a838"), (nx, ny) => (ny > 0 ? -1 : 0.85 - nx * 0.4 + ny * 0.2));
    rect(img, 2, 11, 12, 1, hex("#8a6420"));
    rect(img, 7, 3, 2, 2, hex("#b08830"));
    setPx(img, 6, 7, hex("#fff4c0")); setPx(img, 6, 8, hex("#fff4c0"));
  } else { // fisher: a silver-blue fish leaping over two wave crests
    for (let x = 0; x < 16; x++) { const y = 13 + Math.round(Math.sin(x * 0.8) * 1.2); setPx(img, x, y, hex("#3a7ab8")); setPx(img, x, y + 1, hex("#2a5a90")); if (x % 4 === 1) setPx(img, x, y - 1, hex("#d8eef8")); }
    blob(img, 7, 7, 5.2, 3.2, ramp("#6a9cc0"), (nx, ny) => 0.72 - ny * 0.55 - nx * 0.1);
    for (let x = 4; x < 11; x++) setPx(img, x, 9, hex("#e8f2f6"));
    for (let k = 0; k < 4; k++) for (let y = 7 - k; y <= 7 + k; y++) setPx(img, 12 + k, y, pick(ramp("#4a7ca0"), 0.6 - k * 0.05, 12 + k, y));
    for (let x = 6; x < 10; x++) setPx(img, x, 3 + (x > 7 ? 1 : 0), hex("#4a7ca0"));
    setPx(img, 4, 6, hex("#101018")); setPx(img, 3, 6, hex("#f8f8f0"));
  }
  selOutline(img, 0.55);
  return img;
}

// ---------------------------------------------------------------- job board (48×66, ~1.6× a villager): roofed notice board on two posts
// Roof in the job colour with a pennant, wooden frame, a cream notice with the job icon drawn 2× (readable from a street away),
// an accent name plate, a lantern and a crate at the foot. Light from the top-left.
export function jobBoard(kind: JobKind, accent: string): RgbaImage {
  const W = 48, H = 66;
  const img = createImage(W, H);
  const wood = ramp("#8a5a34"), dark = ramp("#5e3a22"), roof = ramp(accent);
  // posts + stone feet
  box(img, 5, 38, 4, 26, dark, 0.55, 0.25); box(img, 39, 38, 4, 26, dark, 0.55, 0.25);
  box(img, 3, 62, 8, 4, ramp("#8a8680"), 0.6, 0.3); box(img, 37, 62, 8, 4, ramp("#8a8680"), 0.6, 0.3);
  // frame + planks
  box(img, 1, 10, 46, 45, wood, 0.6, 0.3);
  for (let y = 14; y < 54; y += 6) for (let x = 1; x < 47; x++) setPx(img, x, y, mix(wood[1]!, wood[2]!, hash(x, y, 1)));
  rect(img, 1, 10, 46, 1, hex("#c89a62")); rect(img, 1, 54, 46, 1, hex("#4a2e1a"));
  // hipped roof with shingle rows and a bright ridge
  for (let y = 2; y < 11; y++) {
    const inset = Math.max(0, 9 - y) * 1;
    for (let x = inset - 3; x < W - inset + 3; x++) {
      if (x < 0 || x >= W) continue;
      const row = (y % 3 === 0 ? -0.14 : 0) - (x % 8 === ((y >> 1) % 2) * 4 ? 0.1 : 0);
      setPx(img, x, y, pick(roof, 0.74 - (y - 2) * 0.045 + row, x, y));
    }
  }
  rect(img, 6, 2, 36, 1, mix(roof[3] ?? roof[roof.length - 1]!, hex("#ffffff"), 0.35));
  rect(img, 0, 10, W, 1, hex("#3a2418"));
  // pennant on the ridge
  rect(img, 40, 0, 1, 3, hex("#4a3424"));
  // notice paper + the job icon at 2×
  box(img, 5, 14, 38, 38, ramp("#f2ead2"), 0.72);
  for (let x = 5; x < 43; x++) { setPx(img, x, 14, hex("#cdbf9a")); setPx(img, x, 51, hex("#b8a880")); }
  for (let y = 14; y < 52; y++) { setPx(img, 5, y, hex("#d8cca8")); setPx(img, 42, y, hex("#b8a880")); }
  stamp(img, jobIcon(kind), 8, 17, 2);
  rect(img, 22, 14, 3, 3, hex("#d84a3a")); setPx(img, 22, 14, hex("#f08a7a"));
  // name plate (accent band + three rivets) and a lantern on the left post
  box(img, 8, 56, 32, 6, ramp(accent), 0.7);
  for (const x of [11, 24, 37]) setPx(img, x, 59, hex("#f6e8b8"));
  stroke(img, 3, 38, 3, 44, ramp("#3a2a20"), 1);
  blob(img, 3, 47, 2.6, 3.2, ramp("#ffe08a"), (nx, ny) => 0.95 - nx * 0.2 - ny * 0.25);
  selOutline(img, 0.62, true);
  return img;
}

// ---------------------------------------------------------------- customer busts (24×24): head + shoulders, modest dress, no religious symbols
const SKIN = ["#c98d62", "#b77a52", "#d9a57a", "#a86c48"];
export function bust(look: Look, v = 0): RgbaImage {
  const img = createImage(24, 24);
  const skin = ramp(SKIN[v % SKIN.length]!);
  const cloth: Record<Look, string> = { hijab: "#3f8f8a", kopiah: "#e8e2d4", elder: "#8a7a64", kid: "#e0a43a", auntie: "#c8566a", uncle: "#4a6a9a", student: "#f0f0ec", traveller: "#d08a3a" };
  // shoulders
  blob(img, 12, 24, 10, 6.5, ramp(cloth[look]), (nx, ny) => 0.6 - nx * 0.25 - ny * 0.2);
  if (look === "student") { rect(img, 11, 18, 2, 6, hex("#2a3a6a")); }
  if (look === "hijab") {
    blob(img, 12, 11, 7.5, 9, ramp(cloth.hijab), (nx, ny) => 0.62 - nx * 0.3 - ny * 0.25);
    blob(img, 12, 11.5, 4.6, 5.4, skin);
  } else {
    blob(img, 12, 11.5, 5, 6, skin);
    const hair = look === "elder" ? "#d8d4cc" : look === "auntie" ? "#3a2a24" : "#241a16";
    if (look === "kopiah") { box(img, 7, 4, 10, 4, ramp("#f4f0e6"), 0.7); for (let x = 7; x < 17; x += 2) setPx(img, x, 6, hex("#d8cfb8")); }
    else if (look === "auntie") { blob(img, 12, 7.5, 6, 3.6, ramp(hair)); blob(img, 12, 4, 3, 2.4, ramp(hair)); }
    else if (look === "traveller") { blob(img, 12, 7, 7.5, 2.4, ramp("#e8d8a0")); rect(img, 4, 8, 16, 1, hex("#b89a50")); }
    else blob(img, 12, 7.5, 5.6, 3.4, ramp(hair), (nx, ny) => 0.55 - nx * 0.2 - ny * 0.2);
    if (look === "uncle" || look === "elder") for (let x = 10; x < 15; x++) setPx(img, x, 15, look === "elder" ? hex("#d8d4cc") : hex("#3a2a24"));
  }
  // eyes + smile
  setPx(img, 10, 11, INK); setPx(img, 14, 11, INK);
  setPx(img, 11, 14, skin[1]!); setPx(img, 12, 14, skin[1]!); setPx(img, 13, 14, skin[1]!);
  setPx(img, 9, 13, mix(skin[3]!, hex("#e07a6a"), 0.4)); setPx(img, 15, 13, mix(skin[3]!, hex("#e07a6a"), 0.4));
  if (look === "elder") { setPx(img, 9, 10, skin[1]!); setPx(img, 15, 10, skin[1]!); }
  selOutline(img, 0.5, true);
  return img;
}

// ---------------------------------------------------------------- small props (task options)
export function rankBadge(i: number): RgbaImage {
  const img = createImage(12, 12);
  const c = ["#b8763a", "#b8c0c8", "#e8c040", "#4ac0b0"][i] ?? "#e8c040";
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const a = Math.atan2(y - 5.5, x - 5.5), d = Math.hypot(x - 5.5, y - 5.5);
    const rr = 3 + 2.6 * Math.max(0, Math.cos(a * 5 + Math.PI / 2)) ** 0.6;
    if (d <= rr) setPx(img, x, y, pick(ramp(c), 0.75 - (y - 5.5) * 0.05 - (x - 5.5) * 0.03, x, y));
  }
  selOutline(img, 0.55);
  return img;
}
export function prop(id: string): RgbaImage {
  const img = createImage(14, 14);
  const P = (base: string) => ramp(base);
  switch (id) {
    case "coin": disc(img, 7, 7, 5, 5, "#e8b838", 0.1); rect(img, 6, 4, 2, 6, hex("#a87a18")); break;
    case "key": disc(img, 4, 7, 3, 3, "#d8a838"); rect(img, 4, 7, 1, 1, hex("#6a4a18")); stroke(img, 7, 7, 13, 7, P("#d8a838"), 1); rect(img, 11, 8, 1, 2, hex("#b08830")); rect(img, 13, 8, 1, 2, hex("#b08830")); break;
    case "crate": box(img, 1, 4, 12, 9, P("#a8703e"), 0.6, 0.3); for (let x = 1; x < 13; x++) setPx(img, x, 8, hex("#6a4426")); disc(img, 5, 4, 2.4, 1.5, "#6a98b8"); disc(img, 9, 3.6, 2.4, 1.5, "#8ab0c8"); break;
    case "mark_ok": for (const [x, y] of [[2, 7], [3, 8], [4, 9], [5, 10], [6, 9], [7, 8], [8, 7], [9, 6], [10, 5], [11, 4]]) { rect(img, x!, y!, 2, 2, hex("#3aa85a")); } break;
    case "mark_no": for (let k = 2; k < 12; k++) { rect(img, k, k, 2, 2, hex("#d84a3a")); rect(img, 13 - k, k, 2, 2, hex("#d84a3a")); } break;
    case "triage_green": case "triage_yellow": case "triage_red": { const c = { triage_green: "#3aa85a", triage_yellow: "#e8c040", triage_red: "#d84a3a" }[id]; box(img, 2, 3, 10, 8, P(c), 0.65); rect(img, 3, 4, 2, 2, hex("#f8f4ec")); stroke(img, 2, 7, 0, 7, P("#d8d0c0"), 1); break; }
    case "towel": case "towels": box(img, 1, 5, 12, 7, P("#7ac0d8"), 0.7); for (let x = 1; x < 13; x++) setPx(img, x, 10, hex("#f0f8fa")); box(img, 3, 3, 10, 3, P("#9ad0e0"), 0.8); break;
    case "pillow": blob(img, 7, 8, 6.5, 3.6, P("#f0ece4"), (nx, ny) => 0.7 - ny * 0.4 - nx * 0.1); break;
    case "water": box(img, 5, 3, 4, 10, P("#a8d8f0"), 0.75); rect(img, 5, 2, 4, 1, hex("#3a7ac8")); rect(img, 5, 7, 4, 2, hex("#3a7ac8")); break;
    case "halal_meal": box(img, 1, 6, 12, 6, P("#e8dcc0"), 0.7); box(img, 1, 4, 12, 2, P("#3a9a6a"), 0.7); rect(img, 4, 8, 3, 2, hex("#f8f4ec")); rect(img, 8, 8, 3, 2, hex("#d8a040")); break;
    case "fan": disc(img, 7, 6, 5, 5, "#c8ccd2", 0.1); for (let a = 0; a < 3; a++) stroke(img, 7, 6, 7 + Math.cos(a * 2.1) * 4, 6 + Math.sin(a * 2.1) * 4, P("#6a8ab0"), 1); stroke(img, 7, 10, 7, 13, P("#8a8f96"), 1); rect(img, 4, 13, 7, 1, hex("#6a6f76")); break;
    case "map": box(img, 1, 3, 12, 9, P("#e8dcb0"), 0.7); stroke(img, 2, 9, 6, 5, P("#d84a3a"), 1); stroke(img, 6, 5, 11, 8, P("#d84a3a"), 1); rect(img, 4, 3, 1, 9, hex("#c0b088")); rect(img, 8, 3, 1, 9, hex("#c0b088")); break;
    case "open_window": box(img, 2, 1, 10, 12, P("#8a5a34"), 0.6); box(img, 3, 2, 8, 10, P("#a8dcf0"), 0.8); rect(img, 7, 2, 1, 10, hex("#8a5a34")); break;
    case "strip_bed": box(img, 1, 6, 12, 5, P("#d8d0c0"), 0.6); box(img, 4, 2, 8, 5, P("#f0ece4"), 0.75); rect(img, 1, 11, 1, 2, hex("#6a4426")); rect(img, 12, 11, 1, 2, hex("#6a4426")); break;
    case "sweep": stroke(img, 11, 1, 6, 9, P("#a8703e"), 1); for (let k = 0; k < 6; k++) stroke(img, 6, 9, 2 + k, 13, P("#d8b860"), 1); break;
    case "make_bed": box(img, 1, 6, 12, 5, P("#6a9ad0"), 0.65); box(img, 2, 4, 4, 2, P("#f0ece4"), 0.8); rect(img, 1, 11, 1, 2, hex("#6a4426")); rect(img, 12, 11, 1, 2, hex("#6a4426")); break;
    case "spot_sea": case "spot_reef": case "spot_deep": { const c = { spot_sea: "#4a9ac8", spot_reef: "#3ab0a8", spot_deep: "#2a4a8a" }[id]; box(img, 0, 2, 14, 11, P(c), 0.6); for (let x = 0; x < 14; x++) setPx(img, x, 4 + Math.round(Math.sin(x * 0.9)), hex("#e8f4f8")); if (id === "spot_reef") { disc(img, 4, 11, 2, 2, "#e8706a"); disc(img, 10, 11, 2, 1.6, "#f0a040"); } break; }
    case "rest_fluids": box(img, 4, 4, 6, 8, P("#f0f0ec"), 0.7); rect(img, 4, 5, 6, 3, hex("#a8d8f0")); rect(img, 10, 6, 2, 3, hex("#d8d0c0")); break;
    case "ors": box(img, 3, 2, 8, 10, P("#f0a040"), 0.7); rect(img, 4, 5, 6, 3, hex("#f8f4ec")); break;
    case "ice_wrap": box(img, 1, 5, 12, 4, P("#f0ece4"), 0.75); for (let x = 2; x < 13; x += 3) rect(img, x, 5, 1, 4, hex("#c8c0b0")); disc(img, 7, 3, 3, 2, "#a8d8f0"); break;
    case "calamine": box(img, 4, 4, 6, 9, P("#e8a0b0"), 0.7); rect(img, 5, 2, 4, 2, hex("#f0f0ec")); rect(img, 5, 7, 4, 2, hex("#f8f4ec")); break;
    case "refer": box(img, 2, 2, 10, 11, P("#e8dcc0"), 0.7); rect(img, 5, 1, 4, 2, hex("#8a8f96")); for (let y = 5; y < 12; y += 2) rect(img, 4, y, 6, 1, hex("#8a8070")); rect(img, 9, 9, 3, 3, hex("#3aa86a")); break;
    case "light_food": blob(img, 7, 9, 6, 3.4, P("#f0ece4"), (nx, ny) => (ny < -0.2 ? 0.95 : 0.6 - nx * 0.2)); disc(img, 7, 7.6, 4, 1.2, "#f4e6c0", 0.2); break;
    default: disc(img, 7, 7, 4, 4, "#c8c0b0");
  }
  selOutline(img, 0.5);
  return img;
}
/** Side-view songthaew for the driving strip (28×16), nose right. */
export function van(): RgbaImage {
  const img = createImage(28, 16);
  box(img, 1, 3, 18, 9, ramp("#c8423a"), 0.55);
  box(img, 18, 5, 8, 7, ramp("#c8423a"), 0.6);
  box(img, 20, 6, 5, 3, ramp("#9fd4e8"), 0.75);
  box(img, 1, 1, 18, 2, ramp("#e6d27a"), 0.65);
  for (let x = 3; x < 17; x += 4) box(img, x, 5, 3, 3, ramp("#5a1e1a"), 0.5);
  rect(img, 25, 9, 2, 1, hex("#ffe48a"));
  for (const cx of [6, 21]) disc(img, cx, 12.5, 2.6, 2.6, "#2a2a30", 0.1);
  selOutline(img, 0.55);
  return img;
}
export function stopSign(): RgbaImage {
  const img = createImage(10, 22);
  stroke(img, 5, 6, 5, 21, ramp("#8a8f96"), 1);
  disc(img, 5, 5, 4.5, 4.5, "#2f7ac8", 0.1);
  rect(img, 3, 4, 5, 2, hex("#f8f4ec"));
  selOutline(img, 0.5);
  return img;
}
export const LOOKS: Look[] = ["hijab", "kopiah", "elder", "kid", "auntie", "uncle", "student", "traveller"];
export const KINDS: JobKind[] = ["driver", "seller", "clinic", "teacher", "hotel", "fisher"];
export const ACCENT: Record<JobKind, string> = { driver: "#c8423a", seller: "#2f9e6e", clinic: "#3a8ac0", teacher: "#2f5a44", hotel: "#b08830", fisher: "#2a6a9a" };
export const PROPS = ["coin", "key", "crate", "mark_ok", "mark_no", "triage_green", "triage_yellow", "triage_red", "towel", "towels", "pillow", "water", "halal_meal", "fan", "map", "open_window", "strip_bed", "sweep", "make_bed", "spot_sea", "spot_reef", "spot_deep", "rest_fluids", "ors", "ice_wrap", "calamine", "refer", "light_food"];
