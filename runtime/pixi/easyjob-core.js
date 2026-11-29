/* Easy Job core — generated from src/shared/core.ts by scripts/build-core.mjs. Do not edit. MIT. */
var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/shared/rng.ts
function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = s + 1831565813 >>> 0;
    let t = s;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function seedOf(...parts) {
  let h = 2166136261;
  for (const ch of parts.join("|")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function weighted(rows, r) {
  const total = rows.reduce((s, x) => s + Math.max(0, x.weight), 0);
  if (total <= 0) return void 0;
  let k = r * total;
  for (const x of rows) {
    k -= Math.max(0, x.weight);
    if (k < 0) return x;
  }
  return rows[rows.length - 1];
}
var toMin = (s) => {
  const [h, m] = s.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};
var hhmm = (m) => {
  m = (Math.round(m) % 1440 + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
function daypart(minute) {
  const m = (minute % 1440 + 1440) % 1440;
  if (m >= 300 && m < 480) return "dawn";
  if (m >= 480 && m < 1020) return "day";
  if (m >= 1020 && m < 1170) return "dusk";
  return "night";
}

// src/shared/tasks.ts
var N = (th, en, ms) => ({ th, en, ms });
var OK = N("\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07", "Correct", "Betul");
var NO = N("\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E43\u0E0A\u0E48", "Not quite", "Belum tepat");
var LATE = N("\u0E0A\u0E49\u0E32\u0E44\u0E1B \u0E2B\u0E21\u0E14\u0E40\u0E27\u0E25\u0E32", "Too slow, time's up", "Terlambat, masa tamat");
function shuffle(a, r) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
var pickOne = (a, r) => a[Math.floor(r() * a.length) % a.length];
function mixIn(right, wrong, r, icons) {
  const all = shuffle([{ label: right, icon: icons?.[0], ok: true }, ...wrong.map((w, i) => ({ label: w, icon: icons?.[1][i], ok: false }))], r);
  return { options: all.map(({ label, icon }) => ({ label, icon })), at: all.findIndex((x) => x.ok) };
}
var Task = class {
  constructor(id, title, steps, customer, limit = 18) {
    __publicField(this, "id", id);
    __publicField(this, "title", title);
    __publicField(this, "steps", steps);
    __publicField(this, "customer", customer);
    __publicField(this, "limit", limit);
    __publicField(this, "mode", "choice");
    __publicField(this, "stage", 0);
    __publicField(this, "left");
    __publicField(this, "done", false);
    __publicField(this, "scores", []);
    __publicField(this, "last", null);
    __publicField(this, "log", []);
    /** extra result data (money from sales, catch, fares) */
    __publicField(this, "gain", { sales: 0, items: [] });
    /** pupils / riders when no single customer is served (lesson, grading) */
    __publicField(this, "group");
    /** show only group[stage % n] (grading: the pupil whose sheet it is) */
    __publicField(this, "byStage", false);
    this.left = limit;
  }
  /** The people on stage for this task (full characters in the view); empty = the worker alone. */
  who() {
    if (this.customer) return [this.customer];
    const g = this.group ?? [];
    return this.byStage && g.length ? [g[Math.min(this.stage, this.steps.length - 1) % g.length]] : g.slice(0, 3);
  }
  get step() {
    return this.steps[this.stage];
  }
  get score() {
    return this.scores.length ? this.scores.reduce((a, b) => a + b, 0) / Math.max(this.steps.length, this.scores.length) : 0;
  }
  choose(i) {
    const s = this.step;
    if (this.done || !s || this.mode !== "choice" || i < 0 || i >= s.options.length) return null;
    const sc = Math.max(0, Math.min(1, s.score(i)));
    this.last = { ok: sc >= 0.6, score: sc, msg: s.msg?.(i, sc) ?? (sc >= 0.6 ? OK : NO) };
    s.after?.(i, sc);
    this.scores.push(sc);
    this.log.push(`${this.stage}:${i}:${sc.toFixed(2)}`);
    this.next();
    return this.last;
  }
  next() {
    this.stage++;
    this.left = this.limit;
    if (this.stage >= this.steps.length) this.done = true;
  }
  update(dt, _inp = {}) {
    if (this.done) return;
    this.left -= dt;
    if (this.left <= 0) {
      this.scores.push(0.1);
      this.last = { ok: false, score: 0.1, msg: LATE };
      this.log.push(`${this.stage}:late`);
      this.next();
    }
  }
  /** Index of the best answer for the current step (autoplay / tests / hints). */
  best() {
    const s = this.step;
    if (!s) return -1;
    let b = 0;
    for (let i = 1; i < s.options.length; i++) if (s.score(i) > s.score(b)) b = i;
    return b;
  }
};
var DriveTask = class extends Task {
  constructor(id, cfg, from, to, riders, r) {
    const fare = cfg.fare * riders.length;
    const note = [20, 50, 100].find((n) => n > fare) ?? 100;
    const change = note - fare;
    const wrong = shuffle([change + 10, Math.max(0, change - 5), change + 5, Math.max(0, change - 10)].filter((x) => x !== change), r).slice(0, 2);
    const m = mixIn(N(`${change}`, `${change}`, `${change}`), wrong.map((w) => N(`${w}`, `${w}`, `${w}`)), r, ["coin", ["coin", "coin"]]);
    const who = riders[0];
    super(id, N(`\u0E02\u0E31\u0E1A\u0E44\u0E1B${to.th}`, `Drive to ${to.en}`, `Pandu ke ${to.ms ?? to.en}`), [{
      prompt: N(`${who?.name.th ?? "\u0E1C\u0E39\u0E49\u0E42\u0E14\u0E22\u0E2A\u0E32\u0E23"}\u0E02\u0E36\u0E49\u0E19\u0E23\u0E16 ${riders.length} \u0E04\u0E19 \u0E04\u0E48\u0E32\u0E23\u0E16 ${fare} \u0E22\u0E37\u0E48\u0E19\u0E41\u0E1A\u0E07\u0E01\u0E4C ${note} \xB7 \u0E17\u0E2D\u0E19\u0E40\u0E17\u0E48\u0E32\u0E44\u0E23?`, `${riders.length} rider(s), fare ${fare}, paid ${note}. Change?`, `${riders.length} penumpang, tambang ${fare}, bayar ${note}. Baki?`),
      options: m.options,
      score: (i) => i === m.at ? 1 : 0,
      msg: (i) => i === m.at ? N("\u0E17\u0E2D\u0E19\u0E16\u0E39\u0E01 \u0E02\u0E2D\u0E1A\u0E04\u0E38\u0E13\u0E08\u0E49\u0E30", "Right change, thanks!", "Baki betul, terima kasih!") : N(`\u0E17\u0E2D\u0E19\u0E1C\u0E34\u0E14 \u0E15\u0E49\u0E2D\u0E07\u0E17\u0E2D\u0E19 ${change}`, `Wrong, change is ${change}`, `Salah, baki ${change}`)
    }], who, 20);
    __publicField(this, "riders", riders);
    __publicField(this, "pos", 0);
    __publicField(this, "v", 0);
    __publicField(this, "L", 200);
    __publicField(this, "zone", 9);
    __publicField(this, "t", 0);
    __publicField(this, "stopped", false);
    __publicField(this, "plan");
    this.mode = "drive";
    this.plan = 6.5;
    this.gain.sales = fare;
    void from;
  }
  who() {
    return this.riders.slice(0, 3);
  }
  /** hold = accelerate, release = brake. Stop (v = 0) inside the marker zone. */
  update(dt, inp = {}) {
    if (this.done) return;
    if (this.mode !== "drive") return super.update(dt, inp);
    this.t += dt;
    const was = this.v;
    this.v = Math.max(0, Math.min(70, this.v + (inp.hold ? 55 : -85) * dt));
    this.pos += this.v * dt;
    const d = this.pos - this.L;
    if (d > 30) return this.arrive(0.25, N("\u0E40\u0E25\u0E22\u0E1B\u0E49\u0E32\u0E22\u0E44\u0E1B\u0E44\u0E01\u0E25 \u0E1C\u0E39\u0E49\u0E42\u0E14\u0E22\u0E2A\u0E32\u0E23\u0E1A\u0E48\u0E19", "Overshot the stop, riders grumble", "Terlajak hentian"));
    if (was > 0 && this.v === 0 && this.pos > 20) {
      if (Math.abs(d) <= this.zone) {
        const late = Math.max(0, this.t - this.plan);
        this.arrive(Math.max(0.5, 1 - late * 0.06), late > 2 ? N(`\u0E08\u0E2D\u0E14\u0E15\u0E23\u0E07\u0E1B\u0E49\u0E32\u0E22 \u0E41\u0E15\u0E48\u0E2A\u0E32\u0E22 ${Math.ceil(late / 2)} \u0E19\u0E32\u0E17\u0E35`, `On the mark, ${Math.ceil(late / 2)} min late`, `Tepat, lewat ${Math.ceil(late / 2)} min`) : N("\u0E08\u0E2D\u0E14\u0E15\u0E23\u0E07\u0E1B\u0E49\u0E32\u0E22 \u0E15\u0E23\u0E07\u0E40\u0E27\u0E25\u0E32", "On the mark, on time", "Tepat pada masanya"));
      }
    }
    if (this.t > 30) this.arrive(0.2, LATE);
  }
  arrive(sc, msg) {
    this.stopped = true;
    this.mode = "choice";
    this.scores.push(sc);
    this.last = { ok: sc >= 0.6, score: sc, msg };
    this.log.push(`drive:${sc.toFixed(2)}`);
    this.left = this.limit;
  }
  get score() {
    return this.scores.length ? this.scores.reduce((a, b) => a + b, 0) / 2 : 0;
  }
  best() {
    return this.mode === "choice" ? super.best() : -1;
  }
};
var TimingTask = class extends Task {
  constructor(id, title, prompt, r, onHit, speed = 0.9) {
    super(id, title, [{ prompt, options: [], score: () => 0 }], void 0, 10);
    __publicField(this, "onHit", onHit);
    __publicField(this, "x", 0);
    __publicField(this, "dir", 1);
    __publicField(this, "speed");
    __publicField(this, "zone");
    __publicField(this, "pressed", false);
    this.mode = "timing";
    const c = 0.25 + r() * 0.5;
    this.zone = [c - 0.09, c + 0.09];
    this.speed = speed;
  }
  update(dt, inp = {}) {
    if (this.done) return;
    this.x += this.dir * this.speed * dt;
    if (this.x > 1) this.x = 2 - this.x, this.dir = -1;
    if (this.x < 0) this.x = -this.x, this.dir = 1;
    if (inp.press) {
      const c = (this.zone[0] + this.zone[1]) / 2, w = (this.zone[1] - this.zone[0]) / 2;
      const q = Math.max(0, 1 - Math.max(0, Math.abs(this.x - c) - w * 0.3) / (w * 2.2));
      this.finish(Math.max(0.15, q));
      return;
    }
    this.left -= dt;
    if (this.left <= 0) this.finish(0.1);
  }
  finish(q) {
    this.scores.push(q);
    this.onHit(q);
    this.done = true;
    this.last = { ok: q >= 0.6, score: q, msg: q >= 0.85 ? N("\u0E14\u0E36\u0E07\u0E2D\u0E27\u0E19\u0E08\u0E31\u0E07\u0E2B\u0E27\u0E30\u0E14\u0E35\u0E21\u0E32\u0E01!", "Perfect haul!", "Tarikan sempurna!") : q >= 0.6 ? N("\u0E44\u0E14\u0E49\u0E1B\u0E25\u0E32\u0E21\u0E32\u0E1E\u0E2D\u0E2A\u0E21\u0E04\u0E27\u0E23", "A fair haul", "Hasil sederhana") : N("\u0E2D\u0E27\u0E19\u0E2B\u0E25\u0E38\u0E14\u0E44\u0E1B\u0E1A\u0E49\u0E32\u0E07", "Most of it slipped away", "Banyak terlepas") };
  }
  best() {
    return -1;
  }
};
function sellerTask(id, cfg, stock, c, r) {
  const low = cfg.stock.find((s) => (stock[s.item] ?? 0) <= 0);
  if (low) {
    const opts = shuffle(cfg.stock.slice(0, 4), r);
    const at2 = opts.findIndex((s) => (stock[s.item] ?? 0) <= 0);
    const t2 = new Task(id, N("\u0E40\u0E15\u0E34\u0E21\u0E02\u0E2D\u0E07", "Restock", "Tambah stok"), [{
      prompt: N(`\u0E02\u0E2D\u0E07\u0E1A\u0E32\u0E07\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E2B\u0E21\u0E14\u0E41\u0E1C\u0E07\u0E41\u0E25\u0E49\u0E27 \u0E40\u0E15\u0E34\u0E21\u0E2D\u0E30\u0E44\u0E23\u0E14\u0E35?`, "Something sold out. Restock what?", "Ada barang habis. Tambah apa?"),
      options: opts.map((s) => ({ label: N(`${s.name.th} (${stock[s.item] ?? 0})`, `${s.name.en} (${stock[s.item] ?? 0})`, `${s.name.ms ?? s.name.en} (${stock[s.item] ?? 0})`), icon: s.item })),
      score: (i) => i === at2 ? 1 : (stock[opts[i].item] ?? 0) < 3 ? 0.6 : 0.2,
      after: (i) => {
        const s = opts[i];
        stock[s.item] = (stock[s.item] ?? 0) + s.n;
        t2.gain.sales -= s.cost * s.n;
      },
      msg: (_i, s) => s >= 1 ? N("\u0E40\u0E15\u0E34\u0E21\u0E02\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E2B\u0E21\u0E14\u0E41\u0E25\u0E49\u0E27", "Restocked what ran out", "Stok habis ditambah") : NO
    }], void 0, 18);
    return t2;
  }
  const want = pickOne(cfg.stock, r);
  const shelf = shuffle([want, ...shuffle(cfg.stock.filter((s) => s !== want), r).slice(0, 3)], r);
  const at = shelf.indexOf(want);
  const patience = 0.35 + r() * 0.5;
  const t = new Task(id, N(`\u0E02\u0E32\u0E22\u0E02\u0E2D\u0E07\u0E43\u0E2B\u0E49${c.name.th}`, `Serve ${c.name.en}`, `Layan ${c.name.ms ?? c.name.en}`), [
    { prompt: N(`${c.name.th}: "\u0E02\u0E2D${want.name.th}\u0E2B\u0E19\u0E48\u0E2D\u0E22\u0E08\u0E49\u0E30"`, `${c.name.en}: "${want.name.en}, please"`, `${c.name.ms ?? c.name.en}: "${want.name.ms ?? want.name.en}, ya"`), options: shelf.map((s) => ({ label: s.name, icon: s.item })), score: (i) => i === at ? 1 : 0, icon: want.item },
    {
      prompt: N(`\u0E23\u0E32\u0E04\u0E32\u0E15\u0E31\u0E49\u0E07 ${want.price} \u0E04\u0E34\u0E14\u0E40\u0E17\u0E48\u0E32\u0E44\u0E23\u0E14\u0E35?`, `List price ${want.price}. Charge?`, `Harga ${want.price}. Caj berapa?`),
      options: cfg.prices.map((m) => ({ label: N(`${Math.round(want.price * m)}`, `${Math.round(want.price * m)}`, `${Math.round(want.price * m)}`), icon: "coin" })),
      score: (i) => {
        const m = cfg.prices[i];
        return m <= 1 ? 0.75 + m * 0.2 - (1 - m) * 0.6 : patience > (m - 1) * 2.2 ? 1 : 0.15;
      },
      after: (i, s) => {
        if (s > 0.2) {
          const p = Math.round(want.price * cfg.prices[i]);
          t.gain.sales += p;
          stock[want.item] = Math.max(0, (stock[want.item] ?? 0) - 1);
        }
      },
      msg: (i, s) => s <= 0.2 ? N("\u0E41\u0E1E\u0E07\u0E44\u0E1B \u0E25\u0E39\u0E01\u0E04\u0E49\u0E32\u0E40\u0E14\u0E34\u0E19\u0E2B\u0E19\u0E35", "Too dear, they walked off", "Terlalu mahal, pelanggan pergi") : cfg.prices[i] > 1 ? N("\u0E25\u0E39\u0E01\u0E04\u0E49\u0E32\u0E22\u0E2D\u0E21\u0E08\u0E48\u0E32\u0E22 \u0E01\u0E33\u0E44\u0E23\u0E14\u0E35", "They paid it, nice margin", "Mereka bayar, untung") : N("\u0E02\u0E32\u0E22\u0E44\u0E14\u0E49 \u0E25\u0E39\u0E01\u0E04\u0E49\u0E32\u0E22\u0E34\u0E49\u0E21", "Sold, happy customer", "Terjual, pelanggan gembira")
    }
  ], c, 16);
  return t;
}
var TRIAGE = { green: N("\u0E40\u0E02\u0E35\u0E22\u0E27 \u0E23\u0E2D\u0E44\u0E14\u0E49", "Green, can wait", "Hijau, boleh tunggu"), yellow: N("\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E07 \u0E15\u0E23\u0E27\u0E08\u0E40\u0E23\u0E47\u0E27", "Yellow, see soon", "Kuning, segera"), red: N("\u0E41\u0E14\u0E07 \u0E2A\u0E48\u0E07\u0E15\u0E48\u0E2D\u0E17\u0E31\u0E19\u0E17\u0E35", "Red, refer now", "Merah, rujuk segera") };
function clinicTask(id, cfg, c, r) {
  const k = pickOne(cfg.cases, r);
  const tri = ["green", "yellow", "red"];
  const dxRight = cfg.dx.find((d) => d.id === k.dx);
  const dx = mixIn(dxRight.name, shuffle(cfg.dx.filter((d) => d.id !== k.dx), r).slice(0, 2).map((d) => d.name), r);
  const careRight = cfg.care.find((d) => d.id === k.care);
  const care = mixIn(careRight.name, shuffle(cfg.care.filter((d) => d.id !== k.care), r).slice(0, 2).map((d) => d.name), r, [careRight.id, []]);
  const clue = k.clues.map((x) => x.th).join(" \xB7 "), clueEn = k.clues.map((x) => x.en).join(" \xB7 "), clueMs = k.clues.map((x) => x.ms ?? x.en).join(" \xB7 ");
  return new Task(id, N(`\u0E15\u0E23\u0E27\u0E08${c.name.th}`, `See ${c.name.en}`, `Periksa ${c.name.ms ?? c.name.en}`), [
    { prompt: N(`${k.complaint.th} \xB7 ${clue}`, `${k.complaint.en} \xB7 ${clueEn}`, `${k.complaint.ms ?? k.complaint.en} \xB7 ${clueMs}`), options: tri.map((t) => ({ label: TRIAGE[t], icon: `triage_${t}` })), score: (i) => tri[i] === k.triage ? 1 : Math.abs(i - tri.indexOf(k.triage)) === 1 ? 0.4 : 0 },
    { prompt: N(`\u0E19\u0E48\u0E32\u0E08\u0E30\u0E40\u0E1B\u0E47\u0E19\u0E2D\u0E30\u0E44\u0E23? (${clue})`, `Likely cause? (${clueEn})`, `Punca? (${clueMs})`), options: dx.options, score: (i) => i === dx.at ? 1 : 0 },
    { prompt: N("\u0E14\u0E39\u0E41\u0E25\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E44\u0E23\u0E14\u0E35?", "Best care?", "Rawatan terbaik?"), options: care.options, score: (i) => i === care.at ? 1 : 0, msg: (i) => i === care.at ? N("\u0E1C\u0E39\u0E49\u0E1B\u0E48\u0E27\u0E22\u0E2D\u0E32\u0E01\u0E32\u0E23\u0E14\u0E35\u0E02\u0E36\u0E49\u0E19 \u0E02\u0E2D\u0E1A\u0E04\u0E38\u0E13\u0E2B\u0E21\u0E2D", "Feeling better, thank you!", "Rasa lebih baik, terima kasih!") : N(`\u0E04\u0E27\u0E23\u0E40\u0E25\u0E37\u0E2D\u0E01: ${careRight.name.th}`, `Should be: ${careRight.name.en}`, `Patut: ${careRight.name.ms ?? careRight.name.en}`) }
  ], c, 20);
}
function lessonTask(id, cfg, r, kids = []) {
  const sub = pickOne(cfg.subjects, r);
  const qs = shuffle(sub.questions, r).slice(0, 3);
  const t = new Task(id, N(`\u0E2A\u0E2D\u0E19${sub.name.th}`, `Teach ${sub.name.en}`, `Ajar ${sub.name.ms ?? sub.name.en}`), qs.map((q) => {
    const m = mixIn(q.a, q.wrong.slice(0, 2), r);
    return { prompt: q.q, options: m.options, score: (i) => i === m.at ? 1 : 0, icon: `subject_${sub.id}` };
  }), void 0, 18);
  t.group = kids;
  return t;
}
function gradingTask(id, cfg, kids, r) {
  const sub = pickOne(cfg.subjects, r);
  const steps = [];
  for (let k = 0; k < cfg.sheets; k++) {
    const q = pickOne(sub.questions, r), kid = kids[k % kids.length], right = r() < 0.55;
    const ans = right ? q.a : pickOne(q.wrong, r);
    steps.push({
      prompt: N(`\u0E43\u0E1A\u0E07\u0E32\u0E19\u0E02\u0E2D\u0E07${kid.name.th}: ${q.q.th} \u2192 ${ans.th}`, `${kid.name.en}'s sheet: ${q.q.en} \u2192 ${ans.en}`, `Kertas ${kid.name.ms ?? kid.name.en}: ${q.q.ms ?? q.q.en} \u2192 ${ans.ms ?? ans.en}`),
      options: [{ label: N("\u2713 \u0E16\u0E39\u0E01", "\u2713 Right", "\u2713 Betul"), icon: "mark_ok" }, { label: N("\u2717 \u0E1C\u0E34\u0E14", "\u2717 Wrong", "\u2717 Salah"), icon: "mark_no" }],
      score: (i) => i === 0 === right ? 1 : 0
    });
  }
  const t = new Task(id, N(`\u0E15\u0E23\u0E27\u0E08\u0E01\u0E32\u0E23\u0E1A\u0E49\u0E32\u0E19${sub.name.th}`, `Grade ${sub.name.en}`, `Tanda ${sub.name.ms ?? sub.name.en}`), steps, void 0, 10);
  t.group = kids;
  t.byStage = true;
  return t;
}
function hotelTask(id, cfg, c, r, kind) {
  if (kind === "checkin") {
    const rooms = shuffle(cfg.rooms, r).slice(0, 3), mine = rooms[0];
    const m = mixIn(N(`\u0E01\u0E38\u0E0D\u0E41\u0E08\u0E2B\u0E49\u0E2D\u0E07 ${mine}`, `Key ${mine}`, `Kunci ${mine}`), rooms.slice(1).map((x) => N(`\u0E01\u0E38\u0E0D\u0E41\u0E08\u0E2B\u0E49\u0E2D\u0E07 ${x}`, `Key ${x}`, `Kunci ${x}`)), r, ["key", ["key", "key"]]);
    return new Task(id, N(`\u0E40\u0E0A\u0E47\u0E01\u0E2D\u0E34\u0E19${c.name.th}`, `Check in ${c.name.en}`, `Daftar masuk ${c.name.ms ?? c.name.en}`), [
      { prompt: N(`${c.name.th}: "\u0E08\u0E2D\u0E07\u0E2B\u0E49\u0E2D\u0E07 ${mine} \u0E44\u0E27\u0E49\u0E04\u0E48\u0E30/\u0E04\u0E23\u0E31\u0E1A"`, `${c.name.en}: "I booked room ${mine}"`, `${c.name.ms ?? c.name.en}: "Saya tempah bilik ${mine}"`), options: m.options, score: (i) => i === m.at ? 1 : 0 }
    ], c, 14);
  }
  if (kind === "request") {
    const q = pickOne(cfg.requests, r);
    const right = cfg.amenities.find((a) => a.id === q.need);
    const m = mixIn(right.name, shuffle(cfg.amenities.filter((a) => a.id !== q.need), r).slice(0, 2).map((a) => a.name), r, [right.id, []]);
    const opts = m.options.map((o) => ({ ...o, icon: cfg.amenities.find((a) => a.name === o.label)?.id }));
    return new Task(id, N(`\u0E04\u0E33\u0E02\u0E2D\u0E08\u0E32\u0E01\u0E2B\u0E49\u0E2D\u0E07\u0E1E\u0E31\u0E01`, "Room request", "Permintaan bilik"), [{ prompt: N(`${c.name.th}: "${q.ask.th}"`, `${c.name.en}: "${q.ask.en}"`, `${c.name.ms ?? c.name.en}: "${q.ask.ms ?? q.ask.en}"`), options: opts, score: (i) => i === m.at ? 1 : 0 }], c, 14);
  }
  const room = pickOne(cfg.rooms, r);
  const steps = cfg.clean.map((s, k) => {
    const rest = cfg.clean.slice(k + 1);
    const opts = shuffle([s, ...shuffle(rest, r).slice(0, 2), ...rest.length < 2 ? shuffle(cfg.clean.slice(0, k), r).slice(0, 2 - rest.length) : []], r);
    return { prompt: N(`\u0E17\u0E33\u0E04\u0E27\u0E32\u0E21\u0E2A\u0E30\u0E2D\u0E32\u0E14\u0E2B\u0E49\u0E2D\u0E07 ${room} \xB7 \u0E02\u0E31\u0E49\u0E19\u0E17\u0E35\u0E48 ${k + 1}/${cfg.clean.length}`, `Clean room ${room} \xB7 step ${k + 1}/${cfg.clean.length}`, `Bersihkan bilik ${room} \xB7 langkah ${k + 1}/${cfg.clean.length}`), options: opts.map((o) => ({ label: o.name, icon: o.id })), score: (i) => opts[i] === s ? 1 : 0.2 };
  });
  return new Task(id, N(`\u0E17\u0E33\u0E2B\u0E49\u0E2D\u0E07 ${room}`, `Make up room ${room}`, `Kemas bilik ${room}`), steps, void 0, 12);
}
function spotTask(id, cfg, night, r, onPick) {
  const vals = cfg.spots.map((s) => spotValue(cfg, s.kind, night));
  const top = Math.max(...vals);
  return new Task(id, N("\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E08\u0E38\u0E14\u0E25\u0E07\u0E2D\u0E27\u0E19", "Pick a fishing ground", "Pilih kawasan"), [{
    prompt: N(night ? "\u0E2D\u0E2D\u0E01\u0E40\u0E23\u0E37\u0E2D\u0E15\u0E2D\u0E19\u0E01\u0E25\u0E32\u0E07\u0E04\u0E37\u0E19 \u0E44\u0E1B\u0E17\u0E32\u0E07\u0E44\u0E2B\u0E19\u0E14\u0E35?" : "\u0E40\u0E23\u0E37\u0E2D\u0E2D\u0E2D\u0E01\u0E08\u0E32\u0E01\u0E17\u0E48\u0E32\u0E41\u0E25\u0E49\u0E27 \u0E44\u0E1B\u0E17\u0E32\u0E07\u0E44\u0E2B\u0E19\u0E14\u0E35?", night ? "Night trip. Where to?" : "We're out of the pier. Where to?", night ? "Trip malam. Ke mana?" : "Bot sudah keluar. Ke mana?"),
    options: cfg.spots.map((s) => ({ label: N(`${s.name.th} \xB7 ${s.hint.th}`, `${s.name.en} \xB7 ${s.hint.en}`, `${s.name.ms ?? s.name.en} \xB7 ${s.hint.ms ?? s.hint.en}`), icon: `spot_${s.kind}` })),
    score: (i) => Math.max(0.4, vals[i] / top),
    after: (i) => onPick(cfg.spots[i].id, vals[i])
  }], void 0, 16 + r() * 0);
}
function spotValue(cfg, kind, night) {
  const rows = cfg.fish.filter((f) => f.where.includes(kind) && (f.night == null || f.night === night));
  const tot = rows.reduce((s, f) => s + f.weight, 0);
  return tot ? rows.reduce((s, f) => s + f.price * f.weight, 0) / tot : 0;
}
function haulFish(cfg, kind, night, q, r) {
  const rows = cfg.fish.filter((f) => f.where.includes(kind) && (f.night == null || f.night === night));
  const n = q >= 0.85 ? 3 : q >= 0.6 ? 2 : q >= 0.3 ? 1 : 0;
  const out = [];
  for (let k = 0; k < n && rows.length; k++) {
    const tot = rows.reduce((s, f2) => s + f2.weight, 0);
    let x = r() * tot;
    const f = rows.find((row) => (x -= row.weight) < 0) ?? rows[0];
    out.push({ item: f.item, name: f.name, price: f.price });
  }
  return out;
}
function sellTask(id, cfg, fish, buyer, minute, r, onSold) {
  const hours = Math.max(0, (minute - fish.at) / 60);
  const fair = Math.max(1, Math.round(fish.price * Math.max(0.4, 1 - hours * cfg.stale)));
  const offer = Math.round(fair * (0.7 + r() * 0.2));
  const stubborn = r();
  const prices = [offer, Math.round(fair * 1.15), Math.round(fair * 0.6)];
  return new Task(id, N(`\u0E02\u0E32\u0E22${fish.name.th}`, `Sell ${fish.name.en}`, `Jual ${fish.name.ms ?? fish.name.en}`), [{
    prompt: N(`${buyer.name.th} \u0E02\u0E2D\u0E0B\u0E37\u0E49\u0E2D${fish.name.th} \u0E43\u0E2B\u0E49 ${offer} (\u0E23\u0E32\u0E04\u0E32\u0E15\u0E25\u0E32\u0E14 ~${fair})`, `${buyer.name.en} offers ${offer} for the ${fish.name.en} (market ~${fair})`, `${buyer.name.ms ?? buyer.name.en} tawar ${offer} untuk ${fish.name.ms ?? fish.name.en} (pasaran ~${fair})`),
    options: [
      { label: N(`\u0E02\u0E32\u0E22 ${offer}`, `Sell for ${offer}`, `Jual ${offer}`), icon: "coin" },
      { label: N(`\u0E15\u0E48\u0E2D\u0E40\u0E1B\u0E47\u0E19 ${prices[1]}`, `Ask ${prices[1]}`, `Minta ${prices[1]}`), icon: "coin" },
      { label: N(`\u0E02\u0E32\u0E22\u0E2A\u0E48\u0E07\u0E41\u0E1E\u0E1B\u0E25\u0E32 ${prices[2]}`, `Wholesale ${prices[2]}`, `Borong ${prices[2]}`), icon: "crate" }
    ],
    score: (i) => i === 0 ? offer / fair : i === 1 ? stubborn < 0.55 ? 1 : 0.6 : 0.6,
    after: (i) => onSold(i === 0 ? offer : i === 1 ? stubborn < 0.55 ? prices[1] : offer : prices[2]),
    msg: (i) => i === 1 ? stubborn < 0.55 ? N("\u0E25\u0E39\u0E01\u0E04\u0E49\u0E32\u0E22\u0E2D\u0E21\u0E08\u0E48\u0E32\u0E22", "They agreed", "Mereka setuju") : N(`\u0E25\u0E39\u0E01\u0E04\u0E49\u0E32\u0E44\u0E21\u0E48\u0E22\u0E2D\u0E21 \u0E02\u0E32\u0E22\u0E17\u0E35\u0E48 ${offer}`, `No deal, sold at ${offer}`, `Tak setuju, jual ${offer}`) : N("\u0E02\u0E32\u0E22\u0E41\u0E25\u0E49\u0E27", "Sold", "Terjual")
  }], buyer, 16);
}

// src/shared/shift.ts
var newCareer = () => ({ xp: {}, shifts: {}, earned: 0, lastDay: {} });
function job(doc, id) {
  const j = doc.jobs.find((x) => x.id === id);
  if (!j) throw new Error(`unknown job ${id}`);
  return j;
}
function rankOf(j, xp) {
  let i = 0;
  j.ranks.forEach((r, k) => {
    if (xp >= r.xp) i = k;
  });
  const next = j.ranks[i + 1];
  return { index: i, rank: j.ranks[i], next: next ?? null, toNext: next ? next.xp - xp : 0, progress: next ? (xp - j.ranks[i].xp) / (next.xp - j.ranks[i].xp) : 1 };
}
function canStart(j, minute, day, career, weekday) {
  const s = toMin(j.shift.start), e = toMin(j.shift.end), m = (minute % 1440 + 1440) % 1440;
  if (career && career.lastDay[j.id] === day) return { ok: false, reason: N("\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E17\u0E33\u0E01\u0E30\u0E19\u0E35\u0E49\u0E41\u0E25\u0E49\u0E27 \u0E1E\u0E23\u0E38\u0E48\u0E07\u0E19\u0E35\u0E49\u0E21\u0E32\u0E43\u0E2B\u0E21\u0E48", "Done this shift today, come back tomorrow", "Syif hari ini sudah selesai, datang esok") };
  if (weekday != null && j.shift.days && !j.shift.days.includes(weekday)) return { ok: false, reason: N("\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E07\u0E32\u0E19\u0E19\u0E35\u0E49\u0E2B\u0E22\u0E38\u0E14", "Closed today", "Tutup hari ini") };
  const inWin = s <= e ? m >= s && m <= e - j.shift.taskMinutes : m >= s || m <= e - j.shift.taskMinutes;
  if (inWin) return { ok: true };
  const wait = (s - m + 1440) % 1440;
  return { ok: false, reason: N(`\u0E40\u0E02\u0E49\u0E32\u0E01\u0E30 ${j.shift.start} \u0E19.`, `Shift starts ${j.shift.start}`, `Syif bermula ${j.shift.start}`), opensAt: j.shift.start, wait };
}
var ShiftSession = class {
  constructor(doc, jobId, ctx) {
    __publicField(this, "doc", doc);
    __publicField(this, "ctx", ctx);
    __publicField(this, "job");
    __publicField(this, "r");
    __publicField(this, "minute");
    __publicField(this, "current", null);
    __publicField(this, "done", []);
    __publicField(this, "stock", {});
    __publicField(this, "hold", []);
    __publicField(this, "spot", null);
    __publicField(this, "legs", 0);
    __publicField(this, "finished", false);
    __publicField(this, "payout", null);
    __publicField(this, "plan");
    this.job = job(doc, jobId);
    this.r = mulberry32(seedOf("shift", jobId, ctx.day, ctx.seed));
    this.minute = ctx.minute;
    const cfg = this.job.cfg;
    if (cfg.kind === "seller") for (const s of cfg.stock) this.stock[s.item] = s.n;
    if (cfg.kind === "fisher") for (const c of ctx.carried ?? []) {
      const f = cfg.fish.find((x) => x.item === c.item);
      if (f) for (let k = 0; k < Math.min(c.n, 2); k++) this.hold.push({ item: f.item, name: f.name, price: f.price, at: ctx.minute - 60 });
    }
    this.plan = this.makePlan();
  }
  /** Fixed per-kind order of task types for one shift. */
  makePlan() {
    const n = this.job.shift.tasks, k = this.job.cfg.kind;
    if (k === "driver") return Array.from({ length: Math.min(n, this.job.cfg.stops.length * 2 - 2) }, () => "leg");
    if (k === "teacher") return Array.from({ length: n }, (_, i) => i % 2 ? "grade" : "lesson");
    if (k === "hotel") return Array.from({ length: n }, (_, i) => ["checkin", "clean", "request"][i % 3]);
    if (k === "fisher") return ["spot", "haul", "haul", ...Array.from({ length: Math.max(1, n - 3) }, () => "sell")];
    return Array.from({ length: n }, () => "serve");
  }
  get total() {
    return this.plan.length;
  }
  get index() {
    return this.done.length;
  }
  customers() {
    const all = this.doc.customers.filter((c) => !this.ctx.town || !c.town || c.town === this.ctx.town);
    return all.length ? all : this.doc.customers;
  }
  customer() {
    return pickOne(this.customers(), this.r);
  }
  /** Deal the next task (or null when the shift is over). */
  next() {
    if (this.finished) return null;
    if (this.current && !this.current.done) return this.current;
    if (this.current) this.close(this.current);
    const end = toMin(this.job.shift.end);
    const kind = this.plan[this.index];
    if (!kind || this.index > 0 && this.minute > end + (toMin(this.job.shift.start) > end ? 1440 : 0)) {
      this.finish();
      return null;
    }
    const id = `${this.job.id}#${this.index + 1}`;
    const cfg = this.job.cfg;
    let t = null;
    if (cfg.kind === "driver") {
      const order = [...cfg.stops, ...cfg.stops.slice(0, -1).reverse()];
      const a = order[this.legs % (order.length - 1)], b = order[this.legs % (order.length - 1) + 1];
      const n = cfg.board[0] + Math.floor(this.r() * (cfg.board[1] - cfg.board[0] + 1));
      t = new DriveTask(id, cfg, a.name, b.name, Array.from({ length: Math.max(1, n) }, () => this.customer()), this.r);
      this.legs++;
    } else if (cfg.kind === "seller") {
      const pool = cfg.halal ? this.customers() : this.customers();
      t = sellerTask(id, cfg, this.stock, pickOne(pool, this.r), this.r);
    } else if (cfg.kind === "clinic") t = clinicTask(id, cfg, this.customer(), this.r);
    else if (cfg.kind === "teacher") {
      const kids = this.doc.customers.filter((c) => cfg.pupils ? cfg.pupils.includes(c.id) : c.look === "kid" || c.look === "student");
      t = kind === "lesson" ? lessonTask(id, cfg, this.r, kids) : gradingTask(id, cfg, kids.length ? kids : this.doc.customers, this.r);
    } else if (cfg.kind === "hotel") t = hotelTask(id, cfg, this.customer(), this.r, kind);
    else if (cfg.kind === "fisher") {
      const night = this.minute % 1440 >= 1140 || this.minute % 1440 < 300;
      if (kind === "spot") t = spotTask(id, cfg, night, this.r, (sid) => {
        this.spot = { id: sid, kind: cfg.spots.find((s) => s.id === sid).kind };
      });
      else if (kind === "haul") {
        const sp = this.spot ?? { id: cfg.spots[0].id, kind: cfg.spots[0].kind };
        const tt = new TimingTask(id, N("\u0E25\u0E32\u0E01\u0E2D\u0E27\u0E19", "Haul the net", "Tarik pukat"), N("\u0E01\u0E14 E \u0E15\u0E2D\u0E19\u0E40\u0E02\u0E47\u0E21\u0E2D\u0E22\u0E39\u0E48\u0E43\u0E19\u0E0A\u0E48\u0E2D\u0E07\u0E40\u0E02\u0E35\u0E22\u0E27", "Press E when the needle is in the green", "Tekan E bila jarum di zon hijau"), this.r, (q) => {
          for (const f of haulFish(cfg, sp.kind, night, q, this.r)) {
            this.hold.push({ ...f, at: this.minute });
            tt.gain.items.push({ item: f.item, n: 1 });
          }
        }, 0.8 + this.index * 0.15);
        t = tt;
      } else {
        const fish = this.hold.shift();
        if (!fish) {
          this.plan.splice(this.index);
          this.finish();
          return null;
        }
        const buyer = this.customer();
        const st = sellTask(id, cfg, fish, buyer, this.minute + 60, this.r, (p) => {
          st.gain.sales += p;
        });
        t = st;
      }
    }
    this.current = t;
    return t;
  }
  /** Drive the current task. Returns the task (done or not). */
  update(dt, inp = {}) {
    const t = this.next();
    t?.update(dt, inp);
    return t;
  }
  close(t) {
    this.done.push(t);
    this.minute += this.job.shift.taskMinutes;
    this.current = null;
  }
  /** Quit early: pay for what was done. */
  finish() {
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
    const kept = j.cfg.kind === "fisher" ? sales : j.cfg.kind === "seller" ? Math.round(Math.max(0, sales) * 0.1) : 0;
    const xp = Math.round(scores.reduce((a, s) => a + s * w.xp, 0));
    const after = rankOf(j, xp0 + xp);
    const items = [];
    for (const c of this.hold) {
      const it = items.find((x) => x.item === c.item);
      if (it) it.n++;
      else items.push({ item: c.item, n: 1 });
    }
    if (career) {
      career.xp[j.id] = xp0 + xp;
      career.shifts[j.id] = (career.shifts[j.id] ?? 0) + 1;
      career.lastDay[j.id] = this.ctx.day;
    }
    const total = base + bonus + tips + kept;
    if (career) career.earned += total;
    this.payout = { job: j.id, tasks: this.done.length, avg: Math.round(avg * 100) / 100, base, bonus, tips, sales: kept, total, xp, rankBefore: before.rank.id, rankAfter: after.rank.id, rankUp: after.index > before.index, items, minutes: this.minute - this.ctx.minute, endsAt: hhmm(this.minute) };
    return this.payout;
  }
};
function autoplay(s, skill = 1, seed = 7) {
  const r = mulberry32(seed);
  for (let guard = 0; guard < 4e3 && !s.finished; guard++) {
    const t = s.next();
    if (!t) break;
    if (t instanceof DriveTask && t.mode === "drive") {
      for (let k = 0; k < 2e3 && t.mode === "drive"; k++) {
        const dist = t.L - t.pos, brake = t.v * t.v / (2 * 85);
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

// src/shared/validate.ts
var BANNED = [/พระสงฆ์|หลวงพ่อ|หลวงพี่|บิณฑบาต|(?<![หก])วัด(?!ถุ|ผล|ไข้|ตัว|ความ|อุณหภูมิ|ระยะ)|ศาลพระภูมิ|หิ้งพระ|แท่นบูชา|อัลกุรอาน|กุรอาน/u, /\b(monk|temple|shrine|altar|quran|koran|scripture|prophet)\b/i];
var notHalal = (tags) => Boolean(tags?.some((t) => t === "!halal" || t === "pork" || t === "alcohol"));
var KINDS = ["driver", "seller", "clinic", "teacher", "hotel", "fisher"];
function validateDoc(doc, known = {}) {
  const out = [];
  const err = (path, message) => out.push({ path, message, level: "error" });
  const warn = (path, message) => out.push({ path, message, level: "warning" });
  if (doc.format !== "easyjob/1") err("format", "must be easyjob/1");
  const name = (p, n, thai = false) => {
    if (!n?.th || !n?.en) {
      err(p, "name needs th and en");
      return;
    }
    if (!n.ms) warn(p, "no Malay (ms) text");
    if (thai && !/[\u0E00-\u0E7F]/.test(n.th)) err(p, "th text has no Thai script");
    for (const s of [n.th, n.en, n.ms ?? ""]) for (const b of BANNED) if (b.test(s)) err(p, `content rule: "${s}" (no religious figures, temples, shrines or scripture)`);
  };
  const walk = (p, v) => {
    if (!v || typeof v !== "object") return;
    const o = v;
    if (typeof o.th === "string" && typeof o.en === "string") {
      name(p, o);
      return;
    }
    for (const [k, x] of Object.entries(o)) walk(Array.isArray(v) ? `${p}[${k}]` : `${p}.${k}`, x);
  };
  name("name", doc.name, true);
  const cids = /* @__PURE__ */ new Set();
  doc.customers.forEach((c, i) => {
    if (cids.has(c.id)) err(`customers[${i}]`, `duplicate customer ${c.id}`);
    cids.add(c.id);
    name(`customers[${i}].name`, c.name, true);
    if (known.npcs && !known.npcs.has(c.id)) warn(`customers[${i}].id`, `not an Easy NPC id: ${c.id}`);
  });
  if (!doc.customers.length) err("customers", "needs at least one customer");
  const ids = /* @__PURE__ */ new Set();
  const item = (p, id) => {
    if (known.items && !known.items.has(id)) err(p, `unknown Easy Items id ${id}`);
  };
  doc.jobs.forEach((j, i) => {
    const p = `jobs[${i}]`;
    if (ids.has(j.id)) err(p, `duplicate job ${j.id}`);
    ids.add(j.id);
    if (!KINDS.includes(j.kind)) err(`${p}.kind`, `kind \u2282 ${KINDS.join(", ")}`);
    if (j.cfg.kind !== j.kind) err(`${p}.cfg.kind`, `cfg.kind ${j.cfg.kind} \u2260 ${j.kind}`);
    walk(p, j);
    name(`${p}.name`, j.name, true);
    name(`${p}.blurb`, j.blurb, true);
    const s = j.shift;
    if (!/^\d\d:\d\d$/.test(s.start) || !/^\d\d:\d\d$/.test(s.end)) err(`${p}.shift`, "start / end are HH:MM");
    else if (toMin(s.end) - toMin(s.start) < s.taskMinutes * Math.min(2, s.tasks)) err(`${p}.shift`, "shift too short for its tasks");
    if (!(s.tasks >= 1) || !(s.taskMinutes >= 1)) err(`${p}.shift`, "tasks \u2265 1, taskMinutes \u2265 1");
    if (!j.ranks.length || j.ranks[0].xp !== 0) err(`${p}.ranks`, "first rank starts at 0 xp");
    j.ranks.forEach((r, k) => {
      if (k && (r.xp <= j.ranks[k - 1].xp || r.pay < j.ranks[k - 1].pay)) err(`${p}.ranks[${k}]`, "xp and pay must rise");
    });
    if (j.wage.base < 0 || j.wage.perTask < 0 || j.wage.xp <= 0) err(`${p}.wage`, "base, perTask \u2265 0; xp > 0");
    const pl = j.place;
    if (pl.kind === "room" && known.rooms && !known.rooms.has(pl.id)) err(`${p}.place`, `unknown Easy Interior room type ${pl.id}`);
    if (pl.kind === "stop" && known.stops && !known.stops.has(pl.id)) err(`${p}.place`, `unknown Easy Activity stop ${pl.id}`);
    if (pl.kind === "pier" && known.stops && !known.stops.has(pl.id)) err(`${p}.place`, `unknown Easy Activity pier ${pl.id}`);
    const c = j.cfg;
    if (c.kind === "driver") {
      const r = known.routes?.get(c.route);
      if (known.routes && !r) err(`${p}.cfg.route`, `unknown Easy Activity route ${c.route}`);
      if (c.stops.length < 2) err(`${p}.cfg.stops`, "a route needs 2+ stops");
      if (r) c.stops.forEach((st, k) => {
        if (!r.includes(st.id)) err(`${p}.cfg.stops[${k}]`, `${st.id} is not on ${c.route}`);
      });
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
      c.cases.forEach((k, n) => {
        if (!dx.has(k.dx)) err(`${p}.cfg.cases[${n}].dx`, `unknown dx ${k.dx}`);
        if (!care.has(k.care)) err(`${p}.cfg.cases[${n}].care`, `unknown care ${k.care}`);
      });
    }
    if (c.kind === "teacher") (c.pupils ?? []).forEach((id, n) => {
      if (!cids.has(id)) err(`${p}.cfg.pupils[${n}]`, `unknown customer ${id}`);
    });
    if (c.kind === "teacher") c.subjects.forEach((sub, n) => {
      if (sub.questions.length < 3) err(`${p}.cfg.subjects[${n}]`, "3+ questions");
      sub.questions.forEach((q, m) => {
        if (q.wrong.length < 2) err(`${p}.cfg.subjects[${n}].questions[${m}]`, "2+ wrong answers");
      });
    });
    if (c.kind === "hotel") {
      const am = new Set(c.amenities.map((a) => a.id));
      c.requests.forEach((q, n) => {
        if (!am.has(q.need)) err(`${p}.cfg.requests[${n}]`, `unknown amenity ${q.need}`);
      });
      if (c.rooms.length < 3 || c.clean.length < 3 || c.amenities.length < 3) err(`${p}.cfg`, "3+ rooms, cleaning steps and amenities");
    }
    if (c.kind === "fisher") {
      if (known.boats && !known.boats.has(c.trip)) err(`${p}.cfg.trip`, `unknown Easy Activity boat trip ${c.trip}`);
      c.fish.forEach((f, n) => {
        item(`${p}.cfg.fish[${n}]`, f.item);
        const tags = known.items?.get(f.item);
        if (notHalal(tags)) err(`${p}.cfg.fish[${n}]`, `${f.item} is not halal`);
      });
    }
  });
  return out;
}

// src/shared/i18n.ts
var tr = (n, l = "th") => n ? (l === "ms" ? n.ms ?? n.en : l === "en" ? n.en : n.th) ?? n.th : "";
var UI = {
  board: { th: "\u0E01\u0E23\u0E30\u0E14\u0E32\u0E19\u0E2B\u0E32\u0E07\u0E32\u0E19", en: "Job board", ms: "Papan kerja" },
  shift: { th: "\u0E01\u0E30\u0E07\u0E32\u0E19", en: "Shift", ms: "Syif" },
  wage: { th: "\u0E04\u0E48\u0E32\u0E41\u0E23\u0E07", en: "Wage", ms: "Upah" },
  rank: { th: "\u0E23\u0E30\u0E14\u0E31\u0E1A", en: "Rank", ms: "Pangkat" },
  start: { th: "\u0E40\u0E23\u0E34\u0E48\u0E21\u0E07\u0E32\u0E19", en: "Start", ms: "Mula" },
  quit: { th: "\u0E40\u0E25\u0E34\u0E01\u0E01\u0E30", en: "End shift", ms: "Tamat syif" },
  paid: { th: "\u0E23\u0E31\u0E1A\u0E04\u0E48\u0E32\u0E41\u0E23\u0E07", en: "Paid", ms: "Dibayar" },
  rankUp: { th: "\u0E40\u0E25\u0E37\u0E48\u0E2D\u0E19\u0E02\u0E31\u0E49\u0E19!", en: "Promoted!", ms: "Naik pangkat!" },
  hold: { th: "\u0E01\u0E14\u0E04\u0E49\u0E32\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E23\u0E48\u0E07 \u0E1B\u0E25\u0E48\u0E2D\u0E22\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E1A\u0E23\u0E01 \u0E08\u0E2D\u0E14\u0E43\u0E2B\u0E49\u0E15\u0E23\u0E07\u0E1B\u0E49\u0E32\u0E22", en: "Hold to drive, release to brake, stop on the mark", ms: "Tekan untuk pandu, lepas untuk brek, berhenti di tanda" }
};
export {
  BANNED,
  DriveTask,
  N,
  ShiftSession,
  Task,
  TimingTask,
  UI,
  autoplay,
  canStart,
  clinicTask,
  daypart,
  gradingTask,
  haulFish,
  hhmm,
  hotelTask,
  job,
  lessonTask,
  mulberry32,
  newCareer,
  notHalal,
  pickOne,
  rankOf,
  seedOf,
  sellTask,
  sellerTask,
  shuffle,
  spotTask,
  spotValue,
  toMin,
  tr,
  validateDoc,
  weighted
};
