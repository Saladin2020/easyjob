/** Careers, ranks, shift windows on the game clock and the shift session that deals tasks and pays out. */
import type { Career, Customer, JobDef, JobDoc, Name, Weather } from "./types.js";
import { hhmm, mulberry32, seedOf, toMin } from "./rng.js";
import { type Catch, DriveTask, type Input, N, type Rng, Task, TimingTask, clinicTask, gradingTask, haulFish, hotelTask, lessonTask, pickOne, sellTask, sellerTask, spotTask } from "./tasks.js";

export const newCareer = (): Career => ({ xp: {}, shifts: {}, earned: 0, lastDay: {} });
export function job(doc: JobDoc, id: string): JobDef {
  const j = doc.jobs.find((x) => x.id === id);
  if (!j) throw new Error(`unknown job ${id}`);
  return j;
}
export function rankOf(j: JobDef, xp: number) {
  let i = 0;
  j.ranks.forEach((r, k) => { if (xp >= r.xp) i = k; });
  const next = j.ranks[i + 1];
  return { index: i, rank: j.ranks[i]!, next: next ?? null, toNext: next ? next.xp - xp : 0, progress: next ? (xp - j.ranks[i]!.xp) / (next.xp - j.ranks[i]!.xp) : 1 };
}
/** Can this job start now? Opens at shift start, last start one task before the end; once per game day. */
export function canStart(j: JobDef, minute: number, day: number, career?: Career, weekday?: number): { ok: boolean; reason?: Name; opensAt?: string; wait?: number } {
  const s = toMin(j.shift.start), e = toMin(j.shift.end), m = ((minute % 1440) + 1440) % 1440;
  if (career && career.lastDay[j.id] === day) return { ok: false, reason: N("วันนี้ทำกะนี้แล้ว พรุ่งนี้มาใหม่", "Done this shift today, come back tomorrow", "Syif hari ini sudah selesai, datang esok") };
  if (weekday != null && j.shift.days && !j.shift.days.includes(weekday)) return { ok: false, reason: N("วันนี้งานนี้หยุด", "Closed today", "Tutup hari ini") };
  const inWin = s <= e ? m >= s && m <= e - j.shift.taskMinutes : m >= s || m <= e - j.shift.taskMinutes;
  if (inWin) return { ok: true };
  const wait = (s - m + 1440) % 1440;
  return { ok: false, reason: N(`เข้ากะ ${j.shift.start} น.`, `Shift starts ${j.shift.start}`, `Syif bermula ${j.shift.start}`), opensAt: j.shift.start, wait };
}

export interface ShiftCtx { minute: number; day: number; seed: number; weather?: Weather; career?: Career; town?: string; /** fish the player already carries (fisher sells them too) */ carried?: { item: string; n: number }[] }
export interface Payout { job: string; tasks: number; avg: number; base: number; bonus: number; tips: number; sales: number; total: number; xp: number; rankBefore: string; rankAfter: string; rankUp: boolean; items: { item: string; n: number }[]; minutes: number; endsAt: string }

