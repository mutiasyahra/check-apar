/**
 * ============================================================
 * Google Apps Script — Inspeksi APAR API
 * ============================================================
 * Deploy sebagai Web App:
 *   - Execute as: Me
 *   - Who has access: Anyone
 *
 * Setelah deploy, copy URL-nya dan masukkan ke .env.local
 * sebagai APPS_SCRIPT_URL
 * ============================================================
 *
 * Struktur Google Sheets yang dibutuhkan:
 *
 * Sheet 1: Master_APAR
 *   A: No APAR | B: Lokasi | C: Jenis APAR | D: Kapasitas | E: Expired | F: Status
 *
 * Sheet 2: Master_Jenis_APAR
 *   A: ID | B: Jenis | C: Status
 *
 * Sheet 3: Master_Kapasitas
 *   A: ID Kapasitas | B: Kapasitas | C: Satuan | D: Status
 *
 * Sheet 4: Inspeksi_APAR (A:R)
 *   Inspection_ID | Tanggal_Inspeksi | No_APAR | Lokasi | Jenis_APAR
 *   Kapasitas | Expired | Foto_URL | Placement_Final | Visibility_Final
 *   Cylinder_Final | Hose_Nozzle_Final | Pin_Seal_Final | Pressure_Gauge_Final
 *   Label_Expired_Final | Overall_Status | Catatan | Timestamp
 * ============================================================
 */

// ── Konfigurasi ────────────────────────────────────────────────
// GANTI dengan Spreadsheet ID Anda
// URL spreadsheet: https://docs.google.com/spreadsheets/d/[INI_SPREADSHEET_ID]/edit
var SPREADSHEET_ID = "1hEflcWfR-t4HzQ3MQQWpOBBD4uV5MgvC_MvUMw4vY5A";

// Secret key untuk keamanan (harus sama dengan APPS_SCRIPT_SECRET di .env.local)
var SECRET_KEY =
  "e4953409c4167610950c505a2895e1c58c27172ff57465fd6eecfd3bd78ff1d7";

// ── Sheet Names ────────────────────────────────────────────────
var SHEET_APAR = "Master_APAR";
var SHEET_JENIS = "Master_Jenis_APAR";
var SHEET_KAPASITAS = "Master_Kapasitas";
var SHEET_INSPEKSI = "Inspeksi_APAR";

// ── Helpers ────────────────────────────────────────────────────
function getSheet(name) {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    throw new Error('Sheet "' + name + '" tidak ditemukan');
  }
  return sheet;
}

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function checkSecret(params) {
  return Boolean(params && (params.secret || params.key) === SECRET_KEY);
}

function doGet(e) {
  try {
    var params = e && e.parameter ? e.parameter : {};
    if (!checkSecret(params))
      return jsonResponse({ success: false, error: "Unauthorized" });
    var action = params.action || "";
    if (action === "apar" || action === "master" || action === "getMasterApar")
      return getMasterApar();
    if (action === "getMasterJenis" || action === "jenis")
      return getMasterJenis();
    if (action === "getMasterKapasitas" || action === "kapasitas")
      return getMasterKapasitas();
    if (
      action === "getInspeksi" ||
      action === "inspeksi" ||
      action === "getInspection"
    ) {
      return getInspeksi(params.id);
    }
    if (action === "getNextSequence") return getNextSequence(params.date);
    return jsonResponse({
      success: false,
      error: "Action tidak dikenali: " + action,
    });
  } catch (err) {
    return jsonResponse({ success: false, error: err.message });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    if (!checkSecret(body))
      return jsonResponse({ success: false, error: "Unauthorized" });
    var action = body.action;
    if (action === "addApar") return addApar(body);
    if (action === "updateApar") return updateApar(body);
    if (action === "addJenis") return addJenis(body.jenis);
    if (action === "addKapasitas")
      return addKapasitas(body.kapasitas, body.satuan);
    if (action === "saveInspeksi" || action === "saveInspection")
      return saveInspeksi(body);
    if (action === "updateInspeksi" || action === "updateInspection")
      return updateInspeksi(body);
    if (action === "deleteInspeksi" || action === "deleteInspection")
      return deleteInspeksi(body);
    if (action === "uploadPhoto" || action === "upload")
      return uploadPhoto(body);
    return jsonResponse({
      success: false,
      error: "Action tidak dikenali: " + action,
    });
  } catch (err) {
    return jsonResponse({ success: false, error: err.message });
  }
}

