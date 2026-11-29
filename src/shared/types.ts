/** Easy Job document format (`easyjob/1`): job boards, shifts on the game clock, per-job task minigames, wages, skill ranks. */
export interface Name { th: string; en: string; ms?: string }
export type Locale = "th" | "en" | "ms";
export type JobKind = "driver" | "seller" | "clinic" | "teacher" | "hotel" | "fisher";
export type Weather = "clear" | "cloudy" | "rain" | "storm" | "wind" | "fog";

/** A villager who shows up as a passenger, shopper, patient, student, guest or fish buyer. `id` is an Easy NPC id. */
export type Look = "hijab" | "kopiah" | "elder" | "kid" | "auntie" | "uncle" | "student" | "traveller";
export interface Customer { id: string; name: Name; look: Look; town?: string; /** Easy Sprite side-view project id for the full character (default job_<look>) */ sprite?: string; /** eats halal only (Muslim households) */ halal?: boolean }

export interface Rank { id: string; name: Name; xp: number; /** wage multiplier */ pay: number }
export interface Shift { start: string; end: string; /** game minutes each task takes */ taskMinutes: number; /** tasks in a full shift */ tasks: number; /** 0 = Sun … 6 = Sat; missing = every day */ days?: number[] }
export interface Wage { base: number; /** paid × task score (0…1) */ perTask: number; /** max tip on a score ≥ 0.8 */ tip: number; /** XP per task at score 1 */ xp: number }
/** Where the job is done: an Easy Activity stop / route / boat, an Easy Interior room type, or an Easy Scene stall. */
export interface Place { town: string; kind: "stop" | "room" | "stall" | "pier"; id: string; /** board position on the Easy Scene street (px) */ boardX?: number }

export interface DriverCfg { kind: "driver"; route: string; stops: { id: string; name: Name }[]; fare: number; /** passengers per stop */ board: [number, number]; /** minutes between stops on the timetable */ hop: number }
export interface StockLine { item: string; name: Name; cost: number; price: number; n: number; halal?: boolean }
export interface SellerCfg { kind: "seller"; shop: string; halal: boolean; stock: StockLine[]; /** price choices as multipliers of the list price */ prices: number[] }
export interface ClinicCase { id: string; complaint: Name; clues: Name[]; dx: string; triage: "green" | "yellow" | "red"; care: string }
export interface ClinicCfg { kind: "clinic"; dx: { id: string; name: Name }[]; care: { id: string; name: Name }[]; cases: ClinicCase[] }
export interface Question { q: Name; a: Name; wrong: Name[] }
export interface Subject { id: string; name: Name; questions: Question[] }
export interface TeacherCfg { kind: "teacher"; subjects: Subject[]; /** answer sheets to grade per grading task */ sheets: number; /** Easy NPC ids of the pupils (default: customers who look like kids / students) */ pupils?: string[] }
export interface HotelRequest { id: string; ask: Name; need: string }
export interface HotelCfg { kind: "hotel"; rooms: string[]; amenities: { id: string; name: Name }[]; requests: HotelRequest[]; clean: { id: string; name: Name }[] }
export interface FisherCfg { kind: "fisher"; trip: string; spots: { id: string; name: Name; kind: "sea" | "reef" | "deep"; hint: Name }[]; fish: { item: string; name: Name; price: number; where: Array<"sea" | "reef" | "deep">; weight: number; night?: boolean }[]; /** price lost per game hour since the catch */ stale: number }
export type JobCfg = DriverCfg | SellerCfg | ClinicCfg | TeacherCfg | HotelCfg | FisherCfg;

export interface JobDef {
  id: string;
  kind: JobKind;
  name: Name;
  /** One line for the job board. */
  blurb: Name;
  place: Place;
  shift: Shift;
  wage: Wage;
  ranks: Rank[];
  cfg: JobCfg;
}
export interface JobDoc { format: "easyjob/1"; id: string; name: Name; currency: Name; customers: Customer[]; jobs: JobDef[] }

/** What a player has done so far (save this with the game). */
export interface Career { xp: Record<string, number>; shifts: Record<string, number>; earned: number; lastDay: Record<string, number> }
