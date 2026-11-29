# Easy Job

Job and profession simulation for Easy Suite games, as data + a small engine + code-made pixel sprites.
One shared core for every job: **shifts on the game clock** (start / end, weekdays, once per game day),
a **task loop** of short minigames, **wages** (base × rank pay + per-task bonus + tips, or takings),
**skill XP and rank-ups**, and **customers drawn from Easy NPC villagers**.

| Job (sample) | Where | Tasks |
| --- | --- | --- |
| คนขับรถสองแถว songthaew driver | Easy Activity route `songthaew_1`, stop `st_bnd` | drive to the next stop and stop on the mark (hold = go, release = brake), on-time score, give change |
| แม่ค้าแผงฮาลาล halal stall seller | Easy Scene `halal_stall` | pick what the villager asks for, choose a price (dear prices can lose the sale), restock what sold out; halal-only stock is validated |
| พยาบาลห้องตรวจ clinic nurse | Easy Interior `hospital` | triage (green / yellow / red), pick the likely cause from the clues, choose care (non-graphic) |
| ครูโรงเรียน teacher | Easy Interior `school` (Mon–Fri) | lessons (maths, Thai, English, Malay, science questions) and grading answer sheets ✓ / ✗ |
| พนักงานโรงแรม hotel staff | Easy Interior `hotel` | check-in (right key), make up a room in the right order, guest requests (incl. a halal meal box) |
| ชาวประมง fisher | Easy Activity boat `sea_trip` from `pier_kb` | pick the fishing ground (fish table by night / day), haul the net (timing), sell each catch (accept / haggle / wholesale; prices drop as the fish sits) |

- **CLI:** `node dist/cli.js info | check | jobs | ranks | open | simulate | render | export --preset pixi | init | mcp`
- **Cross-checks:** `check --items <dir|easyitems.json> --npc village.easynpc.json --activity three_towns.easyactivity.json --rooms building-interiors.json`
  (item ids, halal-only stalls with the Easy Items rule, villager ids, routes / stops / boat trips, room types; content rules: no temple / monk / shrine / scripture text, Thai names in Thai script).
- **MCP:** `src/mcp/server.ts` (stdio, or `--http --port 9011`): `job_info`, `shift_open`, `simulate_shifts`, `export_pixi`.
- **Text:** every string is `{ th, en, ms }` (Thai script / English / Malay); `tr(name, locale)`.

## Pixi runtime

```js
import { loadJobs } from "./job/easyjob-pixi.js";
const jobs = await loadJobs(PIXI, "job/", "three_towns");
street.addChild(Object.assign(jobs.board("clinic_nurse"), { x: 1850, y: groundY }));
const career = saved?.career ?? jobs.core.newCareer();
const open = jobs.core.canStart(jobs.job("clinic_nurse"), clock.minute, clock.day, career);
const shift = jobs.shift("clinic_nurse", { minute: clock.minute, day: clock.day, seed, career, town });
const v = jobs.view({ parent: uiLayer, W: 480, H: 270, text: ftext, panel: (r) => ui.panel(r), locale: "th" });
v.task(shift);                       // per frame: v.update(dt, { hold, press }); keys: v.keyDown(k); tap rows to answer
// when shift.current.done → shift.next(); null → shift.finish() → payout { total, xp, rankUp, … }
```

Godot export is a known gap (same as Easy Activity). All art is original and made from code (CC0); code MIT.

## Full characters on the task stage (M7)

Task scenes show people as full Easy Sprite side-view characters (2×) on a small stage, next to the bust portrait in the dialog:
customers, riders waiting at the stop, pupils (lessons and grading), patients, guests and buyers; the worker stands alone when no one
is served (restocking, cleaning rooms, the fishing grounds, the net haul). Each `Customer` may name an Easy Sprite project in `sprite`
(default `job_<look>`); workers use `job_w_<kind>`. `samples/people/*.json` are the Easy Sprite projects used by the demo
(`easysprite compose … --view side --export --preset native`; 48 px frames, row 0 faces right, 1 left, 2 front).

```js
const figure = await jobs.figures((k) => `characters/${k}.png`, ["job_hijab", "job_w_fisher"]);
const view = jobs.view({ parent, text, panel, figure });   // without `figure` the busts alone are drawn
```

`Task.who()` lists the people on stage (max 3). The job board sprite is 48×66 (about 1.6× a villager) so it reads on a street.
The task header has two right-hand rows — `n/total` and the rank — so long rank names (Thai, English, Malay) are never cut.