// ── Master APAR ────────────────────────────────────────────────
function normalizeDateOnly(value) {
  if (value === null || value === undefined || value === "") return "";
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone(),
      "yyyy-MM-dd",
    );
  }

  var text = String(value).trim();
  var isoDate = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoDate) {
    return (
      isoDate[1] +
      "-" +
      isoDate[2].padStart(2, "0") +
      "-" +
      isoDate[3].padStart(2, "0")
    );
  }

  var dayFirstDate = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dayFirstDate) {
    return (
      dayFirstDate[3] +
      "-" +
      dayFirstDate[2].padStart(2, "0") +
      "-" +
      dayFirstDate[1].padStart(2, "0")
    );
  }

  var englishDate = text.match(
    /^(?:[A-Za-z]{3}\s+)?([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4})/,
  );
  if (englishDate) {
    var monthIndex = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ].indexOf(englishDate[1]);
    if (monthIndex >= 0) {
      return (
        englishDate[3] +
        "-" +
        String(monthIndex + 1).padStart(2, "0") +
        "-" +
        englishDate[2].padStart(2, "0")
      );
    }
  }

  var parsedDate = new Date(text);
  if (!isNaN(parsedDate.getTime())) {
    return (
      parsedDate.getUTCFullYear() +
      "-" +
      String(parsedDate.getUTCMonth() + 1).padStart(2, "0") +
      "-" +
      String(parsedDate.getUTCDate()).padStart(2, "0")
    );
  }
  return text;
}

function normalizeInspectionExpiredDates(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  var range = sheet.getRange(2, 7, lastRow - 1, 1);
  var values = range.getValues().map(function (row) {
    return [normalizeDateOnly(row[0])];
  });
  range.setValues(values);
}

function getMasterApar() {
  var sheet = getSheet(SHEET_APAR);
  var lastRow = sheet.getLastRow();
  var lastColumn = sheet.getLastColumn();
  if (lastRow < 2 || lastColumn < 1) {
    return jsonResponse({ success: true, data: [] });
  }
  var data = sheet.getRange(1, 1, lastRow, lastColumn).getValues();
  var headers = data[0].map(normalizeHeader);
  var noAparColumn = findHeaderColumn(headers, ["noapar", "no"]);
  var lokasiColumn = findHeaderColumn(headers, ["area", "lokasi"]);
  var jenisColumn = findHeaderColumn(headers, ["jenis", "jenisapar"]);
  var kapasitasColumn = findHeaderColumn(headers, ["kapasitas"]);
  var expiredColumn = findHeaderColumn(headers, ["expired", "kadaluarsa"]);
  var statusColumn = findHeaderColumn(headers, ["status"]);
  var result = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    if (noAparColumn < 0 || !row[noAparColumn]) continue;
    result.push({
      noApar: String(row[noAparColumn]).trim(),
      lokasi: lokasiColumn < 0 ? "" : String(row[lokasiColumn] || "").trim(),
      jenisApar: jenisColumn < 0 ? "" : String(row[jenisColumn] || "").trim(),
      kapasitas:
        kapasitasColumn < 0 ? "" : String(row[kapasitasColumn] || "").trim(),
      expired: expiredColumn < 0 ? "" : normalizeDateOnly(row[expiredColumn]),
      status:
        statusColumn < 0
          ? "Aktif"
          : String(row[statusColumn] || "Aktif").trim(),
    });
  }

  return jsonResponse({ success: true, data: result });
}

