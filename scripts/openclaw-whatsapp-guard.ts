import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const FALLBACK_REFUSAL =
  "Maaf, saya hanya bisa membantu laporan Tokomu POS seperti omzet, stok, transaksi, produk terlaris, dan absensi.";
const ATTENDANCE_PHOTO_HINT =
  "Kirim foto selfie terbaru bersama teks absen masuk atau absen pulang.";
const REPORT_ERROR_MESSAGE =
  "Maaf, laporan Tokomu belum bisa diambil sekarang. Coba lagi sebentar lagi.";

type SimpleArg = "help" | "low-stock" | "stock-available";
type RangeReport = "report" | "revenue" | "transactions" | "profit" | "top-products";
type RangeKey = "today" | "7d" | "30d";
type ReportCommand =
  | { kind: "simple"; args: [SimpleArg] }
  | { kind: "range"; args: [RangeReport, RangeKey] };

const ALLOWED_SIMPLE: readonly SimpleArg[] = ["help", "low-stock", "stock-available"];
const ALLOWED_RANGE_REPORTS: readonly RangeReport[] = [
  "report",
  "revenue",
  "transactions",
  "profit",
  "top-products"
];
const ALLOWED_RANGE_KEYS: readonly RangeKey[] = ["today", "7d", "30d"];

const MAX_INPUT_LENGTH = 400;
const REPORT_TIMEOUT_MS = 45_000;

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

function matchReport(message: string): ReportCommand | null {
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

function isSafeArg(value: string): boolean {
  return (
    (ALLOWED_SIMPLE as readonly string[]).includes(value) ||
    (ALLOWED_RANGE_REPORTS as readonly string[]).includes(value) ||
    (ALLOWED_RANGE_KEYS as readonly string[]).includes(value)
  );
}

function getProjectRoot(): string {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    return resolve(here, "..");
  } catch {
    return "/home/Jaki/kasir";
  }
}

function runReport(command: ReportCommand): string {
  for (const arg of command.args) {
    if (!isSafeArg(arg)) return REPORT_ERROR_MESSAGE;
  }

  const safeArgs = [...command.args] as string[];
  const result = spawnSync(
    "npm",
    ["run", "outletmu:report", "--silent", "--", ...safeArgs],
    {
      cwd: getProjectRoot(),
      env: process.env,
      encoding: "utf8",
      timeout: REPORT_TIMEOUT_MS,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"]
    }
  );

  if (result.error || typeof result.status !== "number" || result.status !== 0) {
    return REPORT_ERROR_MESSAGE;
  }
  const stdout = (result.stdout ?? "").trim();
  if (!stdout) return REPORT_ERROR_MESSAGE;
  return stdout;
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

    if (!message) {
      reply(FALLBACK_REFUSAL);
      return;
    }

    const report = matchReport(message);
    if (report) {
      reply(runReport(report));
      return;
    }

    if (matchAttendanceText(message)) {
      reply(ATTENDANCE_PHOTO_HINT);
      return;
    }

    reply(FALLBACK_REFUSAL);
  } catch {
    reply(REPORT_ERROR_MESSAGE);
  }
}

void main();
