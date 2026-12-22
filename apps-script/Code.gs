/**
 * Google Apps Script — Sistem Inspeksi APAR
 *
 * Setup:
 * 1. Buat Google Spreadsheet dengan sheet: Master_APAR, Master_Jenis_APAR,
 *    Master_Kapasitas, Inspeksi_APAR
 * 2. Buat folder "INSPEKSI APAR" di Google Drive, catat folder ID-nya
 * 3. Di Apps Script: File > Project Properties > Script Properties
 *    - SPREADSHEET_ID = ID spreadsheet Anda
 *    - DRIVE_FOLDER_ID = ID folder "INSPEKSI APAR" di Drive
 *    - SECRET = secret key yang sama dengan .env.local di Next.js
 * 4. Deploy sebagai Web App:
 *    - Execute as: Me
 *    - Who has access: Anyone (karena Next.js proxy yang membatasi akses)
 * 5. Salin Web App URL ke .env.local sebagai APPS_SCRIPT_URL
 */

// ── Config ─────────────────────────────────────────────────────────────────────
var PROPS = PropertiesService.getScriptProperties();
var SS_ID = PROPS.getProperty("SPREADSHEET_ID");
var ROOT_FOLDER_ID = PROPS.getProperty("DRIVE_FOLDER_ID");
var SECRET = PROPS.getProperty("SECRET");

// ── Sheets config ──────────────────────────────────────────────────────────────
var SHEET_NAMES = {
  MASTER_APAR: "Master_APAR",
  MASTER_JENIS: "Master_Jenis_APAR",
  MASTER_KAPASITAS: "Master_Kapasitas",
  INSPEKSI: "Inspeksi_APAR",
};

// ── Auth helper ────────────────────────────────────────────────────────────────
function validateSecret(params) {
  var secret = params.secret || (params.parameter && params.parameter.secret);
  if (secret !== SECRET) {
    throw new Error("Unauthorized");
  }
}

// ── Response helpers ───────────────────────────────────────────────────────────
function ok(data) {
  return ContentService.createTextOutput(
    JSON.stringify({ success: true, data: data }),
  ).setMimeType(ContentService.MimeType.JSON);
}

function err(message) {
  return ContentService.createTextOutput(
    JSON.stringify({ success: false, error: message }),
  ).setMimeType(ContentService.MimeType.JSON);
}

// ── Spreadsheet helpers ────────────────────────────────────────────────────────
function getSheet(name) {
  var ss = SpreadsheetApp.openById(SS_ID);
  return ss.getSheetByName(name);
}

function sheetToObjects(sheet, maxColumns) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var columnCount = maxColumns || sheet.getLastColumn();
  var data = sheet.getRange(1, 1, lastRow, columnCount).getValues();
  var headers = data[0].map(function (h) {
    return String(h).trim();
  });
  return data.slice(1).map(function (row) {
    var obj = {};
    headers.forEach(function (h, i) {
      obj[h] = row[i];
    });
    return obj;
  });
}

function clearInspectionOverflow(sheet) {
  var lastColumn = sheet.getLastColumn();
  var lastRow = sheet.getLastRow();
  if (lastColumn > 18 && lastRow > 0) {
    sheet.getRange(1, 19, lastRow, lastColumn - 18).clearContent();
  }
}

// ── GET handler ────────────────────────────────────────────────────────────────
function doGet(e) {
  try {
    validateSecret(e);
    var action = e.parameter.action;

    if (action === "getMasterApar") return getMasterApar();
    if (action === "getMasterJenis") return getMasterJenis();
    if (action === "getMasterKapasitas") return getMasterKapasitas();
    if (action === "getInspeksi") return getInspeksi(e.parameter.id);
    if (action === "getNextSequence") return getNextSequence(e.parameter.date);
    if (action === "getDashboard") return getDashboard();

    return err("Unknown action: " + action);
  } catch (ex) {
    return err(ex.message || "Internal error");
  }
}