function addApar(body) {
  var sheet = getSheet(SHEET_APAR);
  var data = sheet.getDataRange().getValues();

  // Cek duplikat
  for (var i = 1; i < data.length; i++) {
    if (
      String(data[i][0]).trim().toLowerCase() ===
      body.noApar.trim().toLowerCase()
    ) {
      return jsonResponse({
        success: false,
        error: 'No APAR "' + body.noApar + '" sudah terdaftar',
      });
    }
  }

  sheet.appendRow([
    body.noApar.trim(),
    body.lokasi || "",
    body.jenisApar || "",
    body.kapasitas || "",
    body.expired || "",
    "Aktif",
  ]);

  return jsonResponse({ success: true, data: { noApar: body.noApar } });
}

function updateApar(body) {
  var sheet = getSheet(SHEET_APAR);
  var lastRow = sheet.getLastRow();
  var lastColumn = sheet.getLastColumn();
  if (lastRow < 2 || lastColumn < 1) {
    return jsonResponse({
      success: false,
      error: "APAR tidak ditemukan: " + String(body.noApar || ""),
    });
  }
  var data = sheet.getRange(1, 1, lastRow, lastColumn).getValues();
  var headers = data[0].map(normalizeHeader);
  var noAparColumn = findHeaderColumn(headers, ["noapar", "no"]);
  if (noAparColumn < 0) {
    return jsonResponse({
      success: false,
      error: 'Kolom "No APAR" tidak ditemukan.',
    });
  }
  var fieldUpdates = [
    { headers: ["area", "lokasi"], keys: ["lokasi", "Area", "Lokasi"] },
    {
      headers: ["jenis", "jenisapar"],
      keys: ["jenisApar", "Jenis", "Jenis APAR"],
    },
    { headers: ["kapasitas"], keys: ["kapasitas", "Kapasitas"] },
    { headers: ["expired", "kadaluarsa"], keys: ["expired", "Expired"] },
    { headers: ["status"], keys: ["status", "Status"] },
  ];

  for (var i = 1; i < data.length; i++) {
    if (
      String(data[i][noAparColumn]).trim().toLowerCase() ===
      String(body.noApar || body["No APAR"] || "")
        .trim()
        .toLowerCase()
    ) {
      fieldUpdates.forEach(function (field) {
        var column = findHeaderColumn(headers, field.headers);
        if (column < 0) return;
        for (var j = 0; j < field.keys.length; j++) {
          if (body[field.keys[j]] !== undefined) {
            sheet.getRange(i + 1, column + 1).setValue(body[field.keys[j]]);
            break;
          }
        }
      });
      return jsonResponse({ success: true, data: { noApar: body.noApar } });
    }
  }

  return jsonResponse({
    success: false,
    error: "APAR tidak ditemukan: " + body.noApar,
  });
}

// ── Master Jenis ───────────────────────────────────────────────
function getMasterJenis() {
  var sheet = getSheet(SHEET_JENIS);
  var data = sheet.getDataRange().getValues();
  var result = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    if (!row[0]) continue;
    result.push({
      id: String(row[0]).trim(),
      jenis: String(row[1] || "").trim(),
      status: String(row[2] || "Aktif").trim(),
    });
  }

  return jsonResponse({ success: true, data: result });
}

function addJenis(jenis) {
  if (!jenis || !jenis.trim()) {
    return jsonResponse({ success: false, error: "Jenis tidak boleh kosong" });
  }

  var sheet = getSheet(SHEET_JENIS);
  var data = sheet.getDataRange().getValues();

  // Cek duplikat (case-insensitive)
  for (var i = 1; i < data.length; i++) {
    if (
      String(data[i][1]).trim().toLowerCase() === jenis.trim().toLowerCase()
    ) {
      return jsonResponse({
        success: true,
        data: {
          id: String(data[i][0]).trim(),
          jenis: String(data[i][1]).trim(),
          status: String(data[i][2] || "Aktif").trim(),
        },
      });
    }
  }

  // Generate ID baru
  var newId = "J" + String(Date.now()).slice(-4);
  sheet.appendRow([newId, jenis.trim(), "Aktif"]);

  return jsonResponse({
    success: true,
    data: { id: newId, jenis: jenis.trim(), status: "Aktif" },
  });
}

