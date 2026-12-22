import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";

const HEADERS = [
  "Inspection ID",
  "Tanggal Inspeksi",
  "No APAR",
  "Lokasi",
  "Jenis APAR",
  "Kapasitas",
  "Tanggal Expired",
  "Foto APAR",
  "Placement",
  "Visibility",
  "Kondisi Tabung",
  "Selang / Nozzle",
  "Pin / Seal",
  "Pressure Gauge",
  "Label / Expired",
  "Status Kelayakan",
  "Catatan",
  "Waktu Input",
];

function toExcelDate(value: unknown): Date | string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const text = String(value || "").trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const dayFirst = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dayFirst) {
    return new Date(
      Number(dayFirst[3]),
      Number(dayFirst[2]) - 1,
      Number(dayFirst[1]),
    );
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? text : parsed;
}

function toExcelNote(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim() || "-";
  }
  if (value && typeof value === "object") {
    const note = value as Record<string, unknown>;
    for (const key of ["catatan", "keterangan", "note", "text", "value"]) {
      const text = note[key];
      if (typeof text === "string" && text.trim()) return text.trim();
    }
  }
  return "-";
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!Array.isArray(body.rows)) {
      return NextResponse.json(
        { error: "Data export tidak valid." },
        { status: 400 },
      );
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Inspeksi APAR";
    workbook.created = new Date();
    const worksheet = workbook.addWorksheet("Rekap Inspeksi");
    worksheet.views = [{ state: "frozen", ySplit: 1 }];
    worksheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(1, body.rows.length + 1), column: HEADERS.length },
    };
    worksheet.addRow(HEADERS);

    const header = worksheet.getRow(1);
    header.height = 30;
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF176B68" },
    };
    header.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };

    body.rows.forEach((inputRow: unknown) => {
      const source = Array.isArray(inputRow)
        ? inputRow.slice(0, HEADERS.length)
        : [];
      while (source.length < HEADERS.length) source.push("");
      source[1] = toExcelDate(source[1]);
      source[6] = toExcelDate(source[6]);
      source[16] = toExcelNote(source[16]);
      source[17] = toExcelDate(source[17]);
      const row = worksheet.addRow(source);
      row.alignment = { vertical: "top" };
      row.getCell(8).alignment = { vertical: "top", wrapText: true };
      row.getCell(17).alignment = { vertical: "top", wrapText: true };
      row.getCell(2).numFmt = "dd mmm yyyy";
      row.getCell(7).numFmt = "dd mmm yyyy";
      row.getCell(18).numFmt = "dd mmm yyyy hh:mm";

      const photoUrl = source[7];
      if (typeof photoUrl === "string" && /^https:\/\//i.test(photoUrl)) {
        row.getCell(8).value = { text: "Lihat Foto", hyperlink: photoUrl };
        row.getCell(8).font = { color: { argb: "FF0563C1" }, underline: true };
      }
    });

    worksheet.columns = HEADERS.map((name, index) => {
      const maxLength = Math.max(
        name.length,
        ...body.rows.map((row: unknown) =>
          Array.isArray(row) ? String(row[index] || "").length : 0,
        ),
      );
      return {
        width:
          index === 16
            ? 38
            : index === 7
              ? 16
              : Math.min(32, Math.max(12, maxLength + 2)),
      };
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="rekap-inspeksi-apar.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal membuat file Excel." },
      { status: 500 },
    );
  }
}
