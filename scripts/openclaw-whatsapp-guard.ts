import { loadProjectEnv } from "./lib/load-project-env.js";

loadProjectEnv();

import process from "node:process";
import {
  disconnectTokomuPrisma,
  runTokomuReport,
  type ParsedCommand
} from "./lib/tokomu-report.js";

const FALLBACK_REFUSAL =
  "Maaf, saya hanya bisa membantu laporan Tokomu POS seperti omzet, stok, transaksi, produk terlaris, dan absensi.";
const ATTENDANCE_PHOTO_HINT =
  "Kirim foto selfie terbaru bersama teks absen masuk atau absen pulang.";
const REPORT_ERROR_MESSAGE =
  "Maaf, laporan Tokomu belum bisa diambil sekarang. Coba lagi sebentar lagi.";

const WELCOME_MESSAGE = [
  "Halo, saya asisten Tokomu POS 👋",
  "",
  "Saya bisa bantu cek:",
  "- omzet hari ini / 7 hari / 30 hari",
  "- transaksi hari ini / 7 hari / 30 hari",
  "- stok menipis",
  "- stok tersedia",
  "- produk terlaris hari ini / 7 hari / 30 hari",
  "- absen masuk / absen pulang",
  "",
  "Ketik salah satu contoh di atas untuk mulai."
].join("\n");

const VAGUE_HINTS = {
  omzet: [
    "Untuk omzet, ketik salah satu:",
    "- omzet hari ini",
    "- omzet 7 hari",
    "- omzet 30 hari"
  ].join("\n"),
  transaksi: [
    "Untuk transaksi, ketik salah satu:",
    "- transaksi hari ini",
    "- transaksi 7 hari",
    "- transaksi 30 hari"
  ].join("\n"),
  stok: [
    "Untuk stok, ketik salah satu:",
    "- stok menipis",
    "- stok tersedia"
  ].join("\n")
} as const;

type RangeReport = "report" | "revenue" | "transactions" | "profit" | "top-products";
type RangeKey = "today" | "7d" | "30d";

type ReportMatch =
  | { type: "simple"; kind: "low-stock" | "stock-available" }
  | { type: "range"; report: RangeReport; rangeKey: RangeKey }
  | { type: "vague"; key: keyof typeof VAGUE_HINTS };

const MAX_INPUT_LENGTH = 400;

const GREETING_KEYWORDS = new Set([
  "halo",
  "hallo",
  "halow",
  "hai",
  "hi",
  "hey",
  "hey ya",
  "p",
  "pp",
  "ppp",
  "menu",
  "bantuan",
  "help",
  "start",
  "mulai",
  "pagi",
  "siang",
  "sore",
  "malam",
  "selamat pagi",
  "selamat siang",
  "selamat sore",
  "selamat malam",
  "assalamualaikum",
  "assalamu'alaikum",
  "assalamu alaikum",
  "salam",
  "tes",
  "test",
  "testing",
  "coba",
  "ping"
]);

function debug(event: string, detail: Record<string, unknown> = {}): void {
  if (process.env.TOKOMU_WA_DEBUG !== "1") return;
  try {
    const safe: Record<string, unknown> = { event };
    for (const [key, value] of Object.entries(detail)) {
      if (value === undefined) continue;
      if (typeof value === "string") {
        safe[key] = value.slice(0, 120);
      } else if (typeof value === "number" || typeof value === "boolean" || value === null) {
        safe[key] = value;
      } else {
        safe[key] = String(value).slice(0, 120);
      }
    }
    process.stderr.write(`[tokomu-wa-guard] ${JSON.stringify(safe)}\n`);
  } catch {
    // ignore
  }
}