// ── Master Kapasitas ───────────────────────────────────────────
function getMasterKapasitas() {
  var sheet = getSheet(SHEET_KAPASITAS);
  var data = sheet.getDataRange().getValues();
  var result = [];

  for (var i = 1; i < data.length; i++) {
    var row = data[i];
    if (!row[0]) continue;
    result.push({
      id: String(row[0]).trim(),
      kapasitas: parseFloat(row[1]) || 0,
      satuan: String(row[2] || "Kg").trim(),
      status: String(row[3] || "Aktif").trim(),
    });
  }

  // Sort by kapasitas ascending
  result.sort(function (a, b) {
    return a.kapasitas - b.kapasitas;
  });

  return jsonResponse({ success: true, data: result });
}

function addKapasitas(kapasitas, satuan) {
  var kapNum = parseFloat(kapasitas);
  if (isNaN(kapNum) || kapNum <= 0) {
    return jsonResponse({
      success: false,
      error: "Nilai kapasitas tidak valid",
    });
  }

  var sheet = getSheet(SHEET_KAPASITAS);
  var data = sheet.getDataRange().getValues();

  // Cek duplikat (toleransi 0.001)
  for (var i = 1; i < data.length; i++) {
    var existing = parseFloat(data[i][1]);
    if (Math.abs(existing - kapNum) < 0.001) {
      return jsonResponse({
        success: true,
        data: {
          id: String(data[i][0]).trim(),
          kapasitas: existing,
          satuan: String(data[i][2] || "Kg").trim(),
          status: String(data[i][3] || "Aktif").trim(),
        },
      });
    }
  }

  var newId = "K" + String(Date.now()).slice(-4);
  var satFinal = (satuan || "Kg").trim();
  sheet.appendRow([newId, kapNum, satFinal, "Aktif"]);

  return jsonResponse({
    success: true,
    data: { id: newId, kapasitas: kapNum, satuan: satFinal, status: "Aktif" },
  });
}

// ── Inspeksi ───────────────────────────────────────────────────
function getInspectionSheetData(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var values = sheet.getRange(1, 1, lastRow, 18).getValues();
  var headers = values[0].map(function (header) {
    return String(header).trim();
  });
  return values.slice(1).map(function (valuesRow) {
    var row = {};
    headers.forEach(function (header, index) {
      row[header] = valuesRow[index];
    });
    return row;
  });
}

