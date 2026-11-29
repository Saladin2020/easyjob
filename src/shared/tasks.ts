/** Per-job task minigames. Every task is engine-free: `step(dt, input)` for time, `choose(i)` for answers. */
import type { ClinicCfg, Customer, DriverCfg, FisherCfg, HotelCfg, Name, SellerCfg, TeacherCfg } from "./types.js";

export interface Option { label: Name; icon?: string }
export interface Outcome { ok: boolean; score: number; msg: Name }
export interface Input { hold?: boolean; press?: boolean }
/** One question inside a task. `score(i)` → 0…1 for answer i. */
export interface Step { prompt: Name; options: Option[]; score: (i: number) => number; msg?: (i: number, s: number) => Name; icon?: string; after?: (i: number, s: number) => void }
export type Rng = () => number;
export const N = (th: string, en: string, ms: string): Name => ({ th, en, ms });
const OK = N("ถูกต้อง", "Correct", "Betul"), NO = N("ยังไม่ใช่", "Not quite", "Belum tepat"), LATE = N("ช้าไป หมดเวลา", "Too slow, time's up", "Terlambat, masa tamat");
export function shuffle<T>(a: T[], r: Rng): T[] { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; }
export const pickOne = <T>(a: T[], r: Rng): T => a[Math.floor(r() * a.length) % a.length]!;
/** Shuffle the right answer in with distractors; returns options + the index that is right. */
function mixIn(right: Name, wrong: Name[], r: Rng, icons?: [string | undefined, (string | undefined)[]]): { options: Option[]; at: number } {
  const all = shuffle([{ label: right, icon: icons?.[0], ok: true }, ...wrong.map((w, i) => ({ label: w, icon: icons?.[1][i], ok: false }))], r);
  return { options: all.map(({ label, icon }) => ({ label, icon })), at: all.findIndex((x) => x.ok) };
}

export type TaskMode = "choice" | "drive" | "timing";
/** Base: a task is a short list of steps answered in order, each with a time limit. */
export class Task {
  mode: TaskMode = "choice";
  stage = 0;
  left: number;
  done = false;
  scores: number[] = [];
  last: Outcome | null = null;
  log: string[] = [];
  /** extra result data (money from sales, catch, fares) */
  gain = { sales: 0, items: [] as { item: string; n: number }[] };
  /** pupils / riders when no single customer is served (lesson, grading) */
  group?: Customer[];
  /** show only group[stage % n] (grading: the pupil whose sheet it is) */
  byStage = false;
  constructor(public id: string, public title: Name, public steps: Step[], public customer?: Customer, public limit = 18) { this.left = limit; }
  /** The people on stage for this task (full characters in the view); empty = the worker alone. */
  who(): Customer[] {
    if (this.customer) return [this.customer];
    const g = this.group ?? [];
    return this.byStage && g.length ? [g[Math.min(this.stage, this.steps.length - 1) % g.length]!] : g.slice(0, 3);
  }
  get step(): Step | undefined { return this.steps[this.stage]; }
  get score(): number { return this.scores.length ? this.scores.reduce((a, b) => a + b, 0) / Math.max(this.steps.length, this.scores.length) : 0; }
  choose(i: number): Outcome | null {
    const s = this.step;
    if (this.done || !s || this.mode !== "choice" || i < 0 || i >= s.options.length) return null;
    const sc = Math.max(0, Math.min(1, s.score(i)));
    this.last = { ok: sc >= 0.6, score: sc, msg: s.msg?.(i, sc) ?? (sc >= 0.6 ? OK : NO) };
    s.after?.(i, sc);
    this.scores.push(sc); this.log.push(`${this.stage}:${i}:${sc.toFixed(2)}`);
    this.next();
    return this.last;
  }
  protected next(): void { this.stage++; this.left = this.limit; if (this.stage >= this.steps.length) this.done = true; }
  update(dt: number, _inp: Input = {}): void {
    if (this.done) return;
    this.left -= dt;
    if (this.left <= 0) { this.scores.push(0.1); this.last = { ok: false, score: 0.1, msg: LATE }; this.log.push(`${this.stage}:late`); this.next(); }
  }
  /** Index of the best answer for the current step (autoplay / tests / hints). */
  best(): number { const s = this.step; if (!s) return -1; let b = 0; for (let i = 1; i < s.options.length; i++) if (s.score(i) > s.score(b)) b = i; return b; }
}