// ── POST handler ───────────────────────────────────────────────────────────────
function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    validateSecret(body);
    var action = body.action;

    if (action === "saveInspeksi" || action === "saveInspection")
      return saveInspeksi(body);
    if (action === "updateInspeksi" || action === "updateInspection")
      return updateInspeksi(body);
    if (action === "updateApar") return updateApar(body);
    if (action === "uploadPhoto") return uploadPhoto(body);

    return err("Unknown action: " + action);
  } catch (ex) {
    return err(ex.message || "Internal error");
  }
}

// ── Master APAR ────────────────────────────────────────────────────────────────
function getMasterApar() {
  var sheet = getSheet(SHEET_NAMES.MASTER_APAR);
  var rows = sheetToObjects(sheet);
  var result = rows
    .map(function (r) {
      return {
        noApar: r["No APAR"],
        lokasi: r["Lokasi"] || r["Area"] || "",
        jenisApar: r["Jenis APAR"] || r["Jenis"] || "",
        kapasitas: r["Kapasitas"],
        expired: r["Expired"] || "",
        status: r["Status"],
      };
    })
    .filter(function (r) {
      return r.status === "Aktif";
    });
  return ok(result);
}

function updateApar(data) {
  var sheet = getSheet(SHEET_NAMES.MASTER_APAR);
  var lastRow = sheet.getLastRow();
  var lastColumn = sheet.getLastColumn();
  if (lastRow < 2 || lastColumn < 1) {
    return err("APAR tidak ditemukan: " + String(data.noApar || ""));
  }

  var values = sheet.getRange(1, 1, lastRow, lastColumn).getValues();
  var headers = values[0].map(function (header) {
    return String(header)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  });
  var noApar = String(data.noApar || data["No APAR"] || "").trim();
  var idColumn = headers.indexOf("noapar");
  if (idColumn < 0) return err('Kolom "No APAR" tidak ditemukan.');

  for (var i = 1; i < values.length; i++) {
    if (String(values[i][idColumn]).trim() !== noApar) continue;
    var fieldUpdates = [
      { names: ["lokasi", "area"], values: ["lokasi", "Lokasi", "Area"] },
      {
        names: ["jenisapar", "jenis"],
        values: ["jenisApar", "Jenis APAR", "Jenis"],
      },
      { names: ["kapasitas"], values: ["kapasitas", "Kapasitas"] },
      { names: ["expired"], values: ["expired", "Expired"] },
      { names: ["status"], values: ["status", "Status"] },
    ];

    fieldUpdates.forEach(function (field) {
      var value;
      for (var j = 0; j < field.values.length; j++) {
        if (data[field.values[j]] !== undefined) {
          value = data[field.values[j]];
          break;
        }
      }
      if (value === undefined) return;
      var column = -1;
      for (var k = 0; k < field.names.length && column < 0; k++) {
        column = headers.indexOf(field.names[k]);
      }
      if (column >= 0) sheet.getRange(i + 1, column + 1).setValue(value);
    });

    return ok({ noApar: noApar });
  }

  return err("APAR tidak ditemukan: " + noApar);
}

// ── Master Jenis ───────────────────────────────────────────────────────────────
function getMasterJenis() {
  var sheet = getSheet(SHEET_NAMES.MASTER_JENIS);
  var rows = sheetToObjects(sheet);
  var result = rows
    .filter(function (r) {
      return r["Status"] === "Aktif";
    })
    .map(function (r) {
      return { id: r["ID"], jenis: r["Jenis APAR"], status: r["Status"] };
    });
  return ok(result);
}

// ── Master Kapasitas ───────────────────────────────────────────────────────────
function getMasterKapasitas() {
  var sheet = getSheet(SHEET_NAMES.MASTER_KAPASITAS);
  var rows = sheetToObjects(sheet);
  var result = rows
    .filter(function (r) {
      return r["Status"] === "Aktif";
    })
    .map(function (r) {
      return {
        id: r["ID"],
        kapasitas: parseFloat(r["Kapasitas"]),
        satuan: r["Satuan"],
        status: r["Status"],
      };
    });
  return ok(result);
}