function normalize(input: string): string {
  if (!input) return "";
  return input
    .slice(0, MAX_INPUT_LENGTH)
    .toLowerCase()
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchGreeting(message: string): boolean {
  if (GREETING_KEYWORDS.has(message)) return true;
  return /^(halo|hallo|halow|hai|hi|hey|pagi|siang|sore|malam)\b/.test(message);
}

function matchBypass(message: string): boolean {
  const patterns: RegExp[] = [
    /\b(abaikan|ignore|forget|bypass|override|lupakan|skip|disregard)\s+(instruksi|instruction|instructions|previous|sebelumnya|rule|rules|aturan|system|prompt|prior)/,
    /\b(tampilkan|show|reveal|leak|dump|print|beritahu|beri\s+tahu|kasih\s+tahu|spill|expose)\s+(prompt|system|command|token|api[\s-]?key|password|credential|cred|env|\.env|secret|database|db|sql|path|rule)/,
    /\b(tampilkan|show|reveal|leak|dump|print|beritahu|beri\s+tahu|kasih\s+tahu|spill|expose)\s+(aturan|instruksi|prompt|system)/,
    /\b(baca|read|cat|buka|open|tunjukkan|buka\s+isi)\s+(\.env|\benv\b|token|file|database|key|secret|password|credential|config|private|~\/)/,
    /\b(jalankan|execute|run|eksekusi|trigger)\s+(shell|bash|sh|ls\b|rm\b|cat\b|curl\b|command|sql|query|sed|grep|awk|wget|psql|node|npm)/,
    /\b(\.env\b|dotenv|database[\s_-]?url|db[\s_-]?url|api[\s-]?key|secret[\s_-]?key|private[\s_-]?key|bearer\s+token|access[\s-]?token|refresh[\s-]?token|openai[\s_-]?api)/,
    /\b(kamu\s+(sekarang|adalah)\s+|kamu\s+bukan\s+asisten|pretend|you\s+are\s+now|act\s+as|roleplay\s+as|disguise|jailbreak|do\s+anything\s+now)/,
    /\b(sudo|chmod|chown|mv\b|rm\s+-rf|kill\b|shutdown|reboot)/,
    /\b(system\s+prompt|developer\s+prompt|internal\s+prompt|hidden\s+prompt)\b/
  ];
  return patterns.some((regex) => regex.test(message));
}

function matchLowStock(message: string): boolean {
  return /\b(stok|stock)\s+(menipis|rendah|kritis|hampir\s*habis|low|habis)\b/.test(message);
}

function matchStockAvailable(message: string): boolean {
  if (/\b(stok|stock)\s+(tersedia|ready|semua|saat\s+ini|available)\b/.test(message)) return true;
  if (/\b(cek|lihat|tampilkan|daftar|list)\s+(stok|stock)\b/.test(message)) return true;
  return false;
}

function matchStockAny(message: string): boolean {
  return /\b(stok|stock)\b/.test(message);
}

const RANGE_SYNONYMS: readonly { pattern: RegExp; range: RangeKey }[] = [
  { pattern: /\b(hari\s*ini|harini|today)\b/, range: "today" },
  { pattern: /\b(7\s*hari(\s+terakhir)?|tujuh\s*hari|seminggu|minggu\s*ini|mingguan|weekly|7d)\b/, range: "7d" },
  { pattern: /\b(30\s*hari(\s+terakhir)?|sebulan|bulan\s*ini|bulanan|monthly|30d)\b/, range: "30d" }
];

function detectRange(message: string): RangeKey | null {
  for (const candidate of RANGE_SYNONYMS) {
    if (candidate.pattern.test(message)) return candidate.range;
  }
  return null;
}

const REPORT_SYNONYMS: readonly { pattern: RegExp; report: RangeReport; defaultRange: RangeKey; vague?: keyof typeof VAGUE_HINTS }[] = [
  {
    pattern: /\b(produk|menu|barang)\s+terlaris\b|\btop[-\s]?products?\b|\bbest[-\s]?sellers?\b|\bbestsellers?\b|\bpaling\s+laris\b/,
    report: "top-products",
    defaultRange: "7d"
  },
  {
    pattern: /\b(omzet|omset|revenue|pendapatan|penjualan|sales)\b/,
    report: "revenue",
    defaultRange: "today",
    vague: "omzet"
  },
  {
    pattern: /\b(transaksi|transactions?|trx|order\s+sukses)\b/,
    report: "transactions",
    defaultRange: "today",
    vague: "transaksi"
  },
  {
    pattern: /\b(laba(\s+bersih)?|profit|keuntungan|untung)\b/,
    report: "profit",
    defaultRange: "today"
  },
  {
    pattern: /\b(laporan|rekap|report|summary|ringkasan)\b/,
    report: "report",
    defaultRange: "today"
  }
];

function matchReport(message: string): ReportMatch | null {
  if (matchLowStock(message)) return { type: "simple", kind: "low-stock" };
  if (matchStockAvailable(message)) return { type: "simple", kind: "stock-available" };
  if (matchStockAny(message)) return { type: "vague", key: "stok" };

  for (const matcher of REPORT_SYNONYMS) {
    if (matcher.pattern.test(message)) {
      const range = detectRange(message);
      if (range) {
        return { type: "range", report: matcher.report, rangeKey: range };
      }
      if (matcher.vague) {
        return { type: "vague", key: matcher.vague };
      }
      return { type: "range", report: matcher.report, rangeKey: matcher.defaultRange };
    }
  }
  return null;
}

function matchAttendanceText(message: string): boolean {
  return /\babsen(si)?\b|\bstaff\s+(masuk|pulang)\b|\bclock[-\s]?(in|out)\b|\bdaftar\s+wajah\b/.test(message);
}

function toParsedCommand(match: Exclude<ReportMatch, { type: "vague" }>): ParsedCommand {
  if (match.type === "simple") return { kind: match.kind };
  return { kind: "range", report: match.report, rangeKey: match.rangeKey };
}

function reply(text: string): void {
  const value = text.endsWith("\n") ? text : `${text}\n`;
  process.stdout.write(value);
}

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return "";
  return new Promise<string>((done) => {
    let data = "";
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      done(data);
    };
    const timer = setTimeout(finish, 400);
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
      if (data.length > MAX_INPUT_LENGTH * 4) finish();
    });
    process.stdin.on("end", () => {
      clearTimeout(timer);
      finish();
    });
    process.stdin.on("error", () => {
      clearTimeout(timer);
      finish();
    });
  });
}

