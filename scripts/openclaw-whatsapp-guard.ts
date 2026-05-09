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

type SimpleArg = "help" | "low-stock" | "stock-available";
type RangeReport = "report" | "revenue" | "transactions" | "profit" | "top-products";
type RangeKey = "today" | "7d" | "30d";

const MAX_INPUT_LENGTH = 400;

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
    // ignore logging failure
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

function matchHelp(message: string): boolean {
  if (!message) return false;
  if (/^(help|bantuan|menu|commands?|daftar\s+command|command\s+apa(\s+(aja|saja))?|bisa\s+apa(\s+(aja|saja))?)$/.test(message)) {
    return true;
  }
  return /^(help|bantuan|menu)\s+/.test(message);
}

function matchLowStock(message: string): boolean {
  return /\b(stok|stock)\s+(menipis|rendah|kritis|hampir\s*habis)\b/.test(message);
}

function matchStockAvailable(message: string): boolean {
  if (/\b(stok|stock)\s+(tersedia|ready|semua|saat\s+ini)\b/.test(message)) return true;
  if (/\b(cek|lihat|tampilkan|daftar)\s+(stok|stock)\b/.test(message)) return true;
  return false;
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

const REPORT_SYNONYMS: readonly { pattern: RegExp; report: RangeReport; defaultRange: RangeKey }[] = [
  {
    pattern: /\b(produk|menu|barang)\s+terlaris\b|\btop[-\s]?products?\b|\bbest[-\s]?sellers?\b|\bbestsellers?\b|\bpaling\s+laris\b/,
    report: "top-products",
    defaultRange: "7d"
  },
  {
    pattern: /\b(omzet|omset|revenue|pendapatan|penjualan|sales)\b/,
    report: "revenue",
    defaultRange: "today"
  },
  {
    pattern: /\b(transaksi|transactions?|trx|order\s+sukses)\b/,
    report: "transactions",
    defaultRange: "today"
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

function matchReport(message: string):
  | { kind: "simple"; args: [SimpleArg] }
  | { kind: "range"; args: [RangeReport, RangeKey] }
  | null {
  if (matchHelp(message)) return { kind: "simple", args: ["help"] };
  if (matchLowStock(message)) return { kind: "simple", args: ["low-stock"] };
  if (matchStockAvailable(message)) return { kind: "simple", args: ["stock-available"] };

  for (const matcher of REPORT_SYNONYMS) {
    if (matcher.pattern.test(message)) {
      const range = detectRange(message) ?? matcher.defaultRange;
      return { kind: "range", args: [matcher.report, range] };
    }
  }
  return null;
}

function matchAttendanceText(message: string): boolean {
  return /\babsen(si)?\b|\bstaff\s+(masuk|pulang)\b|\bclock[-\s]?(in|out)\b|\bdaftar\s+wajah\b/.test(message);
}

function toParsedCommand(
  match: { kind: "simple"; args: [SimpleArg] } | { kind: "range"; args: [RangeReport, RangeKey] }
): ParsedCommand {
  if (match.kind === "simple") {
    return { kind: match.args[0] };
  }
  return { kind: "range", report: match.args[0], rangeKey: match.args[1] };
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
      reply(FALLBACK_REFUSAL);
      return;
    }

    const match = matchReport(message);
    if (match) {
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

    if (matchAttendanceText(message)) {
      debug("intent", { kind: "attendance-hint" });
      reply(ATTENDANCE_PHOTO_HINT);
      return;
    }

    debug("intent", { kind: "refusal" });
    reply(FALLBACK_REFUSAL);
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