// ---------------------------------------------------------------- driver: drive to the stop marker, stop inside it, give change
export class DriveTask extends Task {
  pos = 0; v = 0; L = 200; zone = 9; t = 0; stopped = false; plan: number;
  override who(): Customer[] { return this.riders.slice(0, 3); }
  constructor(id: string, cfg: DriverCfg, from: Name, to: Name, public riders: Customer[], r: Rng) {
    const fare = cfg.fare * riders.length;
    const note = [20, 50, 100].find((n) => n > fare) ?? 100;
    const change = note - fare;
    const wrong = shuffle([change + 10, Math.max(0, change - 5), change + 5, Math.max(0, change - 10)].filter((x) => x !== change), r).slice(0, 2);
    const m = mixIn(N(`${change}`, `${change}`, `${change}`), wrong.map((w) => N(`${w}`, `${w}`, `${w}`)), r, ["coin", ["coin", "coin"]]);
    const who = riders[0];
    super(id, N(`ขับไป${to.th}`, `Drive to ${to.en}`, `Pandu ke ${to.ms ?? to.en}`), [{
      prompt: N(`${who?.name.th ?? "ผู้โดยสาร"}ขึ้นรถ ${riders.length} คน ค่ารถ ${fare} ยื่นแบงก์ ${note} · ทอนเท่าไร?`, `${riders.length} rider(s), fare ${fare}, paid ${note}. Change?`, `${riders.length} penumpang, tambang ${fare}, bayar ${note}. Baki?`),
      options: m.options, score: (i) => (i === m.at ? 1 : 0),
      msg: (i) => (i === m.at ? N("ทอนถูก ขอบคุณจ้ะ", "Right change, thanks!", "Baki betul, terima kasih!") : N(`ทอนผิด ต้องทอน ${change}`, `Wrong, change is ${change}`, `Salah, baki ${change}`)),
    }], who, 20);
    this.mode = "drive";
    this.plan = 6.5; // seconds a steady driver needs
    this.gain.sales = fare;
    void from;
  }
  /** hold = accelerate, release = brake. Stop (v = 0) inside the marker zone. */
  override update(dt: number, inp: Input = {}): void {
    if (this.done) return;
    if (this.mode !== "drive") return super.update(dt, inp);
    this.t += dt;
    const was = this.v;
    this.v = Math.max(0, Math.min(70, this.v + (inp.hold ? 55 : -85) * dt));
    this.pos += this.v * dt;
    const d = this.pos - this.L;
    if (d > 30) return this.arrive(0.25, N("เลยป้ายไปไกล ผู้โดยสารบ่น", "Overshot the stop, riders grumble", "Terlajak hentian"));
    if (was > 0 && this.v === 0 && this.pos > 20) {
      if (Math.abs(d) <= this.zone) {
        const late = Math.max(0, this.t - this.plan);
        this.arrive(Math.max(0.5, 1 - late * 0.06), late > 2 ? N(`จอดตรงป้าย แต่สาย ${Math.ceil(late / 2)} นาที`, `On the mark, ${Math.ceil(late / 2)} min late`, `Tepat, lewat ${Math.ceil(late / 2)} min`) : N("จอดตรงป้าย ตรงเวลา", "On the mark, on time", "Tepat pada masanya"));
      }
    }
    if (this.t > 30) this.arrive(0.2, LATE);
  }
  private arrive(sc: number, msg: Name) { this.stopped = true; this.mode = "choice"; this.scores.push(sc); this.last = { ok: sc >= 0.6, score: sc, msg }; this.log.push(`drive:${sc.toFixed(2)}`); this.left = this.limit; }
  override get score(): number { return this.scores.length ? this.scores.reduce((a, b) => a + b, 0) / 2 : 0; }
  override best(): number { return this.mode === "choice" ? super.best() : -1; }
}

