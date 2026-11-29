import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DriveTask, ShiftSession, TimingTask, autoplay, canStart, newCareer, rankOf, toMin, tr, validateDoc, type JobDoc } from "../src/shared/core.js";
import { buildAtlas } from "../src/lib/atlas.js";
import { knownRefs } from "../src/lib/export.js";

const doc = JSON.parse(readFileSync(new URL("../samples/jobs/three_towns.easyjob.json", import.meta.url), "utf8")) as JobDoc;
const clone = (): JobDoc => structuredClone(doc);
const KINDS = ["driver", "seller", "clinic", "teacher", "hotel", "fisher"];

describe("document", () => {
  it("sample validates with no errors and no missing Malay", () => {
    const issues = validateDoc(doc);
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
    expect(issues.filter((i) => i.message.includes("Malay"))).toEqual([]);
  });
  it("has all six job kinds", () => expect(new Set(doc.jobs.map((j) => j.kind))).toEqual(new Set(KINDS)));
  it("halal shop may not stock a non-halal item", async () => {
    const d = clone();
    const s = d.jobs.find((j) => j.kind === "seller")!.cfg as { stock: { item: string; halal?: boolean }[] };
    s.stock.push({ item: "heng_thai_tea", name: { th: "ชาเย็น", en: "Iced tea", ms: "Teh ais" }, cost: 5, price: 20, n: 1 } as never);
    const known = { items: new Map([["heng_thai_tea", ["chinese_thai", "!halal"]], ...s.stock.slice(0, -1).map((x) => [x.item, ["halal"]] as [string, string[]])]) };
    expect(validateDoc(d, known).some((i) => i.level === "error" && i.message.includes("halal shop"))).toBe(true);
  });
  it("content rules reject temple / monk / scripture text and need Thai script for Thai names", () => {
    const d = clone();
    d.jobs[0]!.blurb.th = "ไปวัดหาหลวงพ่อ";
    d.jobs[1]!.name.th = "Seller";
    const e = validateDoc(d).filter((i) => i.level === "error").map((i) => i.message).join("\n");
    expect(e).toMatch(/content rule/);
    expect(e).toMatch(/Thai script/);
  });
  it("cross-checks Easy Activity routes / stops / boats and Easy NPC ids", async () => {
    const d = clone();
    (d.jobs[0]!.cfg as { route: string }).route = "bus_99";
    const known = { routes: new Map([["songthaew_1", ["st_bnd", "st_kb", "st_tsh"]]]), stops: new Set(["st_bnd", "pier_kb"]), boats: new Set(["sea_trip"]), npcs: new Set(["fatimah"]) };
    const issues = validateDoc(d, known);
    expect(issues.some((i) => i.message.includes("unknown Easy Activity route bus_99"))).toBe(true);
    expect(issues.some((i) => i.message.includes("not an Easy NPC id"))).toBe(true);
    expect((await knownRefs({})).rooms!.has("hospital")).toBe(true);
  });
});

describe("career", () => {
  const j = doc.jobs.find((x) => x.kind === "clinic")!;
  it("ranks climb with xp", () => {
    expect(rankOf(j, 0).index).toBe(0);
    expect(rankOf(j, j.ranks[1]!.xp).index).toBe(1);
    expect(rankOf(j, 99999).next).toBeNull();
  });
  it("shift windows follow the game clock, weekdays and once a day", () => {
    const t = doc.jobs.find((x) => x.kind === "teacher")!;
    expect(canStart(j, toMin("09:00"), 1).ok).toBe(true);
    const c = canStart(j, toMin("05:00"), 1);
    expect(c.ok).toBe(false); expect(c.opensAt).toBe(j.shift.start); expect(c.wait).toBe(180);
    expect(canStart(t, toMin("09:00"), 1, undefined, 0).ok).toBe(false);
    const career = newCareer(); career.lastDay[j.id] = 4;
    expect(canStart(j, toMin("09:00"), 4, career).ok).toBe(false);
    expect(tr(c.reason, "ms")).toMatch(/Syif/);
  });
});