// ── Get Inspeksi ───────────────────────────────────────────────────────────────
function getInspeksi(id) {
  var sheet = getSheet(SHEET_NAMES.INSPEKSI);
  var rows = sheetToObjects(sheet, 18);

  if (id) {
    var found = rows.find(function (r) {
      return (
        String(r["Inspection_ID"] || r["Inspection ID"] || "") === String(id)
      );
    });
    if (!found) return err("Inspeksi tidak ditemukan");
    return ok(rowToInspeksiRecord(found));
  }

  // Return all, sorted newest first
  var result = rows.map(rowToInspeksiRecord).sort(function (a, b) {
    return new Date(b.timestamp) - new Date(a.timestamp);
  });
  return ok(result);
}

function rowToInspeksiRecord(r) {
  var checksFinal = {
    placement: r["Placement_Final"] || "TIDAK DAPAT DIDETEKSI",
    visibility: r["Visibility_Final"] || "TIDAK DAPAT DIDETEKSI",
    cylinder: r["Cylinder_Final"] || "TIDAK DAPAT DIDETEKSI",
    hose_nozzle: r["Hose_Nozzle_Final"] || "TIDAK DAPAT DIDETEKSI",
    pin_seal: r["Pin_Seal_Final"] || "TIDAK DAPAT DIDETEKSI",
    pressure_gauge: r["Pressure_Gauge_Final"] || "TIDAK DAPAT DIDETEKSI",
    label_expired: r["Label_Expired_Final"] || "TIDAK DAPAT DIDETEKSI",
  };
  var overallStatus = String(r["Overall_Status"] || "PERLU REVIEW");
  var catatan = String(r["Catatan"] || "");
  var fotoUrl = String(r["Foto_URL"] || "");
  return {
    inspeksiId: String(r["Inspection_ID"] || ""),
    inspectionId: String(r["Inspection_ID"] || ""),
    noApar: String(r["No_APAR"] || ""),
    lokasi: String(r["Lokasi"] || ""),
    jenisApar: String(r["Jenis_APAR"] || ""),
    kapasitas: String(r["Kapasitas"] || ""),
    expired: String(r["Expired"] || ""),
    tanggalInspeksi: String(r["Tanggal_Inspeksi"] || ""),
    checklist: checksFinal,
    checksFinal: checksFinal,
    fotoUrl: fotoUrl,
    foto: fotoUrl
      ? [{ slotId: "full-apar", label: "Foto APAR", url: fotoUrl }]
      : [],
    tindakanPerbaikan: {
      perluPerbaikan: Object.keys(checksFinal).some(function (key) {
        return checksFinal[key] === "TIDAK SESUAI";
      }),
      keterangan: catatan,
    },
    kesimpulan:
      overallStatus === "LAYAK"
        ? "Layak"
        : overallStatus === "TIDAK LAYAK"
          ? "Tidak Layak"
          : "Perlu Review",
    overallStatus: overallStatus,
    catatan: catatan,
    timestamp: r["Timestamp"],
    placement_final: checksFinal.placement,
    visibility_final: checksFinal.visibility,
    cylinder_final: checksFinal.cylinder,
    hose_nozzle_final: checksFinal.hose_nozzle,
    pin_seal_final: checksFinal.pin_seal,
    pressure_gauge_final: checksFinal.pressure_gauge,
    label_expired_final: checksFinal.label_expired,
  };
}

// ── Get Next Sequence ──────────────────────────────────────────────────────────
function getNextSequence(dateStr) {
  var sheet = getSheet(SHEET_NAMES.INSPEKSI);
  var rows = sheetToObjects(sheet, 18);
  var datePart = dateStr.replace(/-/g, "");
  var count = rows.filter(function (r) {
    return String(r["Inspection_ID"] || r["Inspection ID"] || "").includes(
      datePart,
    );
  }).length;
  return ok({ sequence: count + 1 });
}