// ---------------------------------------------------------------- timing (fisher haul): press when the marker is in the zone
export class TimingTask extends Task {
  x = 0; dir = 1; speed: number; zone: [number, number]; pressed = false;
  constructor(id: string, title: Name, prompt: Name, r: Rng, public onHit: (q: number) => void, speed = 0.9) {
    super(id, title, [{ prompt, options: [], score: () => 0 }], undefined, 10);
    this.mode = "timing";
    const c = 0.25 + r() * 0.5;
    this.zone = [c - 0.09, c + 0.09];
    this.speed = speed;
  }
  override update(dt: number, inp: Input = {}): void {
    if (this.done) return;
    this.x += this.dir * this.speed * dt;
    if (this.x > 1) (this.x = 2 - this.x), (this.dir = -1);
    if (this.x < 0) (this.x = -this.x), (this.dir = 1);
    if (inp.press) {
      const c = (this.zone[0] + this.zone[1]) / 2, w = (this.zone[1] - this.zone[0]) / 2;
      const q = Math.max(0, 1 - Math.max(0, Math.abs(this.x - c) - w * 0.3) / (w * 2.2));
      this.finish(Math.max(0.15, q));
      return;
    }
    this.left -= dt;
    if (this.left <= 0) this.finish(0.1);
  }
  private finish(q: number) {
    this.scores.push(q); this.onHit(q); this.done = true;
    this.last = { ok: q >= 0.6, score: q, msg: q >= 0.85 ? N("ดึงอวนจังหวะดีมาก!", "Perfect haul!", "Tarikan sempurna!") : q >= 0.6 ? N("ได้ปลามาพอสมควร", "A fair haul", "Hasil sederhana") : N("อวนหลุดไปบ้าง", "Most of it slipped away", "Banyak terlepas") };
  }
  override best(): number { return -1; }
}

// ---------------------------------------------------------------- builders per job (each returns the next task)
export function sellerTask(id: string, cfg: SellerCfg, stock: Record<string, number>, c: Customer, r: Rng): Task {
  const low = cfg.stock.find((s) => (stock[s.item] ?? 0) <= 0);
  if (low) {
    const opts = shuffle(cfg.stock.slice(0, 4), r);
    const at = opts.findIndex((s) => (stock[s.item] ?? 0) <= 0);
    const t = new Task(id, N("เติมของ", "Restock", "Tambah stok"), [{
      prompt: N(`ของบางอย่างหมดแผงแล้ว เติมอะไรดี?`, "Something sold out. Restock what?", "Ada barang habis. Tambah apa?"),
      options: opts.map((s) => ({ label: N(`${s.name.th} (${stock[s.item] ?? 0})`, `${s.name.en} (${stock[s.item] ?? 0})`, `${s.name.ms ?? s.name.en} (${stock[s.item] ?? 0})`), icon: s.item })),
      score: (i) => (i === at ? 1 : (stock[opts[i]!.item] ?? 0) < 3 ? 0.6 : 0.2),
      after: (i) => { const s = opts[i]!; stock[s.item] = (stock[s.item] ?? 0) + s.n; t.gain.sales -= s.cost * s.n; },
      msg: (_i, s) => (s >= 1 ? N("เติมของที่หมดแล้ว", "Restocked what ran out", "Stok habis ditambah") : NO),
    }], undefined, 18);
    return t;
  }
  const want = pickOne(cfg.stock, r);
  const shelf = shuffle([want, ...shuffle(cfg.stock.filter((s) => s !== want), r).slice(0, 3)], r);
  const at = shelf.indexOf(want);
  const patience = 0.35 + r() * 0.5;
  const t = new Task(id, N(`ขายของให้${c.name.th}`, `Serve ${c.name.en}`, `Layan ${c.name.ms ?? c.name.en}`), [
    { prompt: N(`${c.name.th}: "ขอ${want.name.th}หน่อยจ้ะ"`, `${c.name.en}: "${want.name.en}, please"`, `${c.name.ms ?? c.name.en}: "${want.name.ms ?? want.name.en}, ya"`), options: shelf.map((s) => ({ label: s.name, icon: s.item })), score: (i) => (i === at ? 1 : 0), icon: want.item },
    {
      prompt: N(`ราคาตั้ง ${want.price} คิดเท่าไรดี?`, `List price ${want.price}. Charge?`, `Harga ${want.price}. Caj berapa?`),
      options: cfg.prices.map((m) => ({ label: N(`${Math.round(want.price * m)}`, `${Math.round(want.price * m)}`, `${Math.round(want.price * m)}`), icon: "coin" })),
      score: (i) => { const m = cfg.prices[i]!; return m <= 1 ? 0.75 + m * 0.2 - (1 - m) * 0.6 : patience > (m - 1) * 2.2 ? 1 : 0.15; },
      after: (i, s) => { if (s > 0.2) { const p = Math.round(want.price * cfg.prices[i]!); t.gain.sales += p; stock[want.item] = Math.max(0, (stock[want.item] ?? 0) - 1); } },
      msg: (i, s) => (s <= 0.2 ? N("แพงไป ลูกค้าเดินหนี", "Too dear, they walked off", "Terlalu mahal, pelanggan pergi") : cfg.prices[i]! > 1 ? N("ลูกค้ายอมจ่าย กำไรดี", "They paid it, nice margin", "Mereka bayar, untung") : N("ขายได้ ลูกค้ายิ้ม", "Sold, happy customer", "Terjual, pelanggan gembira")),
    },
  ], c, 16);
  return t;
}

