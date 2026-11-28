/** Pack every Easy Job sprite into one atlas (PNG + frame map for Pixi). */
import { ACCENT, KINDS, LOOKS, PROPS, bust, jobBoard, jobIcon, prop, rankBadge, stopSign, van } from "./art.js";
import { type RgbaImage, createImage, stamp } from "./raster.js";

export interface Frame { x: number; y: number; w: number; h: number }
export interface Atlas { image: RgbaImage; frames: Record<string, Frame> }
export function sprites(): Array<[string, RgbaImage]> {
  const out: Array<[string, RgbaImage]> = [];
  for (const k of KINDS) out.push([`board_${k}`, jobBoard(k, ACCENT[k])], [`icon_${k}`, jobIcon(k)]);
  LOOKS.forEach((l, i) => out.push([`bust_${l}`, bust(l, i)]));
  for (let i = 0; i < 4; i++) out.push([`rank_${i}`, rankBadge(i)]);
  for (const p of PROPS) out.push([p, prop(p)]);
  out.push(["van", van()], ["stop_sign", stopSign()]);
  return out;
}
export function buildAtlas(width = 256): Atlas {
  const list = sprites();
  const frames: Record<string, Frame> = {};
  let x = 0, y = 0, rowH = 0;
  for (const [id, img] of list) {
    if (x + img.width > width) { x = 0; y += rowH + 1; rowH = 0; }
    frames[id] = { x, y, w: img.width, h: img.height };
    x += img.width + 1; rowH = Math.max(rowH, img.height);
  }
  const image = createImage(width, y + rowH);
  for (const [id, img] of list) stamp(image, img, frames[id]!.x, frames[id]!.y);
  return { image, frames };
}