describe("shifts", () => {
  for (const kind of KINDS) it(`${kind}: a skilled player finishes a shift, earns wage + xp`, () => {
    const j = doc.jobs.find((x) => x.kind === kind)!;
    const career = newCareer();
    const s = new ShiftSession(doc, j.id, { minute: toMin(j.shift.start) + 10, day: 3, seed: 5, career });
    const p = autoplay(s, 1, 9);
    expect(p.tasks).toBeGreaterThanOrEqual(3);
    expect(p.avg).toBeGreaterThan(0.7);
    expect(p.total).toBeGreaterThan(0);
    expect(p.xp).toBeGreaterThan(0);
    expect(career.xp[j.id]).toBe(p.xp);
    expect(career.lastDay[j.id]).toBe(3);
  });
  it("skill matters: a careless player earns less", () => {
    for (const kind of ["clinic", "hotel", "teacher"]) {
      const j = doc.jobs.find((x) => x.kind === kind)!;
      const good = autoplay(new ShiftSession(doc, j.id, { minute: toMin(j.shift.start), day: 1, seed: 2 }), 1, 1);
      const bad = autoplay(new ShiftSession(doc, j.id, { minute: toMin(j.shift.start), day: 1, seed: 2 }), 0, 1);
      expect(good.total).toBeGreaterThan(bad.total);
    }
  });
  it("repeated shifts promote the worker", () => {
    const career = newCareer();
    const j = doc.jobs.find((x) => x.kind === "driver")!;
    let up = false;
    for (let d = 1; d <= 12; d++) up = autoplay(new ShiftSession(doc, j.id, { minute: toMin("07:00"), day: d, seed: d, career }), 1, d).rankUp || up;
    expect(up).toBe(true);
    expect(rankOf(j, career.xp[j.id]!).index).toBeGreaterThan(0);
  });
  it("same seed → same shift", () => {
    const a = autoplay(new ShiftSession(doc, "stall_seller", { minute: 480, day: 2, seed: 4 }), 0.6, 3);
    const b = autoplay(new ShiftSession(doc, "stall_seller", { minute: 480, day: 2, seed: 4 }), 0.6, 3);
    expect(a).toEqual(b);
  });
  it("driver: stopping on the mark scores, overshooting does not", () => {
    const s = new ShiftSession(doc, "songthaew_driver", { minute: 420, day: 1, seed: 1 });
    const t = s.next() as DriveTask;
    expect(t.mode).toBe("drive");
    for (let k = 0; k < 400 && t.mode === "drive"; k++) t.update(1 / 30, { hold: true });
    expect(t.mode).toBe("choice");
    expect(t.scores[0]).toBeLessThan(0.5);
  });
  it("fisher: hauls fill the hold and selling pays the takings", () => {
    const s = new ShiftSession(doc, "fisher", { minute: 360, day: 1, seed: 8 });
    s.next()!.choose(1);
    const h = s.next() as TimingTask;
    expect(h).toBeInstanceOf(TimingTask);
    const c = (h.zone[0] + h.zone[1]) / 2;
    for (let k = 0; k < 600 && !h.done; k++) h.update(1 / 30, { press: Math.abs(h.x - c) < 0.02 });
    expect(s.hold.length).toBeGreaterThan(0);
    const p = autoplay(s, 1, 2);
    expect(p.sales).toBeGreaterThan(0);
  });
  it("seller: shoppers are villagers, stock goes down and sold-out items get restocked", () => {
    const s = new ShiftSession(doc, "stall_seller", { minute: 480, day: 1, seed: 3 });
    const before = Object.values(s.stock).reduce((a, b) => a + b, 0);
    autoplay(s, 1, 1);
    expect(Object.values(s.stock).reduce((a, b) => a + b, 0)).not.toBe(before);
    expect(s.done.every((t) => !t.customer || doc.customers.some((c) => c.id === t.customer!.id))).toBe(true);
  });
  it("timeouts count as a poor answer", () => {
    const s = new ShiftSession(doc, "clinic_nurse", { minute: 600, day: 1, seed: 1 });
    const t = s.next()!;
    t.update(t.limit + 1);
    expect(t.stage).toBe(1);
    expect(t.scores[0]).toBeLessThan(0.2);
  });
});

describe("art", () => {
  it("atlas has boards, icons, busts, ranks and props", () => {
    const a = buildAtlas();
    for (const k of KINDS) { expect(a.frames[`board_${k}`]).toBeTruthy(); expect(a.frames[`icon_${k}`]).toBeTruthy(); }
    for (const f of ["bust_hijab", "bust_kid", "rank_3", "van", "stop_sign", "towel", "triage_red", "spot_reef"]) expect(a.frames[f]).toBeTruthy();
    let opaque = 0;
    for (let i = 3; i < a.image.data.length; i += 4) if (a.image.data[i]) opaque++;
    expect(opaque).toBeGreaterThan(5000);
  });
});

describe("people on stage", () => {
  it("every task names who is shown as a full character: customers, riders, pupils; workers alone otherwise", () => {
    const seen: Record<string, number> = {};
    for (const j of doc.jobs) {
      const s = new ShiftSession(doc, j.id, { minute: toMin(j.shift.start) + 5, day: 1, seed: 3 });
      for (let n = 0; n < s.total + 2; n++) {
        const t = s.next(); if (!t) break;
        const who = t.who();
        expect(who.length).toBeLessThanOrEqual(3);
        for (const c of who) expect(doc.customers.some((x) => x.id === c.id)).toBe(true);
        seen[`${j.kind}:${who.length > 0 ? "people" : "worker"}`] = (seen[`${j.kind}:${who.length > 0 ? "people" : "worker"}`] ?? 0) + 1;
        while (!t.done) { if (t.mode === "choice") t.choose(t.best()); else t.update(5, { hold: true, press: true }); }
      }
    }
    for (const k of ["driver", "seller", "clinic", "teacher", "hotel", "fisher"]) expect(Object.keys(seen).some((x) => x.startsWith(k + ":"))).toBe(true);
    expect(seen["teacher:people"]).toBeGreaterThan(0);
  });
  it("lessons show the pupils, grading the pupil whose sheet it is", () => {
    const j = doc.jobs.find((x) => x.kind === "teacher")!;
    const s = new ShiftSession(doc, j.id, { minute: toMin(j.shift.start) + 5, day: 1, seed: 9 });
    const kinds = new Set<string>();
    for (let n = 0; n < s.total; n++) {
      const t = s.next(); if (!t) break;
      const w = t.who().map((c) => c.id);
      if (t.group && t.byStage) expect(w).toHaveLength(1);
      else if (t.group) expect(w.every((id) => ["adam", "aisyah"].includes(id))).toBe(true);
      kinds.add(t.byStage ? "grade" : "lesson");
      while (!t.done) t.mode === "choice" ? t.choose(t.best()) : t.update(5, { hold: true, press: true });
    }
    expect(kinds.size).toBeGreaterThan(0);
  });
});
