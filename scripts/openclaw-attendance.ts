import { existsSync, realpathSync, statSync } from "fs";
import path from "path";
import { AttendanceSource, AttendanceStatus, AttendanceType, Role } from "@prisma/client";
import { prisma } from "../src/lib/prisma";

const DEFAULT_TIMEZONE = "Asia/Jakarta";
const MEDIA_INBOUND_DIR = "/home/Jaki/.openclaw/media/inbound";
const ALLOWED_PHOTO_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

type AttendanceCommand = "check-in" | "check-out";

type ParsedCommand =
  | {
      kind: AttendanceCommand;
      phone: string;
      timestamp: Date;
      photoPath: string;
    }
  | {
      kind: "help";
    }
  | {
      kind: "invalid-photo";
    };

main()
  .catch(() => {
    console.log("Absensi Tokomu belum bisa dicatat saat ini. Coba lagi sebentar ya.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

async function main() {
  const command = parseCommand(process.argv.slice(2));

  if (!command) {
    console.log(buildHelpMessage());
    process.exitCode = 1;
    return;
  }

  if (command.kind === "help") {
    console.log(buildHelpMessage());
    return;
  }

  if (command.kind === "invalid-photo") {
    console.log("Foto absensi wajib berasal dari media WhatsApp Tokomu yang valid.");
    process.exitCode = 1;
    return;
  }

  const staff = await findStaffByPhone(command.phone);
  if (staff.status === "unknown") {
    console.log("Nomor ini belum terdaftar sebagai staff Tokomu.");
    return;
  }

  if (staff.status === "ambiguous") {
    console.log("Nomor WhatsApp ini terdaftar di lebih dari satu staff/outlet. Minta admin cek data staff Tokomu.");
    return;
  }

  const attendanceType = command.kind === "check-in" ? AttendanceType.CHECK_IN : AttendanceType.CHECK_OUT;
  const outletTimezone = normalizeTimezone(staff.member.outlet.timezone);
  const dayRange = getLocalDayRange(command.timestamp, outletTimezone);

  const existingCheckIn = await prisma.attendanceLog.findFirst({
    where: {
      outletId: staff.member.outletId,
      staffId: staff.member.id,
      type: AttendanceType.CHECK_IN,
      deletedAt: null,
      messageTimestamp: {
        gte: dayRange.start,
        lt: dayRange.end
      }
    },
    orderBy: { messageTimestamp: "asc" }
  });

  if (attendanceType === AttendanceType.CHECK_IN && existingCheckIn) {
    console.log(`Absen masuk hari ini sudah tercatat jam ${formatLocalTime(existingCheckIn.messageTimestamp, outletTimezone)}.`);
    return;
  }

  const needsReview = attendanceType === AttendanceType.CHECK_OUT && !existingCheckIn;

  await prisma.attendanceLog.create({
    data: {
      outletId: staff.member.outletId,
      staffId: staff.member.id,
      userId: staff.member.userId,
      type: attendanceType,
      source: AttendanceSource.WHATSAPP_OPENCLAW,
      photoPath: command.photoPath,
      messageTimestamp: command.timestamp,
      status: needsReview ? AttendanceStatus.NEED_REVIEW : AttendanceStatus.VALID,
      note: needsReview ? "CHECK_OUT dicatat tanpa CHECK_IN pada hari outlet yang sama." : null
    }
  });

  console.log(buildSuccessMessage(attendanceType, staff.member.user.name, command.timestamp, outletTimezone, needsReview));
}

async function findStaffByPhone(phone: string) {
  const members = await prisma.outletMember.findMany({
    where: {
      isActive: true,
      whatsappPhone: { not: null },
      role: { not: Role.MEMBER },
      user: {
        isActive: true
      }
    },
    include: {
      user: {
        select: {
          name: true
        }
      },
      outlet: {
        select: {
          timezone: true
        }
      }
    }
  });

  const matches = members.filter((member) => normalizePhoneNumber(member.whatsappPhone ?? "") === phone);
  if (!matches.length) return { status: "unknown" as const };
  if (matches.length > 1) return { status: "ambiguous" as const };
  return { status: "found" as const, member: matches[0] };
}

function parseCommand(args: string[]): ParsedCommand | null {
  const [kind] = args;
  if (!kind || kind === "help" || kind === "--help" || kind === "-h") return { kind: "help" };
  if (kind !== "check-in" && kind !== "check-out") return null;

  const phone = normalizePhoneNumber(readFlag(args, "phone") ?? "");
  if (phone.length < 8 || phone.length > 18) return null;

  const timestampInput = readFlag(args, "timestamp");
  if (!timestampInput) return null;
  const timestamp = new Date(timestampInput);
  if (Number.isNaN(timestamp.getTime())) return null;

  const photoInput = readFlag(args, "photo");
  if (!photoInput) return null;

  try {
    return {
      kind,
      phone,
      timestamp,
      photoPath: resolveSafePhotoPath(photoInput)
    };
  } catch {
    return { kind: "invalid-photo" };
  }
}

function readFlag(args: string[], name: string) {
  const index = args.indexOf(`--${name}`);
  if (index === -1) return null;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) return null;
  return value;
}

function resolveSafePhotoPath(photoPath: string) {
  if (!existsSync(MEDIA_INBOUND_DIR)) {
    throw new Error("Media inbound directory is unavailable.");
  }

  const realBase = realpathSync.native(MEDIA_INBOUND_DIR);
  const requestedPath = path.resolve(photoPath);

  if (!existsSync(requestedPath)) {
    throw new Error("Photo is unavailable.");
  }

  const realPhoto = realpathSync.native(requestedPath);
  const isInsideInbound = realPhoto.startsWith(`${realBase}${path.sep}`);
  const extension = path.extname(realPhoto).toLowerCase();
  const stats = statSync(realPhoto);

  if (!isInsideInbound || !stats.isFile() || !ALLOWED_PHOTO_EXTENSIONS.has(extension)) {
    throw new Error("Photo is not allowed.");
  }

  return realPhoto;
}

function normalizePhoneNumber(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

function getLocalDayRange(date: Date, timezone: string) {
  const dateKey = getLocalDateKey(date, timezone);
  const nextDateKey = addDaysToDateKey(dateKey, 1);

  return {
    start: localDateKeyToUtcStart(dateKey, timezone),
    end: localDateKeyToUtcStart(nextDateKey, timezone)
  };
}

function getLocalDateKey(date: Date, timezone: string) {
  const parts = getLocalDateTimeParts(date, timezone);
  return `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

function localDateKeyToUtcStart(dateKey: string, timezone: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return zonedDateTimeToUtc(year, month, day, 0, 0, 0, timezone);
}

function zonedDateTimeToUtc(year: number, month: number, day: number, hour: number, minute: number, second: number, timezone: string) {
  const targetUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  let result = new Date(targetUtcMs);

  for (let index = 0; index < 3; index += 1) {
    const parts = getLocalDateTimeParts(result, timezone);
    const asUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const diff = asUtcMs - targetUtcMs;
    if (diff === 0) break;
    result = new Date(result.getTime() - diff);
  }

  return result;
}

function getLocalDateTimeParts(date: Date, timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: normalizeTimezone(timezone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second)
  };
}

function addDaysToDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day));
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function formatLocalTime(date: Date, timezone: string) {
  const parts = getLocalDateTimeParts(date, timezone);
  return `${String(parts.hour).padStart(2, "0")}.${String(parts.minute).padStart(2, "0")}`;
}

function formatLocalDate(date: Date, timezone: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: normalizeTimezone(timezone),
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(date);
}

function buildSuccessMessage(type: AttendanceType, name: string, timestamp: Date, timezone: string, needsReview: boolean) {
  const action = type === AttendanceType.CHECK_IN ? "masuk" : "pulang";
  const lines = [
    `Absen ${action} Tokomu tercatat ✅`,
    `Nama: ${name}`,
    `Jam: ${formatLocalTime(timestamp, timezone)}`,
    `Tanggal: ${formatLocalDate(timestamp, timezone)}`
  ];

  if (needsReview) {
    lines.push("", "Absen pulang tercatat, tapi absen masuk hari ini belum ditemukan.");
  }

  return lines.join("\n");
}

function normalizeTimezone(timezone?: string | null) {
  const value = timezone || DEFAULT_TIMEZONE;

  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date());
    return value;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

function buildHelpMessage() {
  return [
    "Absensi Tokomu tersedia:",
    "1. Kirim foto dengan caption: absen masuk",
    "2. Kirim foto dengan caption: absen pulang",
    "Nomor WhatsApp harus terdaftar di data staff Tokomu."
  ].join("\n");
}
