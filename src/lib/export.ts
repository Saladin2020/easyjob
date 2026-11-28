/** Load docs, gather cross-tool references (Easy Items / NPC / Activity / Interior), write the Pixi export folder. */
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { JobDoc } from "../shared/types.js";
import type { Known } from "../shared/validate.js";
import { buildAtlas } from "./atlas.js";
import { writePng } from "./png.js";
import { createImage, stamp } from "./raster.js";

export const HOME = process.env.EASYJOB_HOME?.trim() || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SAMPLE = path.join(HOME, "samples", "jobs", "three_towns.easyjob.json");
const readJson = async (f: string) => JSON.parse(await readFile(f, "utf8"));
export async function loadDoc(file = SAMPLE): Promise<JobDoc> { return (await readJson(file)) as JobDoc; }

/** Easy Interior room types the suite ships (used when no --rooms file is given). */
export const ROOM_TYPES = ["grocery", "noodle", "roti", "cafe", "gold", "clothes", "stationery", "house_thai", "house_modern", "house_teal", "house_kampung", "house_chinese", "hospital", "police", "post", "bank", "district", "office", "rental", "hotel", "hotel_room", "school", "university"];
export interface RefOpts { items?: string; npc?: string; activity?: string; rooms?: string }
/** Build the reference sets: --items folder of *.easyitems.json, --npc *.easynpc.json, --activity *.easyactivity.json, --rooms building-interiors.json. */
export async function knownRefs(o: RefOpts): Promise<Known> {
  const k: Known = {};
  if (o.items) {
    k.items = new Map();
    const files = existsSync(o.items) && o.items.endsWith(".json") ? [o.items] : (await readdir(o.items).catch(() => [] as string[])).filter((f) => f.endsWith(".easyitems.json")).map((f) => path.join(o.items!, f));
    for (const f of files) { const d = await readJson(f); for (const it of d.items ?? d.db?.items ?? []) k.items.set(it.id, [...(it.tags ?? []), ...(it.halal === false ? ["!halal"] : [])]); }
  }
  if (o.npc) { const d = await readJson(o.npc); k.npcs = new Set((d.npcs ?? []).map((n: { id: string }) => n.id)); }
  if (o.activity) {
    const d = await readJson(o.activity);
    k.routes = new Map((d.routes ?? []).map((r: { id: string; stops: string[] }) => [r.id, r.stops]));
    k.stops = new Set((d.stops ?? []).map((s: { id: string }) => s.id));
    k.boats = new Set((d.boats ?? []).map((b: { id: string }) => b.id));
  }
  k.rooms = new Set(ROOM_TYPES);
  if (o.rooms) { const d = await readJson(o.rooms); for (const b of d.buildings ?? []) if (b.type) k.rooms.add(b.type); }
  return k;
}
export async function exportPixi(doc: JobDoc, out: string): Promise<string[]> {
  await mkdir(out, { recursive: true });
  const a = buildAtlas();
  const files = ["atlas.png", "atlas.json", `${doc.id}.easyjob.json`, "easyjob-core.js", "easyjob-pixi.js"];
  await writePng(path.join(out, "atlas.png"), a.image);
  await writeFile(path.join(out, "atlas.json"), JSON.stringify({ format: "easyjob-atlas/1", image: "atlas.png", frames: a.frames }, null, 1));
  await writeFile(path.join(out, `${doc.id}.easyjob.json`), JSON.stringify(doc, null, 1));
  for (const f of ["easyjob-core.js", "easyjob-pixi.js"]) await copyFile(path.join(HOME, "runtime", "pixi", f), path.join(out, f));
  return files;
}
/** Contact sheet of the atlas on a warm backdrop, scaled for review. */
export async function renderSheet(out: string, scale = 3): Promise<void> {
  const a = buildAtlas();
  const bg = createImage(a.image.width, a.image.height);
  for (let i = 0; i < bg.data.length; i += 4) { bg.data[i] = 214; bg.data[i + 1] = 200; bg.data[i + 2] = 170; bg.data[i + 3] = 255; }
  stamp(bg, a.image, 0, 0);
  const big = createImage(bg.width * scale, bg.height * scale);
  stamp(big, bg, 0, 0, scale);
  await writePng(out, big);
}
const samplesDir = () => path.join(HOME, "samples", "jobs");
/** `init`: create a workspace with jobs/ (sample documents, existing files kept) and exports/. */
export async function initWorkspace(ws: string): Promise<string[]> {
  const out = path.join(ws, "jobs");
  await mkdir(out, { recursive: true });
  await mkdir(path.join(ws, "exports"), { recursive: true });
  const written: string[] = [];
  for (const f of await readdir(samplesDir())) {
    if (!f.endsWith(".easyjob.json")) continue;
    const dst = path.join(out, f);
    if (existsSync(dst)) continue;
    await copyFile(path.join(samplesDir(), f), dst);
    written.push(path.relative(ws, dst));
  }
  return written;
}
