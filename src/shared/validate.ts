/** Check an easyjob/1 document: ids, names, ranks, shifts, references to Easy Items / NPC / Activity / Interior, content rules. */
import type { JobDoc, Name } from "./types.js";
import { toMin } from "./rng.js";

export interface Issue { path: string; message: string; level: "error" | "warning" }
export interface Known { items?: Map<string, string[]>; npcs?: Set<string>; routes?: Map<string, string[]>; stops?: Set<string>; boats?: Set<string>; rooms?: Set<string> }
/** Words this suite keeps out of game content (no religious figures / quests / scripture props). */
export const BANNED = [/พระสงฆ์|หลวงพ่อ|หลวงพี่|บิณฑบาต|(?<![หก])วัด(?!ถุ|ผล|ไข้|ตัว|ความ|อุณหภูมิ|ระยะ)|ศาลพระภูมิ|หิ้งพระ|แท่นบูชา|อัลกุรอาน|กุรอาน/u, /\b(monk|temple|shrine|altar|quran|koran|scripture|prophet)\b/i];
/** Same rule as Easy Items: a halal shop may not stock pork, alcohol or items marked `halal: false` (tag "!halal"). */
export const notHalal = (tags?: string[]) => Boolean(tags?.some((t) => t === "!halal" || t === "pork" || t === "alcohol"));
const KINDS = ["driver", "seller", "clinic", "teacher", "hotel", "fisher"];
export function validateDoc(doc: JobDoc, known: Known = {}): Issue[] {
  const out: Issue[] = [];
  const err = (path: string, message: string) => out.push({ path, message, level: "error" });
  const warn = (path: string, message: string) => out.push({ path, message, level: "warning" });
  if (doc.format !== "easyjob/1") err("format", "must be easyjob/1");
  const name = (p: string, n?: Name, thai = false) => {
    if (!n?.th || !n?.en) { err(p, "name needs th and en"); return; }
    if (!n.ms) warn(p, "no Malay (ms) text");
    if (thai && !/[\u0E00-\u0E7F]/.test(n.th)) err(p, "th text has no Thai script");
    for (const s of [n.th, n.en, n.ms ?? ""]) for (const b of BANNED) if (b.test(s)) err(p, `content rule: "${s}" (no religious figures, temples, shrines or scripture)`);
  };
  const walk = (p: string, v: unknown): void => {
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    if (typeof o.th === "string" && typeof o.en === "string") { name(p, o as unknown as Name); return; }
    for (const [k, x] of Object.entries(o)) walk(Array.isArray(v) ? `${p}[${k}]` : `${p}.${k}`, x);
  };
  name("name", doc.name, true);
  const cids = new Set<string>();
  doc.customers.forEach((c, i) => {
    if (cids.has(c.id)) err(`customers[${i}]`, `duplicate customer ${c.id}`);
    cids.add(c.id);
    name(`customers[${i}].name`, c.name, true);
    if (known.npcs && !known.npcs.has(c.id)) warn(`customers[${i}].id`, `not an Easy NPC id: ${c.id}`);
  });
  if (!doc.customers.length) err("customers", "needs at least one customer");
  const ids = new Set<string>();
  const item = (p: string, id: string) => { if (known.items && !known.items.has(id)) err(p, `unknown Easy Items id ${id}`); };
  doc.jobs.forEach((j, i) => {
    const p = `jobs[${i}]`;
    if (ids.has(j.id)) err(p, `duplicate job ${j.id}`);
    ids.add(j.id);
    if (!KINDS.includes(j.kind)) err(`${p}.kind`, `kind ⊂ ${KINDS.join(", ")}`);
    if (j.cfg.kind !== j.kind) err(`${p}.cfg.kind`, `cfg.kind ${j.cfg.kind} ≠ ${j.kind}`);
    walk(p, j);
    name(`${p}.name`, j.name, true); name(`${p}.blurb`, j.blurb, true);
    const s = j.shift;
    if (!/^\d\d:\d\d$/.test(s.start) || !/^\d\d:\d\d$/.test(s.end)) err(`${p}.shift`, "start / end are HH:MM");
    else if (toMin(s.end) - toMin(s.start) < s.taskMinutes * Math.min(2, s.tasks)) err(`${p}.shift`, "shift too short for its tasks");
    if (!(s.tasks >= 1) || !(s.taskMinutes >= 1)) err(`${p}.shift`, "tasks ≥ 1, taskMinutes ≥ 1");
    if (!j.ranks.length || j.ranks[0]!.xp !== 0) err(`${p}.ranks`, "first rank starts at 0 xp");
    j.ranks.forEach((r, k) => { if (k && (r.xp <= j.ranks[k - 1]!.xp || r.pay < j.ranks[k - 1]!.pay)) err(`${p}.ranks[${k}]`, "xp and pay must rise"); });
    if (j.wage.base < 0 || j.wage.perTask < 0 || j.wage.xp <= 0) err(`${p}.wage`, "base, perTask ≥ 0; xp > 0");
    const pl = j.place;
    if (pl.kind === "room" && known.rooms && !known.rooms.has(pl.id)) err(`${p}.place`, `unknown Easy Interior room type ${pl.id}`);
    if (pl.kind === "stop" && known.stops && !known.stops.has(pl.id)) err(`${p}.place`, `unknown Easy Activity stop ${pl.id}`);
    if (pl.kind === "pier" && known.stops && !known.stops.has(pl.id)) err(`${p}.place`, `unknown Easy Activity pier ${pl.id}`);
    const c = j.cfg;
    if (c.kind === "driver") {
      const r = known.routes?.get(c.route);
      if (known.routes && !r) err(`${p}.cfg.route`, `unknown Easy Activity route ${c.route}`);
      if (c.stops.length < 2) err(`${p}.cfg.stops`, "a route needs 2+ stops");
      if (r) c.stops.forEach((st, k) => { if (!r.includes(st.id)) err(`${p}.cfg.stops[${k}]`, `${st.id} is not on ${c.route}`); });
    }
    if (c.kind === "seller") {
      if (!c.stock.length) err(`${p}.cfg.stock`, "empty stock");
      c.stock.forEach((st, k) => {
        item(`${p}.cfg.stock[${k}]`, st.item);
        const tags = known.items?.get(st.item);
        const halal = tags ? !notHalal(tags) : st.halal === true;
        if (c.halal && !halal) err(`${p}.cfg.stock[${k}]`, `halal shop stocks ${st.item}, which is not marked halal`);
        if (st.price < st.cost) warn(`${p}.cfg.stock[${k}]`, "sells below cost");
      });
      if (!c.prices.includes(1)) err(`${p}.cfg.prices`, "include 1 (list price)");
    }
    if (c.kind === "clinic") {
      const dx = new Set(c.dx.map((d) => d.id)), care = new Set(c.care.map((d) => d.id));
      if (c.dx.length < 3 || c.care.length < 3) err(`${p}.cfg`, "3+ diagnoses and care options");
      c.cases.forEach((k, n) => { if (!dx.has(k.dx)) err(`${p}.cfg.cases[${n}].dx`, `unknown dx ${k.dx}`); if (!care.has(k.care)) err(`${p}.cfg.cases[${n}].care`, `unknown care ${k.care}`); });
    }
    if (c.kind === "teacher") (c.pupils ?? []).forEach((id, n) => { if (!cids.has(id)) err(`${p}.cfg.pupils[${n}]`, `unknown customer ${id}`); });
    if (c.kind === "teacher") c.subjects.forEach((sub, n) => { if (sub.questions.length < 3) err(`${p}.cfg.subjects[${n}]`, "3+ questions"); sub.questions.forEach((q, m) => { if (q.wrong.length < 2) err(`${p}.cfg.subjects[${n}].questions[${m}]`, "2+ wrong answers"); }); });
    if (c.kind === "hotel") {
      const am = new Set(c.amenities.map((a) => a.id));
      c.requests.forEach((q, n) => { if (!am.has(q.need)) err(`${p}.cfg.requests[${n}]`, `unknown amenity ${q.need}`); });
      if (c.rooms.length < 3 || c.clean.length < 3 || c.amenities.length < 3) err(`${p}.cfg`, "3+ rooms, cleaning steps and amenities");
    }
    if (c.kind === "fisher") {
      if (known.boats && !known.boats.has(c.trip)) err(`${p}.cfg.trip`, `unknown Easy Activity boat trip ${c.trip}`);
      c.fish.forEach((f, n) => { item(`${p}.cfg.fish[${n}]`, f.item); const tags = known.items?.get(f.item); if (notHalal(tags)) err(`${p}.cfg.fish[${n}]`, `${f.item} is not halal`); });
    }
  });
  return out;
}