// ── Save Inspeksi ──────────────────────────────────────────────────────────────
function getFinalChecklist(data) {
  function finalStatus(value) {
    if (
      value === "SESUAI" ||
      value === "TIDAK SESUAI" ||
      value === "TIDAK DAPAT DIDETEKSI"
    ) {
      return value;
    }
    return "TIDAK DAPAT DIDETEKSI";
  }

  return {
    placement: finalStatus(data.Placement_Final || data.placement_final),
    visibility: finalStatus(data.Visibility_Final || data.visibility_final),
    cylinder: finalStatus(data.Cylinder_Final || data.cylinder_final),
    hose_nozzle: finalStatus(data.Hose_Nozzle_Final || data.hose_nozzle_final),
    pin_seal: finalStatus(data.Pin_Seal_Final || data.pin_seal_final),
    pressure_gauge: finalStatus(
      data.Pressure_Gauge_Final || data.pressure_gauge_final,
    ),
    label_expired: finalStatus(
      data.Label_Expired_Final || data.label_expired_final,
    ),
  };
}

function saveInspeksi(data) {
  var sheet = getSheet(SHEET_NAMES.INSPEKSI);
  var finalChecklist = getFinalChecklist(data);
  var inspectionId = data.Inspection_ID || data.inspectionId || data.inspeksiId;
  var photoUrl = data.Foto_URL || data.fotoUrl || "";
  var catatan = String(data.Catatan || data.catatan || "");
  var finalStatuses = Object.keys(finalChecklist).map(function (key) {
    return finalChecklist[key];
  });
  var overallStatus =
    finalStatuses.indexOf("TIDAK SESUAI") !== -1
      ? "TIDAK LAYAK"
      : finalStatuses.indexOf("TIDAK DAPAT DIDETEKSI") !== -1
        ? "PERLU REVIEW"
        : "LAYAK";

  var row = [
    inspectionId,
    data.Tanggal_Inspeksi || data.tanggalInspeksi || data.tanggal || "",
    data.No_APAR || data.noApar || "",
    data.Lokasi || data.lokasi || "",
    data.Jenis_APAR || data.jenisApar || data.jenis || "",
    data.Kapasitas || data.kapasitas || "",
    data.Expired || data.expired || "",
    photoUrl,
    finalChecklist.placement,
    finalChecklist.visibility,
    finalChecklist.cylinder,
    finalChecklist.hose_nozzle,
    finalChecklist.pin_seal,
    finalChecklist.pressure_gauge,
    finalChecklist.label_expired,
    overallStatus,
    catatan,
    new Date(),
  ];
  if (row.length !== 18) throw new Error("Inspeksi harus tepat 18 kolom A:R");

  sheet.appendRow(row);
  clearInspectionOverflow(sheet);

  return ok({ inspeksiId: inspectionId });
}

function updateInspeksi(data) {
  var sheet = getSheet(SHEET_NAMES.INSPEKSI);
  var inspectionId = String(
    data.Inspection_ID || data.inspectionId || data.inspeksiId || "",
  );
  if (!inspectionId) throw new Error("Inspection_ID wajib diisi");

  var lastRow = sheet.getLastRow();
  var values = lastRow > 0 ? sheet.getRange(1, 1, lastRow, 18).getValues() : [];
  var final = getFinalChecklist(data);
  var finalValues = Object.keys(final).map(function (key) {
    return final[key];
  });
  var overall =
    finalValues.indexOf("TIDAK SESUAI") !== -1
      ? "TIDAK LAYAK"
      : finalValues.indexOf("TIDAK DAPAT DIDETEKSI") !== -1
        ? "PERLU REVIEW"
        : "LAYAK";

  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]) !== inspectionId) continue;
    var catatan =
      data.Catatan !== undefined
        ? String(data.Catatan)
        : data.catatan !== undefined
          ? String(data.catatan)
          : String(values[i][16] || "");
    var finalRange = [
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

    sheet.getRange(i + 1, 9, 1, 9).setValues(finalRange);
    clearInspectionOverflow(sheet);
    return ok({ inspeksiId: inspectionId });
  }
  throw new Error("Inspeksi tidak ditemukan: " + inspectionId);
}