function getInspeksi(id) {
  var sheet = getSheet(SHEET_INSPEKSI);
  normalizeInspectionExpiredDates(sheet);
  var rows = getInspectionSheetData(sheet);
  var result = [];

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var inspectionId = String(row["Inspection_ID"] || "").trim();
    if (!inspectionId) continue;

    var overallStatus = String(row["Overall_Status"] || "PERLU REVIEW");
    var checksFinal = {
      placement: String(row["Placement_Final"] || "TIDAK DAPAT DIDETEKSI"),
      visibility: String(row["Visibility_Final"] || "TIDAK DAPAT DIDETEKSI"),
      cylinder: String(row["Cylinder_Final"] || "TIDAK DAPAT DIDETEKSI"),
      hose_nozzle: String(row["Hose_Nozzle_Final"] || "TIDAK DAPAT DIDETEKSI"),
      pin_seal: String(row["Pin_Seal_Final"] || "TIDAK DAPAT DIDETEKSI"),
      pressure_gauge: String(
        row["Pressure_Gauge_Final"] || "TIDAK DAPAT DIDETEKSI",
      ),
      label_expired: String(
        row["Label_Expired_Final"] || "TIDAK DAPAT DIDETEKSI",
      ),
    };
    var fotoUrl = String(row["Foto_URL"] || "");
    var catatan = String(row["Catatan"] || "");
    var record = {
      inspeksiId: inspectionId,
      inspectionId: inspectionId,
      tanggalInspeksi: String(row["Tanggal_Inspeksi"] || "").trim(),
      noApar: String(row["No_APAR"] || "").trim(),
      lokasi: String(row["Lokasi"] || "").trim(),
      jenisApar: String(row["Jenis_APAR"] || "").trim(),
      kapasitas: String(row["Kapasitas"] || "").trim(),
      expired: String(row["Expired"] || "").trim(),
      fotoUrl: fotoUrl,
      foto: fotoUrl
        ? [{ slotId: "full-apar", label: "Foto APAR", url: fotoUrl }]
        : [],
      checklist: checksFinal,
      checksFinal: checksFinal,
      placement_final: checksFinal.placement,
      visibility_final: checksFinal.visibility,
      cylinder_final: checksFinal.cylinder,
      hose_nozzle_final: checksFinal.hose_nozzle,
      pin_seal_final: checksFinal.pin_seal,
      pressure_gauge_final: checksFinal.pressure_gauge,
      label_expired_final: checksFinal.label_expired,
      kesimpulan:
        overallStatus === "LAYAK"
          ? "Layak"
          : overallStatus === "TIDAK LAYAK"
            ? "Tidak Layak"
            : "Perlu Review",
      overallStatus: overallStatus,
      catatan: catatan,
      timestamp: String(row["Timestamp"] || "").trim(),
    };

    if (id) {
      if (record.inspeksiId === id) {
        return jsonResponse({ success: true, data: record });
      }
    } else {
      result.push(record);
    }
  }

  if (id) {
    return jsonResponse({ success: false, error: "Inspeksi tidak ditemukan" });
  }

  result.sort(function (a, b) {
    return new Date(b.timestamp) - new Date(a.timestamp);
  });
  return jsonResponse({ success: true, data: result });
}

function getNextSequence(dateStr) {
  var sheet = getSheet(SHEET_INSPEKSI);
  var lastRow = sheet.getLastRow();
  var data = lastRow > 0 ? sheet.getRange(1, 1, lastRow, 18).getValues() : [];
  var datePart = dateStr.replace(/-/g, "");
  var count = 0;

  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).includes(datePart)) count++;
  }

  return jsonResponse({ success: true, data: { sequence: count + 1 } });
}

function finalChecklist(body) {
  function finalValue(value) {
    if (
      value === "SESUAI" ||
      value === "TIDAK SESUAI" ||
      value === "TIDAK DAPAT DIDETEKSI"
    )
      return value;
    return "TIDAK DAPAT DIDETEKSI";
  }

  return {
    placement: finalValue(body.Placement_Final || body.placement_final),
    visibility: finalValue(body.Visibility_Final || body.visibility_final),
    cylinder: finalValue(body.Cylinder_Final || body.cylinder_final),
    hose_nozzle: finalValue(body.Hose_Nozzle_Final || body.hose_nozzle_final),
    pin_seal: finalValue(body.Pin_Seal_Final || body.pin_seal_final),
    pressure_gauge: finalValue(
      body.Pressure_Gauge_Final || body.pressure_gauge_final,
    ),
    label_expired: finalValue(
      body.Label_Expired_Final || body.label_expired_final,
    ),
  };
}

function inspectionOverallStatus(body, final) {
  var statuses = Object.keys(final).map(function (key) {
    return final[key];
  });
  if (statuses.indexOf("TIDAK SESUAI") !== -1) return "TIDAK LAYAK";
  if (statuses.indexOf("TIDAK DAPAT DIDETEKSI") !== -1) return "PERLU REVIEW";
  return "LAYAK";
}

