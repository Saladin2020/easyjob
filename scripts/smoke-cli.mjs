/** CLI smoke: every command runs on the sample and the Pixi export has its files. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
const run = (...a) => execFileSync(process.execPath, ["dist/cli.js", ...a], { encoding: "utf8" });
const out = mkdtempSync(path.join(tmpdir(), "easyjob-smoke-"));
try {
  const must = (s, what) => { if (!s.includes(what)) throw new Error(`expected "${what}" in:\n${s}`); };
  must(run("check"), "OK");
  must(run("info"), "songthaew_driver");
  must(run("jobs"), "พยาบาลห้องตรวจ");
  must(run("jobs", "--lang", "ms"), "Nelayan pantai");
  must(run("ranks", "--job", "fisher", "--xp", "200"), '"skipper"');
  must(run("open", "--job", "school_teacher", "--time", "06:00"), '"opensAt": "07:30"');
  for (const j of ["songthaew_driver", "stall_seller", "clinic_nurse", "school_teacher", "hotel_staff", "fisher"]) must(run("simulate", "--job", j, "--shifts", "2"), '"total"');
  must(run("init", "--workspace", path.join(out, "ws")), "three_towns.easyjob.json");
  must(run("init", "--workspace", path.join(out, "ws")), "already initialised");
  run("render", "--out", path.join(out, "sheet.png"));
  must(run("export", "--preset", "pixi", "--out", path.join(out, "pixi")), "exported 5 files");
  for (const f of ["ws/jobs/three_towns.easyjob.json", "ws/exports", "sheet.png", "pixi/atlas.png", "pixi/atlas.json", "pixi/easyjob-pixi.js", "pixi/easyjob-core.js", "pixi/three_towns.easyjob.json"]) if (!existsSync(path.join(out, f))) throw new Error(`missing ${f}`);
  console.log("easyjob CLI smoke OK");
} finally {
  rmSync(out, { recursive: true, force: true });
}