export class ShiftSession {
  readonly job: JobDef;
  readonly r: Rng;
  minute: number;
  current: Task | null = null;
  done: Task[] = [];
  stock: Record<string, number> = {};
  hold: Catch[] = [];
  spot: { id: string; kind: string } | null = null;
  legs = 0;
  finished = false;
  payout: Payout | null = null;
  private plan: string[];
  constructor(public doc: JobDoc, jobId: string, public ctx: ShiftCtx) {
    this.job = job(doc, jobId);
    this.r = mulberry32(seedOf("shift", jobId, ctx.day, ctx.seed));
    this.minute = ctx.minute;
    const cfg = this.job.cfg;
    if (cfg.kind === "seller") for (const s of cfg.stock) this.stock[s.item] = s.n;
    if (cfg.kind === "fisher") for (const c of ctx.carried ?? []) { const f = cfg.fish.find((x) => x.item === c.item); if (f) for (let k = 0; k < Math.min(c.n, 2); k++) this.hold.push({ item: f.item, name: f.name, price: f.price, at: ctx.minute - 60 }); }
    this.plan = this.makePlan();
  }
  /** Fixed per-kind order of task types for one shift. */
  private makePlan(): string[] {
    const n = this.job.shift.tasks, k = this.job.cfg.kind;
    if (k === "driver") return Array.from({ length: Math.min(n, this.job.cfg.stops.length * 2 - 2) }, () => "leg");
    if (k === "teacher") return Array.from({ length: n }, (_, i) => (i % 2 ? "grade" : "lesson"));
    if (k === "hotel") return Array.from({ length: n }, (_, i) => ["checkin", "clean", "request"][i % 3]!);
    if (k === "fisher") return ["spot", "haul", "haul", ...Array.from({ length: Math.max(1, n - 3) }, () => "sell")];
    return Array.from({ length: n }, () => "serve");
  }
  get total(): number { return this.plan.length; }
  get index(): number { return this.done.length; }
  private customers(): Customer[] {
    const all = this.doc.customers.filter((c) => !this.ctx.town || !c.town || c.town === this.ctx.town);
    return all.length ? all : this.doc.customers;
  }
  private customer(): Customer { return pickOne(this.customers(), this.r); }
  /** Deal the next task (or null when the shift is over). */
  next(): Task | null {
    if (this.finished) return null;
    if (this.current && !this.current.done) return this.current;
    if (this.current) this.close(this.current);
    const end = toMin(this.job.shift.end);
    const kind = this.plan[this.index];
    if (!kind || (this.index > 0 && this.minute > end + (toMin(this.job.shift.start) > end ? 1440 : 0))) { this.finish(); return null; }
    const id = `${this.job.id}#${this.index + 1}`;
    const cfg = this.job.cfg;
    let t: Task | null = null;
    if (cfg.kind === "driver") {
      const order = [...cfg.stops, ...cfg.stops.slice(0, -1).reverse()];
      const a = order[this.legs % (order.length - 1)]!, b = order[(this.legs % (order.length - 1)) + 1]!;
      const n = cfg.board[0] + Math.floor(this.r() * (cfg.board[1] - cfg.board[0] + 1));
      t = new DriveTask(id, cfg, a.name, b.name, Array.from({ length: Math.max(1, n) }, () => this.customer()), this.r);
      this.legs++;
    } else if (cfg.kind === "seller") {
      const pool = cfg.halal ? this.customers() : this.customers();
      t = sellerTask(id, cfg, this.stock, pickOne(pool, this.r), this.r);
    } else if (cfg.kind === "clinic") t = clinicTask(id, cfg, this.customer(), this.r);
    else if (cfg.kind === "teacher") {
      const kids = this.doc.customers.filter((c) => (cfg.pupils ? cfg.pupils.includes(c.id) : c.look === "kid" || c.look === "student"));
      t = kind === "lesson" ? lessonTask(id, cfg, this.r, kids) : gradingTask(id, cfg, kids.length ? kids : this.doc.customers, this.r);
    } else if (cfg.kind === "hotel") t = hotelTask(id, cfg, this.customer(), this.r, kind as "checkin" | "clean" | "request");
    else if (cfg.kind === "fisher") {
      const night = this.minute % 1440 >= 1140 || this.minute % 1440 < 300;
      if (kind === "spot") t = spotTask(id, cfg, night, this.r, (sid) => { this.spot = { id: sid, kind: cfg.spots.find((s) => s.id === sid)!.kind }; });
      else if (kind === "haul") {
        const sp = this.spot ?? { id: cfg.spots[0]!.id, kind: cfg.spots[0]!.kind };
        const tt: TimingTask = new TimingTask(id, N("ลากอวน", "Haul the net", "Tarik pukat"), N("กด E ตอนเข็มอยู่ในช่องเขียว", "Press E when the needle is in the green", "Tekan E bila jarum di zon hijau"), this.r, (q) => {
          for (const f of haulFish(cfg, sp.kind, night, q, this.r)) { this.hold.push({ ...f, at: this.minute }); tt.gain.items.push({ item: f.item, n: 1 }); }
        }, 0.8 + this.index * 0.15);
        t = tt;
      } else {
        const fish = this.hold.shift();
        if (!fish) { this.plan.splice(this.index); this.finish(); return null; }
        const buyer = this.customer();
        const st: Task = sellTask(id, cfg, fish, buyer, this.minute + 60, this.r, (p) => { st.gain.sales += p; });
        t = st;
      }
    }
    this.current = t;
    return t;
  }
  /** Drive the current task. Returns the task (done or not). */
  update(dt: number, inp: Input = {}): Task | null { const t = this.next(); t?.update(dt, inp); return t; }
  private close(t: Task) {
    this.done.push(t);
    this.minute += this.job.shift.taskMinutes;
    this.current = null;
  }
  /** Quit early: pay for what was done. */
  finish(): Payout {
    if (this.payout) return this.payout;
    if (this.current?.done) this.close(this.current);
    this.current = null;
    this.finished = true;
    const j = this.job, w = j.wage, career = this.ctx.career;
    const xp0 = career?.xp[j.id] ?? 0;
    const before = rankOf(j, xp0);
    const scores = this.done.map((t) => t.score);
    const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    const share = Math.min(1, this.done.length / Math.max(1, this.total));
    const base = Math.round(w.base * share * before.rank.pay);
    const bonus = Math.round(scores.reduce((a, s) => a + s * w.perTask, 0) * before.rank.pay);
    const tips = scores.filter((s) => s >= 0.8).reduce((a) => a + Math.round(w.tip * (0.5 + this.r() * 0.5)), 0);
    const sales = this.done.reduce((a, t) => a + t.gain.sales, 0);
    // drivers hand fares to the depot, sellers keep a 10 % cut, fishers keep the takings
    const kept = j.cfg.kind === "fisher" ? sales : j.cfg.kind === "seller" ? Math.round(Math.max(0, sales) * 0.1) : 0;
    const xp = Math.round(scores.reduce((a, s) => a + s * w.xp, 0));
    const after = rankOf(j, xp0 + xp);
    const items: { item: string; n: number }[] = [];
    // unsold catch goes home with the fisher
    for (const c of this.hold) { const it = items.find((x) => x.item === c.item); if (it) it.n++; else items.push({ item: c.item, n: 1 }); }
    if (career) { career.xp[j.id] = xp0 + xp; career.shifts[j.id] = (career.shifts[j.id] ?? 0) + 1; career.lastDay[j.id] = this.ctx.day; }
    const total = base + bonus + tips + kept;
    if (career) career.earned += total;
    this.payout = { job: j.id, tasks: this.done.length, avg: Math.round(avg * 100) / 100, base, bonus, tips, sales: kept, total, xp, rankBefore: before.rank.id, rankAfter: after.rank.id, rankUp: after.index > before.index, items, minutes: this.minute - this.ctx.minute, endsAt: hhmm(this.minute) };
    return this.payout;
  }
}

/** Steady autoplayer: answers the best option, drives / hauls with a fixed policy. `skill` 0…1 mixes in mistakes. */
export function autoplay(s: ShiftSession, skill = 1, seed = 7): Payout {
  const r = mulberry32(seed);
  for (let guard = 0; guard < 4000 && !s.finished; guard++) {
    const t = s.next();
    if (!t) break;
    if (t instanceof DriveTask && t.mode === "drive") {
      for (let k = 0; k < 2000 && t.mode === "drive"; k++) {
        const dist = t.L - t.pos, brake = (t.v * t.v) / (2 * 85);
        t.update(1 / 30, { hold: dist - brake > 2 + (1 - skill) * 30 * r() });
      }
      continue;
    }
    if (t instanceof TimingTask) {
      const c = (t.zone[0] + t.zone[1]) / 2;
      for (let k = 0; k < 600 && !t.done; k++) t.update(1 / 30, { press: Math.abs(t.x - c) < 0.03 + (1 - skill) * 0.4 * r() });
      continue;
    }
    const b = t.best();
    const i = r() < skill ? b : Math.floor(r() * (t.step?.options.length ?? 1));
    t.choose(i);
  }
  return s.finish();
}
