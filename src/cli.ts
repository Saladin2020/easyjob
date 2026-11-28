#!/usr/bin/env node
/** Easy Job CLI: jobs, ranks, shift windows, shift simulations, validation against the other Easy tools, export. */
import { Command } from "commander";
import path from "node:path";
import { ShiftSession, autoplay, canStart, newCareer, rankOf, toMin, tr, validateDoc, type Locale } from "./shared/core.js";
import { exportPixi, initWorkspace, knownRefs, loadDoc, renderSheet } from "./lib/export.js";

const prog = new Command("easyjob").description("Job / profession simulation for Easy Suite games: shifts, task minigames, wages, skill ranks").version("0.1.0");
const docOpt = (c: Command) => c.option("--doc <file>", "easyjob/1 document (default: the three-towns sample)");
const json = (o: unknown) => console.log(JSON.stringify(o, null, 2));

docOpt(prog.command("info").description("Summary of a document")).action(async (o) => {
  const d = await loadDoc(o.doc);
  json({ id: d.id, name: d.name, customers: d.customers.map((c) => c.id), jobs: d.jobs.map((j) => `${j.id}:${j.kind}@${j.place.town}/${j.place.kind}:${j.place.id}`) });
});
docOpt(prog.command("check").description("Validate (optionally against Easy Items / NPC / Activity / Interior files)")
  .option("--items <dir>", "folder of *.easyitems.json (or one file)").option("--npc <file>", "*.easynpc.json with villagers").option("--activity <file>", "*.easyactivity.json (routes, stops, boats)").option("--rooms <file>", "Easy Interior building-interiors.json")).action(async (o) => {
  const d = await loadDoc(o.doc);
  const issues = validateDoc(d, await knownRefs(o));
  for (const i of issues) console.log(`${i.level === "error" ? "ERROR" : "warn "} ${i.path}: ${i.message}`);
  const n = issues.filter((i) => i.level === "error").length;
  console.log(n ? `${n} error(s)` : "OK");
  process.exitCode = n ? 1 : 0;
});
docOpt(prog.command("jobs").description("Job board: shift hours, wage, ranks").option("--lang <l>", "th|en|ms", "th")).action(async (o) => {
  const L = o.lang as Locale;
  for (const j of (await loadDoc(o.doc)).jobs) console.log(`${j.id.padEnd(17)} ${tr(j.name, L)} · ${j.shift.start}–${j.shift.end} · ${j.shift.tasks} tasks · base ${j.wage.base} + ${j.wage.perTask}/task · ${j.ranks.map((r) => tr(r.name, L)).join(" → ")}`);
});
docOpt(prog.command("ranks").description("Rank for an XP total").requiredOption("--job <id>", "job").option("--xp <n>", "xp", "0")).action(async (o) => {
  const d = await loadDoc(o.doc);
  const j = d.jobs.find((x) => x.id === o.job);
  if (!j) { console.error(`unknown job ${o.job}`); process.exitCode = 1; return; }
  const r = rankOf(j, Number(o.xp));
  json({ rank: r.rank.id, name: r.rank.name, pay: r.rank.pay, next: r.next?.id ?? null, toNext: r.toNext });
});
docOpt(prog.command("open").description("Can a shift start at this time?").requiredOption("--job <id>", "job").option("--time <hh:mm>", "clock", "08:00").option("--weekday <n>", "0 = Sun … 6 = Sat")).action(async (o) => {
  const d = await loadDoc(o.doc);
  const j = d.jobs.find((x) => x.id === o.job);
  if (!j) { console.error(`unknown job ${o.job}`); process.exitCode = 1; return; }
  json(canStart(j, toMin(o.time), 1, undefined, o.weekday != null ? Number(o.weekday) : undefined));
});
docOpt(prog.command("simulate").description("Autoplay shifts and print the payouts").requiredOption("--job <id>", "job").option("--shifts <n>", "shifts", "1").option("--skill <0..1>", "player skill", "1").option("--time <hh:mm>", "start", "08:00").option("--seed <n>", "seed", "1")).action(async (o) => {
  const d = await loadDoc(o.doc);
  const career = newCareer();
  const rows = [];
  for (let i = 0; i < Number(o.shifts); i++) {
    const s = new ShiftSession(d, o.job, { minute: toMin(o.time), day: i + 1, seed: Number(o.seed) + i, career });
    rows.push(autoplay(s, Number(o.skill), Number(o.seed) * 31 + i));
  }
  json({ shifts: rows, career });
});
prog.command("render").description("Contact sheet PNG of every sprite").requiredOption("--out <png>", "output").option("--scale <n>", "scale", "3").action(async (o) => {
  await renderSheet(path.resolve(o.out), Number(o.scale));
  console.log(`wrote ${o.out}`);
});
docOpt(prog.command("export").description("Write the Pixi runtime folder").option("--preset <p>", "pixi", "pixi").requiredOption("--out <dir>", "output folder")).action(async (o) => {
  if (o.preset !== "pixi") { console.error("only --preset pixi (Godot is a known gap)"); process.exitCode = 1; return; }
  const files = await exportPixi(await loadDoc(o.doc), path.resolve(o.out));
  console.log(`exported ${files.length} files to ${o.out}: ${files.join(", ")}`);
});
prog.command("init").description("Create a workspace: jobs/ with the sample documents (existing files kept) + exports/").option("--workspace <dir>", "workspace folder (default: EASYJOB_WORKSPACE or the current folder)").action(async (o) => {
  const ws = path.resolve(o.workspace ?? process.env.EASYJOB_WORKSPACE ?? process.cwd());
  const files = await initWorkspace(ws);
  console.log(`workspace ${ws}: ${files.length ? files.join(", ") : "already initialised"}`);
});
prog.command("mcp").description("Run the MCP server (stdio; --http --port 9011)").allowUnknownOption().action(async () => { await import("./mcp/server.js"); });
await prog.parseAsync();