function buildInspectionRow(body) {
  var final = finalChecklist(body);
  var catatan = body.Catatan || body.catatan || "";
  var fotoUrl = body.Foto_URL || body.fotoUrl || "";
  var row = [
    body.Inspection_ID || body.inspectionId || body.inspeksiId || "",
    body.Tanggal_Inspeksi || body.tanggalInspeksi || body.tanggal || "",
    body.No_APAR || body.noApar || "",
    body.Lokasi || body.lokasi || "",
    body.Jenis_APAR || body.jenisApar || body.jenis || "",
    body.Kapasitas || body.kapasitas || "",
    normalizeDateOnly(body.Expired || body.expired || ""),
    fotoUrl,
    final.placement,
    final.visibility,
    final.cylinder,
    final.hose_nozzle,
    final.pin_seal,
    final.pressure_gauge,
    final.label_expired,
    inspectionOverallStatus(body, final),
    catatan,
    new Date(),
  ];
  if (row.length !== 18) throw new Error("Inspeksi harus tepat 18 kolom A:R");
  return row;
}

function clearOverflowColumns(sheet) {
  var lastColumn = sheet.getLastColumn();
  var lastRow = sheet.getLastRow();
  if (lastColumn > 18 && lastRow > 0) {
    sheet.getRange(1, 19, lastRow, lastColumn - 18).clearContent();
  }
}

function saveInspeksi(body) {
  var sheet = getSheet(SHEET_INSPEKSI);
  var row = buildInspectionRow(body);
  sheet.appendRow(row);
  normalizeInspectionExpiredDates(sheet);
  clearOverflowColumns(sheet);
  return jsonResponse({ success: true, data: { inspeksiId: row[0] } });
}

function updateInspeksi(body) {
  var inspectionId = String(
    body.Inspection_ID || body.inspeksiId || body.inspectionId || "",
  ).trim();
  if (!inspectionId) throw new Error("ID inspeksi wajib diisi");

  var sheet =
    SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName("Inspeksi_APAR");
  if (!sheet) throw new Error("Sheet Inspeksi_APAR tidak ditemukan");
  var lastRow = sheet.getLastRow();
  var values = lastRow > 0 ? sheet.getRange(1, 1, lastRow, 18).getValues() : [];
  if (values.length < 2)
    throw new Error("Inspeksi tidak ditemukan: " + inspectionId);
  var headers = values[0].map(normalizeHeader);
  var idColumn = findHeaderColumn(headers, ["inspectionid", "idinspeksi"]);
  if (idColumn < 0) idColumn = 0;
  var final = finalChecklist(body);
  var overall = inspectionOverallStatus(body, final);

  for (var i = 1; i < values.length; i++) {
    if (String(values[i][idColumn]).trim() !== inspectionId) continue;
    var catatan =
      body.Catatan !== undefined
        ? String(body.Catatan)
        : body.catatan !== undefined
          ? String(body.catatan)
          : String(values[i][16] || "");
    var updateRange = [
      [
        final.placement,
        final.visibility,
        final.cylinder,
        final.hose_nozzle,
        final.pin_seal,
        final.pressure_gauge,
        final.label_expired,
        overall,
        catatan,
      ],
    ];
    sheet.getRange(i + 1, 9, 1, 9).setValues(updateRange);
    clearOverflowColumns(sheet);
    return jsonResponse({ success: true, data: { inspeksiId: inspectionId } });
  }

  throw new Error("Inspeksi tidak ditemukan: " + inspectionId);
}