// ── Test & Auth Helper (Jalankan fungsi ini di editor untuk tes & verifikasi izin) ────
function testKoneksiDriveDanSheet() {
  Logger.log("1. Menguji koneksi Google Spreadsheet...");
  var ss = SpreadsheetApp.openById(SS_ID);
  Logger.log("✓ Spreadsheet Terhubung: " + ss.getName());

  Logger.log("2. Menguji folder Google Drive...");
  var folder;
  if (ROOT_FOLDER_ID) {
    try {
      folder = DriveApp.getFolderById(ROOT_FOLDER_ID);
      Logger.log("✓ Folder Drive Terhubung (dari ID): " + folder.getName());
    } catch (err) {
      Logger.log("⚠ Gagal buka folder dari ID: " + err.message);
    }
  }
  if (!folder) {
    var folders = DriveApp.getFoldersByName("INSPEKSI APAR");
    folder = folders.hasNext() ? folders.next() : DriveApp.createFolder("INSPEKSI APAR");
    Logger.log("✓ Folder Drive Terhubung (dari Nama): " + folder.getName());
  }

  Logger.log("3. Semua izin Google Drive & Spreadsheet SUDAH LENGKAP & AKTIF!");
}
function getRootDriveFolder() {
  if (ROOT_FOLDER_ID) {
    try {
      return DriveApp.getFolderById(ROOT_FOLDER_ID);
    } catch (e) {
      Logger.log("Warning: ROOT_FOLDER_ID tidak dapat diakses (" + e.message + "). Menggunakan folder fallback.");
    }
  }
  var folders = DriveApp.getFoldersByName("INSPEKSI APAR");
  return folders.hasNext()
    ? folders.next()
    : DriveApp.createFolder("INSPEKSI APAR");
}

// ── Upload Photo ───────────────────────────────────────────────────────────────
function uploadPhoto(data) {
  var rootFolder = getRootDriveFolder();

  // Create or get APAR folder
  var aparFolderName = data.noApar;
  var aparFolders = rootFolder.getFoldersByName(aparFolderName);
  var aparFolder = aparFolders.hasNext()
    ? aparFolders.next()
    : rootFolder.createFolder(aparFolderName);

  // Create or get Inspection ID folder
  var insFolderName = data.inspeksiId;
  var insFolders = aparFolder.getFoldersByName(insFolderName);
  var insFolder = insFolders.hasNext()
    ? insFolders.next()
    : aparFolder.createFolder(insFolderName);

  // Decode base64 and save
  var base64Data = data.base64.includes(",")
    ? data.base64.split(",")[1]
    : data.base64;
  var blob = Utilities.newBlob(
    Utilities.base64Decode(base64Data),
    data.mimeType || "image/jpeg",
    data.fileName,
  );

  var file = insFolder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  return ok({
    url: file.getDownloadUrl(),
    fileId: file.getId(),
  });
}

// ── Dashboard Stats ────────────────────────────────────────────────────────────
function getDashboard() {
  var aparSheet = getSheet(SHEET_NAMES.MASTER_APAR);
  var insSheet = getSheet(SHEET_NAMES.INSPEKSI);

  var aparRows = sheetToObjects(aparSheet).filter(function (r) {
    return r["Status"] === "Aktif";
  });
  var insRows = sheetToObjects(insSheet, 18);

  var now = new Date();
  var thisMonth =
    now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");

  // Unique inspected APARs
  var inspectedIds = new Set(
    insRows.map(function (r) {
      return r["No APAR"];
    }),
  );

  // Layak/Tidak Layak (latest per APAR)
  var latestByApar = {};
  insRows.forEach(function (r) {
    var existing = latestByApar[r["No APAR"]];
    if (
      !existing ||
      new Date(r["Timestamp"]) > new Date(existing["Timestamp"])
    ) {
      latestByApar[r["No APAR"]] = r;
    }
  });

  var layak = Object.values(latestByApar).filter(function (r) {
    return r["Kesimpulan"] === "Layak";
  }).length;
  var tidakLayak = Object.values(latestByApar).filter(function (r) {
    return r["Kesimpulan"] === "Tidak Layak";
  }).length;
  var bulanIni = insRows.filter(function (r) {
    return String(r["Tanggal Inspeksi"]).startsWith(thisMonth);
  }).length;

  return ok({
    totalApar: aparRows.length,
    sudahDiinspeksi: inspectedIds.size,
    belumDiinspeksi: aparRows.length - inspectedIds.size,
    layak: layak,
    tidakLayak: tidakLayak,
    inspeksiBulanIni: bulanIni,
  });
}
