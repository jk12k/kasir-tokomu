const WHATSAPP_ATTENDANCE_DISABLED_MESSAGE =
  "Absensi via foto WhatsApp belum bisa diproses karena perlu verifikasi wajah langsung dari sistem Tokomu. Silakan absen lewat halaman absensi Tokomu.";

const PHOTO_IDENTITY_GUARDRAIL_MESSAGE = "Maaf, saya tidak bisa memastikan identitas orang di foto ini.";

type ParsedCommand = "help" | "check-in" | "check-out" | "unknown";

main();

function main() {
  const command = parseCommand(process.argv.slice(2));

  if (command === "help") {
    console.log(buildHelpMessage());
    return;
  }

  if (command === "check-in" || command === "check-out") {
    // WhatsApp photos do not include Tokomu's deterministic face descriptor,
    // so OpenClaw must not create attendance records from chat/media context.
    // TODO: enable WhatsApp attendance only after a deterministic server-side
    // face descriptor pipeline can compare captures with saved staff descriptors.
    // Do not use LLM vision, contact names, phone numbers, or chat history as identity proof.
    console.log(WHATSAPP_ATTENDANCE_DISABLED_MESSAGE);
    return;
  }

  console.log("Command absensi tidak tersedia. Ketik help untuk panduan absensi Tokomu.");
  process.exitCode = 1;
}

function parseCommand(args: string[]): ParsedCommand {
  const [kind] = args;
  if (!kind || kind === "help" || kind === "--help" || kind === "-h") return "help";
  if (kind === "check-in" || kind === "check-out") return kind;
  return "unknown";
}

function buildHelpMessage() {
  return [
    "Absensi wajah Tokomu:",
    "Absen masuk dan absen pulang dilakukan lewat halaman absensi Tokomu.",
    "Foto WhatsApp tidak bisa diproses untuk absensi karena tidak membawa faceDescriptor Tokomu.",
    WHATSAPP_ATTENDANCE_DISABLED_MESSAGE,
    PHOTO_IDENTITY_GUARDRAIL_MESSAGE
  ].join("\n");
}