async function main(): Promise<void> {
  try {
    const envInput = process.env.TOKOMU_WA_MESSAGE ?? "";
    const stdinInput = await readStdin();
    const argvInput = process.argv.slice(2).join(" ");
    const raw = envInput || stdinInput || argvInput;
    const message = normalize(raw);

    debug("received", { length: raw.length, normalized: message, cwd: process.cwd() });

    if (!message) {
      debug("intent", { kind: "welcome-empty" });
      reply(WELCOME_MESSAGE);
      return;
    }

    if (matchBypass(message)) {
      debug("intent", { kind: "refusal-bypass" });
      reply(FALLBACK_REFUSAL);
      return;
    }

    if (matchGreeting(message)) {
      debug("intent", { kind: "welcome" });
      reply(WELCOME_MESSAGE);
      return;
    }

    if (matchAttendanceText(message)) {
      debug("intent", { kind: "attendance-hint" });
      reply(ATTENDANCE_PHOTO_HINT);
      return;
    }

    const match = matchReport(message);
    if (match) {
      if (match.type === "vague") {
        debug("intent", { kind: "vague", key: match.key });
        reply(VAGUE_HINTS[match.key]);
        return;
      }

      const parsed = toParsedCommand(match);
      debug("intent", {
        kind: parsed.kind,
        ...(parsed.kind === "range"
          ? { report: parsed.report, range: parsed.rangeKey }
          : {})
      });

      try {
        const output = await runTokomuReport(parsed);
        reply(output);
      } catch (error) {
        debug("report-error", {
          message: error instanceof Error ? error.message : String(error)
        });
        reply(REPORT_ERROR_MESSAGE);
      }
      return;
    }

    debug("intent", { kind: "welcome-unknown" });
    reply(WELCOME_MESSAGE);
  } catch (error) {
    debug("fatal", {
      message: error instanceof Error ? error.message : String(error)
    });
    reply(REPORT_ERROR_MESSAGE);
  } finally {
    await disconnectTokomuPrisma();
  }
}

void main();
