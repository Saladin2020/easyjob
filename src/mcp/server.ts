/**
 * Easy Job MCP server (stdio by default; optional Streamable HTTP).
 *   npx tsx src/mcp/server.ts            npx tsx src/mcp/server.ts --http --port 9011
 */
import { createServer } from "node:http";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { ShiftSession, autoplay, canStart, newCareer, rankOf, toMin, validateDoc } from "../shared/core.js";
import { exportPixi, knownRefs, loadDoc } from "../lib/export.js";

const text = (o: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(o, null, 2) }] });
const allowed = () => (process.env.EASYJOB_ALLOWED_DIRS ?? "").split(path.delimiter).filter(Boolean).map((d) => path.resolve(d));
const inside = (p: string) => { const r = path.resolve(p); const a = allowed(); return !a.length || a.some((d) => r === d || r.startsWith(d + path.sep)); };

export function createEasyJobMcp(): McpServer {
  const s = new McpServer({ name: "easyjob", version: "0.1.0" });
  const doc = z.string().optional().describe("easyjob/1 file (default: three-towns sample)");
  s.registerTool("job_info", { title: "Jobs", description: "Jobs (place, shift, wage, ranks), customers and validation issues; pass Easy Items / NPC / Activity paths to cross-check.", inputSchema: { doc, items: z.string().optional(), npc: z.string().optional(), activity: z.string().optional() } }, async (a) => {
    const d = await loadDoc(a.doc);
    return text({ jobs: d.jobs.map((j) => ({ id: j.id, kind: j.kind, name: j.name, place: j.place, shift: j.shift, wage: j.wage, ranks: j.ranks })), customers: d.customers.map((c) => c.id), issues: validateDoc(d, await knownRefs(a)) });
  });
  s.registerTool("shift_open", { title: "Shift window", description: "Whether a job can start at a clock time (and when it opens).", inputSchema: { doc, job: z.string(), time: z.string().default("08:00"), weekday: z.number().int().min(0).max(6).optional() } }, async (a) => {
    const d = await loadDoc(a.doc);
    const j = d.jobs.find((x) => x.id === a.job);
    return text(j ? canStart(j, toMin(a.time), 1, undefined, a.weekday) : { error: `unknown job ${a.job}` });
  });
  s.registerTool("simulate_shifts", { title: "Simulate shifts", description: "Autoplay N shifts with a player skill (0…1); returns payouts, XP and rank-ups.", inputSchema: { doc, job: z.string(), shifts: z.number().int().min(1).max(60).default(5), skill: z.number().min(0).max(1).default(0.8), time: z.string().default("08:00"), seed: z.number().int().default(1) } }, async (a) => {
    const d = await loadDoc(a.doc);
    const career = newCareer();
    const rows = Array.from({ length: a.shifts }, (_, i) => autoplay(new ShiftSession(d, a.job, { minute: toMin(a.time), day: i + 1, seed: a.seed + i, career }), a.skill, a.seed * 31 + i));
    const j = d.jobs.find((x) => x.id === a.job)!;
    return text({ total: rows.reduce((s, r) => s + r.total, 0), rank: rankOf(j, career.xp[a.job] ?? 0).rank.id, rows });
  });
  s.registerTool("export_pixi", { title: "Export Pixi", description: "Write the Pixi runtime folder (core, widgets, atlas, document).", inputSchema: { doc, out: z.string() } }, async (a) => {
    if (!inside(a.out)) return text({ error: "out is outside EASYJOB_ALLOWED_DIRS" });
    return text({ files: await exportPixi(await loadDoc(a.doc), a.out) });
  });
  return s;
}

const argv = process.argv.slice(2);
const http = argv.includes("--http");
const port = Number(argv[argv.indexOf("--port") + 1] || 9011);
if (http) {
  createServer(async (req, res) => {
    const t = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => void t.close());
    await createEasyJobMcp().connect(t);
    await t.handleRequest(req, res);
  }).listen(port, "127.0.0.1", () => console.error(`easyjob MCP on http://127.0.0.1:${port}`));
} else if (process.env.EASYJOB_NO_STDIO !== "1") {
  await createEasyJobMcp().connect(new StdioServerTransport());
}