const TRIAGE: Record<string, Name> = { green: N("เขียว รอได้", "Green, can wait", "Hijau, boleh tunggu"), yellow: N("เหลือง ตรวจเร็ว", "Yellow, see soon", "Kuning, segera"), red: N("แดง ส่งต่อทันที", "Red, refer now", "Merah, rujuk segera") };
export function clinicTask(id: string, cfg: ClinicCfg, c: Customer, r: Rng): Task {
  const k = pickOne(cfg.cases, r);
  const tri = ["green", "yellow", "red"] as const;
  const dxRight = cfg.dx.find((d) => d.id === k.dx)!;
  const dx = mixIn(dxRight.name, shuffle(cfg.dx.filter((d) => d.id !== k.dx), r).slice(0, 2).map((d) => d.name), r);
  const careRight = cfg.care.find((d) => d.id === k.care)!;
  const care = mixIn(careRight.name, shuffle(cfg.care.filter((d) => d.id !== k.care), r).slice(0, 2).map((d) => d.name), r, [careRight.id, []]);
  const clue = k.clues.map((x) => x.th).join(" · "), clueEn = k.clues.map((x) => x.en).join(" · "), clueMs = k.clues.map((x) => x.ms ?? x.en).join(" · ");
  return new Task(id, N(`ตรวจ${c.name.th}`, `See ${c.name.en}`, `Periksa ${c.name.ms ?? c.name.en}`), [
    { prompt: N(`${k.complaint.th} · ${clue}`, `${k.complaint.en} · ${clueEn}`, `${k.complaint.ms ?? k.complaint.en} · ${clueMs}`), options: tri.map((t) => ({ label: TRIAGE[t]!, icon: `triage_${t}` })), score: (i) => (tri[i] === k.triage ? 1 : Math.abs(i - tri.indexOf(k.triage)) === 1 ? 0.4 : 0) },
    { prompt: N(`น่าจะเป็นอะไร? (${clue})`, `Likely cause? (${clueEn})`, `Punca? (${clueMs})`), options: dx.options, score: (i) => (i === dx.at ? 1 : 0) },
    { prompt: N("ดูแลอย่างไรดี?", "Best care?", "Rawatan terbaik?"), options: care.options, score: (i) => (i === care.at ? 1 : 0), msg: (i) => (i === care.at ? N("ผู้ป่วยอาการดีขึ้น ขอบคุณหมอ", "Feeling better, thank you!", "Rasa lebih baik, terima kasih!") : N(`ควรเลือก: ${careRight.name.th}`, `Should be: ${careRight.name.en}`, `Patut: ${careRight.name.ms ?? careRight.name.en}`)) },
  ], c, 20);
}

export function lessonTask(id: string, cfg: TeacherCfg, r: Rng, kids: Customer[] = []): Task {
  const sub = pickOne(cfg.subjects, r);
  const qs = shuffle(sub.questions, r).slice(0, 3);
  const t = new Task(id, N(`สอน${sub.name.th}`, `Teach ${sub.name.en}`, `Ajar ${sub.name.ms ?? sub.name.en}`), qs.map((q) => {
    const m = mixIn(q.a, q.wrong.slice(0, 2), r);
    return { prompt: q.q, options: m.options, score: (i: number) => (i === m.at ? 1 : 0), icon: `subject_${sub.id}` };
  }), undefined, 18);
  t.group = kids;
  return t;
}
export function gradingTask(id: string, cfg: TeacherCfg, kids: Customer[], r: Rng): Task {
  const sub = pickOne(cfg.subjects, r);
  const steps: Step[] = [];
  for (let k = 0; k < cfg.sheets; k++) {
    const q = pickOne(sub.questions, r), kid = kids[k % kids.length]!, right = r() < 0.55;
    const ans = right ? q.a : pickOne(q.wrong, r);
    steps.push({
      prompt: N(`ใบงานของ${kid.name.th}: ${q.q.th} → ${ans.th}`, `${kid.name.en}'s sheet: ${q.q.en} → ${ans.en}`, `Kertas ${kid.name.ms ?? kid.name.en}: ${q.q.ms ?? q.q.en} → ${ans.ms ?? ans.en}`),
      options: [{ label: N("✓ ถูก", "✓ Right", "✓ Betul"), icon: "mark_ok" }, { label: N("✗ ผิด", "✗ Wrong", "✗ Salah"), icon: "mark_no" }],
      score: (i) => ((i === 0) === right ? 1 : 0),
    });
  }
  const t = new Task(id, N(`ตรวจการบ้าน${sub.name.th}`, `Grade ${sub.name.en}`, `Tanda ${sub.name.ms ?? sub.name.en}`), steps, undefined, 10);
  t.group = kids; t.byStage = true;
  return t;
}