function deleteInspeksi(body) {
  var ids = Array.isArray(body.ids) ? body.ids : [body.inspeksiId || body.id];
  var idSet = {};
  ids.forEach(function (id) {
    if (id) idSet[String(id).trim()] = true;
  });
  var requestedIds = Object.keys(idSet);
  if (requestedIds.length === 0) throw new Error("Pilih minimal satu inspeksi");

  var sheet =
    SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName("Inspeksi_APAR");
  if (!sheet) throw new Error("Sheet Inspeksi_APAR tidak ditemukan");
  var lastRow = sheet.getLastRow();
  var values = lastRow > 0 ? sheet.getRange(1, 1, lastRow, 18).getValues() : [];
  var headers = values.length ? values[0].map(normalizeHeader) : [];
  var idColumn = findHeaderColumn(headers, [
    "inspectionid",
    "inspeksiid",
    "idinspeksi",
  ]);
  if (idColumn < 0) idColumn = 0;
  var rowsToDelete = [];
  for (var i = 1; i < values.length; i++) {
    if (idSet[String(values[i][idColumn]).trim()]) rowsToDelete.push(i + 1);
  }

  rowsToDelete
    .sort(function (a, b) {
      return b - a;
    })
    .forEach(function (row) {
      sheet.deleteRow(row);
    });

  return jsonResponse({
    success: true,
    data: {
      deletedCount: rowsToDelete.length,
      requestedCount: requestedIds.length,
    },
  });
}

function normalizeHeader(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findHeaderColumn(headers, aliases) {
  for (var i = 0; i < headers.length; i++) {
    if (aliases.indexOf(headers[i]) !== -1) return i;
  }
  return -1;
}

function setHeaderValue(row, headers, aliases, value) {
  var column = findHeaderColumn(headers, aliases);
  if (column >= 0) row[column] = value;
}

function uploadPhoto(body) {
  if (!body.base64 || !body.fileName || !body.noApar || !body.inspeksiId) {
    throw new Error("Data foto tidak lengkap");
  }

  var folderId =
    PropertiesService.getScriptProperties().getProperty("DRIVE_FOLDER_ID");
  if (!folderId) {
    throw new Error("Script Property DRIVE_FOLDER_ID belum diatur");
  }

  var rootFolder = DriveApp.getFolderById(folderId);
  var aparFolders = rootFolder.getFoldersByName(String(body.noApar));
  var aparFolder = aparFolders.hasNext()
    ? aparFolders.next()
    : rootFolder.createFolder(String(body.noApar));
  var inspectionFolders = aparFolder.getFoldersByName(String(body.inspeksiId));
  var inspectionFolder = inspectionFolders.hasNext()
    ? inspectionFolders.next()
    : aparFolder.createFolder(String(body.inspeksiId));

  var base64Data = String(body.base64);
  var commaIndex = base64Data.indexOf(",");
  if (commaIndex !== -1) base64Data = base64Data.substring(commaIndex + 1);

  var blob = Utilities.newBlob(
    Utilities.base64Decode(base64Data),
    body.mimeType || "image/jpeg",
    body.fileName,
  );
  var file = inspectionFolder.createFile(blob);

  // Folder induk sudah "Anyone with the link", jadi file mewarisi aksesnya.
  // setSharing per file hanya dicoba, tidak boleh membuat upload gagal.
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (sharingError) {
    Logger.log("setSharing dilewati: " + sharingError.message);
  }

  return jsonResponse({
    success: true,
    data: { url: file.getDownloadUrl(), fileId: file.getId() },
  });
}

function testDriveAccess() {
  var folderId =
    PropertiesService.getScriptProperties().getProperty("DRIVE_FOLDER_ID");
  if (!folderId)
    throw new Error("Script Property DRIVE_FOLDER_ID belum diatur");
  Logger.log(
    "Folder Drive dapat diakses: " + DriveApp.getFolderById(folderId).getName(),
  );
}

// ── Utils ──────────────────────────────────────────────────────
function tryParseJSON(str, fallback) {
  try {
    if (typeof str === "string" && str.trim()) {
      return JSON.parse(str);
    }
    if (typeof str === "object") return str;
    return fallback;
  } catch (e) {
    return fallback;
  }
}
