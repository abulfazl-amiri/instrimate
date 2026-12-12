import { Platform, Share } from "react-native";

export type MobileReportRow = {
  id: string;
  label: string;
  sessionsCount: number;
  hoursTotal: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  attendanceRate: number;
};

export type MobileReportPayload = {
  title: string;
  subtitle: string;
  rows: MobileReportRow[];
  summary: {
    attendanceRate: number;
    totalSessions: number;
    totalHours: number;
  };
};

function sanitizeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildReportTxt(report: MobileReportPayload): string {
  const lines = [
    report.title,
    report.subtitle,
    `Attendance: ${report.summary.attendanceRate}% | Sessions: ${report.summary.totalSessions} | Hours: ${report.summary.totalHours}h`,
    "",
    ...report.rows.map(
      (row) =>
        `- ${row.label}: ${row.attendanceRate}% (${row.sessionsCount} sessions, ${row.hoursTotal}h, P:${row.presentCount} L:${row.lateCount} A:${row.absentCount} E:${row.excusedCount})`,
    ),
  ];
  return lines.join("\n");
}

export function buildReportCsv(report: MobileReportPayload): string {
  const header = [
    "Name",
    "Sessions",
    "Hours",
    "Present",
    "Late",
    "Absent",
    "Excused",
    "Attendance %",
  ].map(sanitizeCsvCell);
  const rows = report.rows.map((row) =>
    [
      row.label,
      row.sessionsCount,
      row.hoursTotal,
      row.presentCount,
      row.lateCount,
      row.absentCount,
      row.excusedCount,
      `${row.attendanceRate}%`,
    ]
      .map(sanitizeCsvCell)
      .join(","),
  );
  return `\uFEFF${[header.join(","), ...rows].join("\n")}`;
}

export async function exportMobileReport(
  format: "txt" | "csv" | "xlsx",
  report: MobileReportPayload,
): Promise<void> {
  const content = format === "txt" ? buildReportTxt(report) : buildReportCsv(report);
  const filenameBase = report.title.toLowerCase().replace(/[^a-z0-9]+/gi, "-");

  if (Platform.OS === "web" && typeof document !== "undefined") {
    const ext = format === "txt" ? "txt" : "csv";
    const mime =
      format === "txt"
        ? "text/plain;charset=utf-8"
        : "text/csv;charset=utf-8";
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filenameBase}.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return;
  }

  await Share.share({
    title: report.title,
    message: content,
  });
}