export function hotelTask(id: string, cfg: HotelCfg, c: Customer, r: Rng, kind: "checkin" | "clean" | "request"): Task {
  if (kind === "checkin") {
    const rooms = shuffle(cfg.rooms, r).slice(0, 3), mine = rooms[0]!;
    const m = mixIn(N(`กุญแจห้อง ${mine}`, `Key ${mine}`, `Kunci ${mine}`), rooms.slice(1).map((x) => N(`กุญแจห้อง ${x}`, `Key ${x}`, `Kunci ${x}`)), r, ["key", ["key", "key"]]);
    return new Task(id, N(`เช็กอิน${c.name.th}`, `Check in ${c.name.en}`, `Daftar masuk ${c.name.ms ?? c.name.en}`), [
      { prompt: N(`${c.name.th}: "จองห้อง ${mine} ไว้ค่ะ/ครับ"`, `${c.name.en}: "I booked room ${mine}"`, `${c.name.ms ?? c.name.en}: "Saya tempah bilik ${mine}"`), options: m.options, score: (i) => (i === m.at ? 1 : 0) },
    ], c, 14);
  }
  if (kind === "request") {
    const q = pickOne(cfg.requests, r);
    const right = cfg.amenities.find((a) => a.id === q.need)!;
    const m = mixIn(right.name, shuffle(cfg.amenities.filter((a) => a.id !== q.need), r).slice(0, 2).map((a) => a.name), r, [right.id, []]);
    const opts = m.options.map((o) => ({ ...o, icon: cfg.amenities.find((a) => a.name === o.label)?.id }));
    return new Task(id, N(`คำขอจากห้องพัก`, "Room request", "Permintaan bilik"), [{ prompt: N(`${c.name.th}: "${q.ask.th}"`, `${c.name.en}: "${q.ask.en}"`, `${c.name.ms ?? c.name.en}: "${q.ask.ms ?? q.ask.en}"`), options: opts, score: (i) => (i === m.at ? 1 : 0) }], c, 14);
  }
  const room = pickOne(cfg.rooms, r);
  const steps: Step[] = cfg.clean.map((s, k) => {
    const rest = cfg.clean.slice(k + 1);
    const opts = shuffle([s, ...shuffle(rest, r).slice(0, 2), ...(rest.length < 2 ? shuffle(cfg.clean.slice(0, k), r).slice(0, 2 - rest.length) : [])], r);
    return { prompt: N(`ทำความสะอาดห้อง ${room} · ขั้นที่ ${k + 1}/${cfg.clean.length}`, `Clean room ${room} · step ${k + 1}/${cfg.clean.length}`, `Bersihkan bilik ${room} · langkah ${k + 1}/${cfg.clean.length}`), options: opts.map((o) => ({ label: o.name, icon: o.id })), score: (i: number) => (opts[i] === s ? 1 : 0.2) };
  });
  return new Task(id, N(`ทำห้อง ${room}`, `Make up room ${room}`, `Kemas bilik ${room}`), steps, undefined, 12);
}

