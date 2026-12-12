export type ReportRow = {
  id: string;
  name: string;
  sessions: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  rate: number;
};

export type ReportHeaders = {
  title: string;
  subtitle: string;
  periodLabel: string;
  columns: {
    name: string;
    sessions: string;
    present: string;
    late: string;
    absent: string;
    excused: string;
    rate: string;
  };
};

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportReportTxt(rows: ReportRow[], meta: ReportHeaders, filename: string): void {
  const lines = [
    meta.title,
    meta.subtitle,
    meta.periodLabel,
    "",
    [
      meta.columns.name,
      meta.columns.sessions,
      meta.columns.present,
      meta.columns.late,
      meta.columns.absent,
      meta.columns.excused,
      meta.columns.rate,
    ].join("\t"),
    ...rows.map((row) =>
      [
        row.name,
        String(row.sessions),
        String(row.present),
        String(row.late),
        String(row.absent),
        String(row.excused),
        `${row.rate}%`,
      ].join("\t"),
    ),
  ];
  triggerDownload(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }), filename);
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function exportReportCsv(rows: ReportRow[], meta: ReportHeaders, filename: string): void {
  const header = [
    meta.columns.name,
    meta.columns.sessions,
    meta.columns.present,
    meta.columns.late,
    meta.columns.absent,
    meta.columns.excused,
    meta.columns.rate,
  ]
    .map(escapeCsvCell)
    .join(",");

  const body = rows.map((row) =>
    [
      row.name,
      String(row.sessions),
      String(row.present),
      String(row.late),
      String(row.absent),
      String(row.excused),
      `${row.rate}%`,
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  // UTF-8 BOM preserves Persian/Unicode characters when opened in Excel.
  const csvContent = `\uFEFF${[header, ...body].join("\r\n")}`;
  triggerDownload(new Blob([csvContent], { type: "text/csv;charset=utf-8" }), filename);
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function columnLetter(index: number): string {
  let result = "";
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function buildWorksheetXml(rows: ReportRow[], meta: ReportHeaders): string {
  const sheetRows: Array<Array<{ type: "s" | "n"; value: string }>> = [
    [{ type: "s", value: meta.title }],
    [{ type: "s", value: `${meta.subtitle} (${meta.periodLabel})` }],
    [],
    [
      { type: "s", value: meta.columns.name },
      { type: "s", value: meta.columns.sessions },
      { type: "s", value: meta.columns.present },
      { type: "s", value: meta.columns.late },
      { type: "s", value: meta.columns.absent },
      { type: "s", value: meta.columns.excused },
      { type: "s", value: meta.columns.rate },
    ],
    ...rows.map((row) => [
      { type: "s" as const, value: row.name },
      { type: "n" as const, value: String(row.sessions) },
      { type: "n" as const, value: String(row.present) },
      { type: "n" as const, value: String(row.late) },
      { type: "n" as const, value: String(row.absent) },
      { type: "n" as const, value: String(row.excused) },
      { type: "s" as const, value: `${row.rate}%` },
    ]),
  ];

  const rowsXml = sheetRows
    .map((cells, rowIdx) => {
      if (cells.length === 0) return `<row r="${rowIdx + 1}"/>`;
      const cellsXml = cells
        .map((cell, colIdx) => {
          const ref = `${columnLetter(colIdx)}${rowIdx + 1}`;
          if (cell.type === "n") {
            return `<c r="${ref}"><v>${cell.value}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(cell.value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rowIdx + 1}">${cellsXml}</row>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildStoreZip(entries: Array<{ name: string; content: string }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Store (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob(
    [
      ...localParts.map((part) => part.buffer as ArrayBuffer),
      ...centralParts.map((part) => part.buffer as ArrayBuffer),
      endRecord.buffer as ArrayBuffer,
    ],
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  );
}

export function exportReportXlsx(rows: ReportRow[], meta: ReportHeaders, filename: string): void {
  const entries = [
    {
      name: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`,
    },
    {
      name: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Report" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`,
    },
    {
      name: "xl/worksheets/sheet1.xml",
      content: buildWorksheetXml(rows, meta),
    },
  ];

  triggerDownload(buildStoreZip(entries), filename);
}
