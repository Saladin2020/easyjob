/** Pick a locale from a Name (Thai script first, English, Malay; falls back to English then Thai). */
import type { Locale, Name } from "./types.js";
export const tr = (n: Name | undefined, l: Locale = "th"): string => (n ? (l === "ms" ? n.ms ?? n.en : l === "en" ? n.en : n.th) ?? n.th : "");
/** Short UI strings for job boards and shift HUDs. */
export const UI = {
  board: { th: "กระดานหางาน", en: "Job board", ms: "Papan kerja" },
  shift: { th: "กะงาน", en: "Shift", ms: "Syif" },
  wage: { th: "ค่าแรง", en: "Wage", ms: "Upah" },
  rank: { th: "ระดับ", en: "Rank", ms: "Pangkat" },
  start: { th: "เริ่มงาน", en: "Start", ms: "Mula" },
  quit: { th: "เลิกกะ", en: "End shift", ms: "Tamat syif" },
  paid: { th: "รับค่าแรง", en: "Paid", ms: "Dibayar" },
  rankUp: { th: "เลื่อนขั้น!", en: "Promoted!", ms: "Naik pangkat!" },
  hold: { th: "กดค้างเพื่อเร่ง ปล่อยเพื่อเบรก จอดให้ตรงป้าย", en: "Hold to drive, release to brake, stop on the mark", ms: "Tekan untuk pandu, lepas untuk brek, berhenti di tanda" },
} as const;