/** Fisher: the catch rides in `hold`; selling uses the list price minus staleness. */
export interface Catch { item: string; name: Name; price: number; at: number }
export function spotTask(id: string, cfg: FisherCfg, night: boolean, r: Rng, onPick: (spot: string, value: number) => void): Task {
  const vals = cfg.spots.map((s) => spotValue(cfg, s.kind, night));
  const top = Math.max(...vals);
  return new Task(id, N("เลือกจุดลงอวน", "Pick a fishing ground", "Pilih kawasan"), [{
    prompt: N(night ? "ออกเรือตอนกลางคืน ไปทางไหนดี?" : "เรือออกจากท่าแล้ว ไปทางไหนดี?", night ? "Night trip. Where to?" : "We're out of the pier. Where to?", night ? "Trip malam. Ke mana?" : "Bot sudah keluar. Ke mana?"),
    options: cfg.spots.map((s) => ({ label: N(`${s.name.th} · ${s.hint.th}`, `${s.name.en} · ${s.hint.en}`, `${s.name.ms ?? s.name.en} · ${s.hint.ms ?? s.hint.en}`), icon: `spot_${s.kind}` })),
    score: (i) => Math.max(0.4, vals[i]! / top),
    after: (i) => onPick(cfg.spots[i]!.id, vals[i]!),
  }], undefined, 16 + r() * 0);
}
export function spotValue(cfg: FisherCfg, kind: string, night: boolean): number {
  const rows = cfg.fish.filter((f) => f.where.includes(kind as never) && (f.night == null || f.night === night));
  const tot = rows.reduce((s, f) => s + f.weight, 0);
  return tot ? rows.reduce((s, f) => s + f.price * f.weight, 0) / tot : 0;
}
export function haulFish(cfg: FisherCfg, kind: string, night: boolean, q: number, r: Rng): { item: string; name: Name; price: number }[] {
  const rows = cfg.fish.filter((f) => f.where.includes(kind as never) && (f.night == null || f.night === night));
  const n = q >= 0.85 ? 3 : q >= 0.6 ? 2 : q >= 0.3 ? 1 : 0;
  const out = [];
  for (let k = 0; k < n && rows.length; k++) {
    const tot = rows.reduce((s, f) => s + f.weight, 0);
    let x = r() * tot;
    const f = rows.find((row) => (x -= row.weight) < 0) ?? rows[0]!;
    out.push({ item: f.item, name: f.name, price: f.price });
  }
  return out;
}
export function sellTask(id: string, cfg: FisherCfg, fish: Catch, buyer: Customer, minute: number, r: Rng, onSold: (price: number) => void): Task {
  const hours = Math.max(0, (minute - fish.at) / 60);
  const fair = Math.max(1, Math.round(fish.price * Math.max(0.4, 1 - hours * cfg.stale)));
  const offer = Math.round(fair * (0.7 + r() * 0.2));
  const stubborn = r();
  const prices = [offer, Math.round(fair * 1.15), Math.round(fair * 0.6)];
  return new Task(id, N(`ขาย${fish.name.th}`, `Sell ${fish.name.en}`, `Jual ${fish.name.ms ?? fish.name.en}`), [{
    prompt: N(`${buyer.name.th} ขอซื้อ${fish.name.th} ให้ ${offer} (ราคาตลาด ~${fair})`, `${buyer.name.en} offers ${offer} for the ${fish.name.en} (market ~${fair})`, `${buyer.name.ms ?? buyer.name.en} tawar ${offer} untuk ${fish.name.ms ?? fish.name.en} (pasaran ~${fair})`),
    options: [
      { label: N(`ขาย ${offer}`, `Sell for ${offer}`, `Jual ${offer}`), icon: "coin" },
      { label: N(`ต่อเป็น ${prices[1]}`, `Ask ${prices[1]}`, `Minta ${prices[1]}`), icon: "coin" },
      { label: N(`ขายส่งแพปลา ${prices[2]}`, `Wholesale ${prices[2]}`, `Borong ${prices[2]}`), icon: "crate" },
    ],
    score: (i) => (i === 0 ? offer / fair : i === 1 ? (stubborn < 0.55 ? 1 : 0.6) : 0.6),
    after: (i) => onSold(i === 0 ? offer : i === 1 ? (stubborn < 0.55 ? prices[1]! : offer) : prices[2]!),
    msg: (i) => (i === 1 ? (stubborn < 0.55 ? N("ลูกค้ายอมจ่าย", "They agreed", "Mereka setuju") : N(`ลูกค้าไม่ยอม ขายที่ ${offer}`, `No deal, sold at ${offer}`, `Tak setuju, jual ${offer}`)) : N("ขายแล้ว", "Sold", "Terjual")),
  }], buyer, 16);
}
