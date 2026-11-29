// Easy Job · PixiJS v8 runtime. MIT. Sprites are CC0 code-made pixel art from the Easy Job atlas.
//   const jobs = await loadJobs(PIXI, "job/", "three_towns");
//   jobs.board(jobId) → street sprite (anchor bottom-centre) · jobs.shift(jobId, ctx) → core.ShiftSession
//   const figure = await jobs.figures((k) => `characters/${k}.png`, ["job_hijab", "job_w_fisher", …]) → pass as view({ figure }) for full side-view characters
//   const v = jobs.view({ parent, W, H, text, panel, locale, iconFor, figure }) → v.task(session) / v.card(spec) / v.update(dt, input) / v.key(k) / v.destroy()
//   `text(str, {x, y, size, fill, maxW, maxLines, align})` and `panel({x, y, w, h})` are optional (Easy Font / Easy UI); fallbacks use PIXI.Text / Graphics.
import * as core from "./easyjob-core.js";
export * from "./easyjob-core.js";

export async function loadJobs(PIXI, base = "job/", id = "three_towns") {
  const join = (f) => (base.endsWith("/") ? base : base + "/") + f;
  const [doc, atlas] = await Promise.all([fetch(join(`${id}.easyjob.json`)).then((r) => r.json()), fetch(join("atlas.json")).then((r) => r.json())]);
  const sheet = await PIXI.Assets.load(join("atlas.png"));
  sheet.source.scaleMode = "nearest";
  const cache = new Map();
  const has = (name) => Boolean(atlas.frames[name]);
  const tex = (name) => {
    if (!cache.has(name)) { const f = atlas.frames[name]; cache.set(name, f ? new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) }) : PIXI.Texture.EMPTY); }
    return cache.get(name);
  };
  const sprite = (name, ax = 0.5, ay = 1) => { const s = new PIXI.Sprite(tex(name)); s.anchor.set(ax, ay); return s; };
  const job = (jid) => core.job(doc, jid);
  const board = (jid) => { const j = job(jid); const s = sprite(`board_${j.kind}`); s.jobId = jid; return s; };
  const shift = (jid, ctx) => new core.ShiftSession(doc, jid, ctx);

  function view(o) {
    const L = o.locale ?? "th", T = (n) => core.tr(n, L);
    const W = o.W ?? 480, H = o.H ?? 270;
    const box = { x: o.x ?? 20, y: o.y ?? 14, w: o.w ?? W - 40, h: o.h ?? H - 34 };
    const root = new PIXI.Container();
    o.parent.addChild(root);
    const mkText = (s, a) => {
      if (o.text) return o.text(s, a);
      const t = new PIXI.Text({ text: s, style: { fontFamily: "sans-serif", fontSize: a.size ?? 10, fill: a.fill ?? 0xf7ebd3, wordWrap: Boolean(a.maxW), wordWrapWidth: a.maxW ?? 999 } });
      t.position.set(a.x, a.y); if (a.align === "center") t.anchor.set(0.5, 0); if (a.align === "right") t.anchor.set(1, 0);
      t.setText = (x) => { t.text = x; }; t.lines = 1; t.lineStep = () => 12; return t;
    };
    const mkPanel = (r) => o.panel ? o.panel(r) : new PIXI.Graphics().roundRect(r.x, r.y, r.w, r.h, 4).fill({ color: 0x2a1c16, alpha: 0.94 }).roundRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 4).stroke({ width: 1, color: 0xd8b070 });
    const icon = (id) => { if (id && has(id)) return sprite(id, 0, 0.5); const s = o.iconFor?.(id); if (s) { s.anchor?.set?.(0, 0.5); return s; } return null; };
    const V = { root, sel: 0, mode: null, rows: [], key: "", session: null, spec: null, picked: null };
    let dyn = null, fb = null, timer = null, layer = null;
    function clear() { root.removeChildren().forEach((c) => c.destroy({ children: true })); V.rows = []; dyn = fb = timer = layer = null; }
    function header(title, ic, right, sub) {
      // dim the game behind the panel and give the panel a solid body so HUD / street text never shows through
      if (o.dim !== false) root.addChild(new PIXI.Graphics().rect(0, 0, W, H).fill({ color: 0x0d0806, alpha: 0.5 }));
      root.addChild(mkPanel(box));
      root.addChild(new PIXI.Graphics().rect(box.x + 4, box.y + 4, box.w - 8, box.h - 8).fill({ color: 0x241811, alpha: 0.9 }));
      let x = box.x + 10;
      const ii = icon(ic); if (ii) { ii.position.set(x, box.y + 16); root.addChild(ii); x += 20; }
      // right column: counter / time on the first row, the rank (can be long) on its own row with a wide box
      const rw = right ? (sub ? 176 : 130) : 0;
      root.addChild(mkText(title, { x, y: box.y + 8, fill: 0xffd27a, maxW: box.x + box.w - 12 - rw - x }));
      if (right) root.addChild(mkText(right, { x: box.x + box.w - 10, y: box.y + (sub ? 3 : 9), size: 9, fill: 0xc8c0b0, align: "right", maxW: rw }));
      if (sub) { const st = mkText(sub, { x: box.x + box.w - 10, y: box.y + 17, size: 9, fill: 0xe8d6a8, align: "right", maxW: rw }); st.__rank = true; root.addChild(st); }
    }
    /** Rows of options: icon + label, ▶ marks the selection, tap / click to choose. */
    function options(opts, y0, step = 21, x0 = box.x + 12, w = box.w - 24) {
      V.rows = opts.map((op, i) => {
        const rowH = step;
        const c = new PIXI.Container();
        c.position.set(x0, y0 + i * step);
        const bg = new PIXI.Graphics();
        c.addChild(bg);
        let tx = 14;
        const ii = icon(op.icon); if (ii) { ii.position.set(tx, step / 2 - 1); c.addChild(ii); tx += (ii.width || 14) + 4; }
        const t = mkText(op.text ?? T(op.label), { x: tx, y: Math.round(step / 2 - 8), size: 9, maxW: w - tx - 6 });
        c.addChild(t);
        c.eventMode = "static"; c.cursor = "pointer";
        c.hitArea = new PIXI.Rectangle(0, 0, w, step - 2);
        c.on("pointertap", () => { V.sel = i; paintSel(); V.confirm(); });
        c.bgDraw = (on) => bg.clear().roundRect(0, 0, w, step - 2, 3).fill({ color: on ? 0x6a4a2a : 0x3a2a20, alpha: on ? 0.95 : 0.6 }).roundRect(3, step / 2 - 4, 6, 6, 1).fill(on ? 0xffd27a : 0x5a4636);
        root.addChild(c);
        return c;
      });
      paintSel();
    }
    function paintSel() { V.rows.forEach((r, i) => r.bgDraw(i === V.sel)); }
    function footer(s, color = 0xc8c0b0) { fb = mkText(s, { x: box.x + 12, y: box.y + box.h - 18, size: 9, fill: color, maxW: box.w - 24 }); root.addChild(fb); }

    // ---- full Easy Sprite characters: o.figure(key, dir) → Sprite (48 px frame, anchor 0.5 / 1) or null (busts only)
    const WALL = { driver: 0x3a2622, seller: 0x1f3a2c, clinic: 0x1e3446, teacher: 0x1f3a2f, hotel: 0x3a301a, fisher: 0x1c3550 };
    const figKey = (c) => c.sprite ?? `job_${c.look}`;
    const fig = (key, dir = "right") => o.figure?.(key, dir) ?? null;
    /** A small stage: tinted wall, wooden floor, the people on it at 2×. Returns true when any figure was drawn. */
    function stage(who, kind, x, y, w, h) {
      const keys = who.length ? who.map(figKey) : [`job_w_${kind}`];
      const figs = keys.map((k) => fig(k)).filter(Boolean);
      if (!figs.length) return false;
      const g = new PIXI.Graphics();
      g.roundRect(x, y, w, h, 3).fill({ color: WALL[kind] ?? 0x2a1c16, alpha: 0.95 }).roundRect(x, y, w, h, 3).stroke({ width: 1, color: 0x6a4c30 })
        .rect(x + 1, y + h - 22, w - 2, 21).fill(0x3b2a1c).rect(x + 1, y + h - 22, w - 2, 2).fill(0x6a4c30);
      for (let k = 6; k < w - 2; k += 14) g.rect(x + k, y + h - 20, 1, 19).fill({ color: 0x2a1c12, alpha: 0.6 });
      root.addChild(g);
      if (has(`icon_${kind}`)) { const ic = sprite(`icon_${kind}`, 0, 0); ic.position.set(x + 6, y + 6); ic.alpha = 0.55; root.addChild(ic); }
      const n = figs.length, gap = n === 1 ? 0 : n === 2 ? 40 : 30;
      figs.forEach((f, i) => {
        const cx = x + w / 2 + (i - (n - 1) / 2) * gap, feet = y + h - 9;
        root.addChild(new PIXI.Graphics().ellipse(cx, feet + 1, 15, 3).fill({ color: 0x120a06, alpha: 0.45 }));
        f.scale.set(2); f.position.set(cx, feet + 12); root.addChild(f);
      });
      return true;
    }

    /** Render the session's current task. */
    function drawTask() {
      const s = V.session, t = s.current;
      clear();
      if (!t) return;
      const j = s.job, rk = core.rankOf(j, s.ctx.career?.xp[j.id] ?? 0);
      header(T(t.title), `icon_${j.kind}`, `${s.index + 1}/${s.total}`, T(rk.rank.name));
      timer = new PIXI.Graphics(); root.addChild(timer);
      let y = box.y + 42;
      const who = t.who ? t.who() : t.customer ? [t.customer] : [];
      if (t.mode === "drive") {
        root.addChild(mkText(T(core.UI.hold), { x: box.x + 12, y, size: 9, fill: 0xf7ebd3, maxW: 290, maxLines: 2 }));
        layer = new PIXI.Container(); root.addChild(layer);
        const ry = box.y + 144, rx0 = box.x + 30, rx1 = box.x + box.w - 44;
        const bandTop = box.y + 62;
        const msk = new PIXI.Graphics().rect(box.x + 8, bandTop, box.w - 16, 142).fill(0xffffff); layer.addChild(msk); layer.mask = msk;
        const road = new PIXI.Graphics(); layer.addChild(road);
        road.rect(box.x + 8, bandTop, box.w - 16, ry - bandTop).fill({ color: WALL.driver, alpha: 0.6 }).rect(box.x + 8, ry - 10, box.w - 16, 10).fill(0x5a4a3c)
          .rect(box.x + 8, ry, box.w - 16, 16).fill(0x4a4a52).rect(box.x + 8, ry + 7, box.w - 16, 1).fill({ color: 0xe8e0c8, alpha: 0.6 });
        const z0 = rx0 + ((t.L - t.zone) / (t.L + 30)) * (rx1 - rx0), z1 = rx0 + ((t.L + t.zone) / (t.L + 30)) * (rx1 - rx0), zc = (z0 + z1) / 2;
        road.rect(z0, ry - 2, z1 - z0, 20).fill({ color: 0x6cd470, alpha: 0.35 });
        // the riders wait on the kerb behind the lane (the van drives past in front of them), beside the stop sign
        who.slice(0, 2).forEach((c, i) => { const f = fig(figKey(c), "left"); if (f) { f.scale.set(2); f.position.set(zc + 22 + i * 22, ry - 2 + 12); layer.addChild(f); } });
        const sign = sprite("stop_sign", 0.5, 1); sign.scale.set(2); sign.position.set(zc - 10, ry - 2); layer.addChild(sign);
        const van = sprite("van", 0.5, 1); van.scale.set(3); layer.addChild(van);
        const sp = new PIXI.Graphics(); layer.addChild(sp);
        dyn = () => { van.position.set(rx0 + (t.pos / (t.L + 30)) * (rx1 - rx0), ry + 14); sp.clear().rect(box.x + 12, ry + 24, 120, 6).fill(0x2e1a12).rect(box.x + 13, ry + 25, Math.round(118 * (t.v / 70)), 4).fill(t.v > 50 ? 0xf6c840 : 0x6cb455); };
        dyn();
      } else if (t.mode === "timing") {
        root.addChild(mkText(T(t.step.prompt), { x: box.x + 12, y, size: 9, maxW: box.w - 24, maxLines: 2 }));
        layer = new PIXI.Graphics(); root.addChild(layer);
        const gx = box.x + 30, gw = box.w - 60, gy = box.y + 72;
        // sea strip, a code-drawn hull and the fisher standing on it
        const sea = new PIXI.Graphics();
        sea.roundRect(box.x + 10, box.y + 158, box.w - 20, 38, 3).fill(WALL.fisher);
        for (let k = 0; k < 9; k++) sea.rect(box.x + 24 + k * 46, box.y + 166 + (k % 2) * 9, 18, 2).fill({ color: 0x6fb4e0, alpha: 0.7 });
        const bx = box.x + box.w / 2;
        sea.poly([bx - 52, box.y + 168, bx + 52, box.y + 168, bx + 40, box.y + 186, bx - 40, box.y + 186]).fill(0x8a5a34).rect(bx - 52, box.y + 168, 104, 3).fill(0xc89a62).rect(bx - 40, box.y + 180, 80, 2).fill(0x5e3a22);
        root.addChild(sea);
        const f = fig("job_w_fisher"); if (f) { f.scale.set(2); f.position.set(bx - 6, box.y + 168 + 12); root.addChild(f); }
        dyn = () => layer.clear().rect(gx, gy, gw, 14).fill(0x2e1a12).rect(gx + gw * t.zone[0], gy + 1, gw * (t.zone[1] - t.zone[0]), 12).fill(0x6cd470).rect(gx + gw * t.x - 1, gy - 4, 3, 22).fill(0xffffff);
        dyn();
      } else {
        const step = t.step;
        const hasStage = o.figure && stage(who, j.kind, box.x + 6, y, 96, 98);
        const left = hasStage ? 108 : 0;
        const hasBust = t.customer && t.mode === "choice";
        if (hasBust) { const b = sprite(`bust_${t.customer.look}`, 0, 0); b.scale.set(2); b.position.set(box.x + 10 + left, y); root.addChild(b); }
        const px = box.x + (hasBust ? 64 : 12) + left;
        const pr = mkText(T(step.prompt), { x: px, y, size: 9, maxW: box.x + box.w - 12 - px, maxLines: 3 });
        root.addChild(pr);
        if (step.icon && has(step.icon)) { const si = sprite(step.icon, 1, 0); si.position.set(box.x + box.w - 10, y + 30); root.addChild(si); }
        const oy = Math.max(box.y + 98, y + 2 + (pr.lines ?? 3) * (pr.lineStep?.() ?? 12) + 6);
        V.sel = Math.min(V.sel, step.options.length - 1);
        options(step.options, oy, Math.min(21, Math.floor((box.y + box.h - 22 - oy) / Math.max(1, step.options.length))), box.x + 12 + left, box.w - 24 - left);
      }
      if (t.last) footer(T(t.last.msg), t.last.ok ? 0xb8f0a0 : 0xffb090);
      else footer(t.mode === "choice" ? (L === "th" ? "↑↓ เลือก · E ตกลง · Esc เลิกกะ" : L === "ms" ? "↑↓ pilih · E OK · Esc tamat syif" : "↑↓ select · E OK · Esc end shift") : "Esc", 0xc8c0b0);
    }
    function drawTimer() {
      const t = V.session?.current;
      if (!timer || !t) return;
      const k = t.mode === "drive" ? Math.max(0, 1 - t.t / 30) : Math.max(0, t.left / t.limit);
      timer.clear().rect(box.x + 10, box.y + 33, box.w - 20, 3).fill(0x2e1a12).rect(box.x + 10, box.y + 33, Math.round((box.w - 20) * k), 3).fill(k < 0.3 ? 0xff7070 : 0xffd27a);
    }
    V.task = (session) => { V.mode = "task"; V.session = session; V.spec = null; V.key = ""; V.sel = 0; session.next(); V.refresh(); };
    V.refresh = () => {
      const s = V.session; if (!s) return;
      const t = s.current;
      const key = t ? `${t.id}:${t.stage}:${t.mode}:${t.done}` : "none";
      if (key !== V.key) { V.key = key; if (t && !t.done) drawTask(); else if (t?.last && fb) fb.setText(T(t.last.msg)); }
      drawTimer();
    };
    /** Generic card: { title, icon, lines: [str], options: [{text, icon, value}], foot, onPick(value) } (job board / payout). */
    V.card = (spec) => {
      V.mode = "card"; V.spec = spec; V.session = null; V.sel = spec.sel ?? 0;
      clear();
      header(spec.title, spec.icon, spec.right);
      let y = box.y + 32;
      for (const ln of spec.lines ?? []) {
        const s = typeof ln === "string" ? { text: ln } : ln;
        const tt = mkText(s.text, { x: box.x + 12 + (s.icon ? 16 : 0), y, size: 9, fill: s.fill ?? 0xf7ebd3, maxW: box.w - 24 - (s.icon ? 16 : 0), maxLines: s.lines ?? 1 });
        if (s.icon) { const ii = icon(s.icon); if (ii) { ii.position.set(box.x + 12, y + 7); root.addChild(ii); } }
        root.addChild(tt); y += (tt.lines ?? 1) * (tt.lineStep?.() ?? 12) + 3;
        if (s.bar != null) { const g = new PIXI.Graphics().rect(box.x + 12, y, 140, 4).fill(0x2e1a12).rect(box.x + 12, y, Math.round(140 * s.bar), 4).fill(0x7ad0ff); root.addChild(g); y += 8; }
      }
      if (spec.options?.length) options(spec.options, Math.max(y + 4, box.y + box.h - 24 - spec.options.length * 21));
      if (spec.foot) footer(spec.foot);
    };
    V.move = (d) => { if (!V.rows.length) return; V.sel = (V.sel + d + V.rows.length) % V.rows.length; paintSel(); };
    V.confirm = () => {
      if (V.mode === "card") { const op = V.spec.options?.[V.sel]; if (op) V.spec.onPick?.(op.value, op); return; }
      const t = V.session?.current;
      if (!t || t.mode !== "choice" || t.done) return;
      const out = t.choose(V.sel);
      V.sel = 0;
      V.picked = out;
      o.onChoose?.(out, t);
      V.refresh();
    };
    /** Per frame: input = { hold, press }. */
    V.update = (dt, inp = {}) => {
      if (V.mode !== "task" || !V.session) return;
      const t = V.session.current;
      if (!t) return;
      const before = t.mode;
      t.update(dt, inp);
      if (t.mode !== before) V.key = "";
      dyn?.();
      V.refresh();
    };
    V.keyDown = (k) => {
      if (k === "arrowup" || k === "w") return V.move(-1), true;
      if (k === "arrowdown" || k === "s") return V.move(1), true;
      if (k === "e" || k === "enter" || k === " ") return V.confirm(), true;
      return false;
    };
    V.destroy = () => root.destroy({ children: true });
    return V;
  }

  /** Easy Sprite side-view sheets (48 px frames; row 0 faces right, 1 left, 2 front): figures(urlFor, keys) → (key, dir) => Sprite | null */
  async function figures(urlFor, keys) {
    const tex = {};
    await Promise.all([...new Set(keys)].map(async (k) => { try { const t = await PIXI.Assets.load(urlFor(k)); t.source.scaleMode = "nearest"; tex[k] = t; } catch { /* missing sheet: busts only */ } }));
    const row = { right: 0, left: 1, front: 2 };
    return (key, dir = "right") => {
      const t = tex[key]; if (!t) return null;
      const s = new PIXI.Sprite(new PIXI.Texture({ source: t.source, frame: new PIXI.Rectangle(0, (row[dir] ?? 0) * 48, 48, 48) }));
      s.anchor.set(0.5, 1); s.__fig = `${key}:${dir}`; return s;
    };
  }

  return { doc, core, atlas, tex, sprite, has, job, board, shift, view, figures };
}
