/**
 * apps-script.ts
 *
 * Abstraction layer between Next.js API routes and Google Apps Script.
 * Uses 'key' query parameter (and POST body key) for security.
 */

import type {
  Apar,
  AparStatus,
  JenisApar,
  KapasitasApar,
  CheckStatus,
  InspeksiRecord,
  InspeksiSheetPayload,
  DashboardStats,
  ApiResponse,
} from "./types";
import {
  MOCK_APAR,
  MOCK_JENIS_APAR,
  MOCK_KAPASITAS,
  MOCK_INSPEKSI,
  MOCK_DASHBOARD,
} from "./mock-data";
import { normalizeDriveImageUrl } from "./utils";

// ── Config ─────────────────────────────────────────────────────────────────────
const APPS_SCRIPT_URL = process.env.APPS_SCRIPT_URL || "";
const APPS_SCRIPT_SECRET = process.env.APPS_SCRIPT_SECRET || "";

// Mock is ONLY active when APPS_SCRIPT_URL is not provided or NEXT_PUBLIC_USE_MOCK is explicitly true without URL
const USE_MOCK =
  process.env.NEXT_PUBLIC_USE_MOCK === "true" &&
  (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.trim() === "");

// ── Data Normalizers ───────────────────────────────────────────────────────────
/**
 * Normalizes Google Sheet row for Master_APAR:
 * Header Google Sheet: No APAR | Jenis | Area | Kapasitas | Expired | Status
 * Target App: noApar | jenisApar | lokasi | kapasitas | expired | status
 */
export function normalizeAparRow(raw: Record<string, unknown>): Apar {
  // Support both Google Sheets header names and camelCase variants
  const rawNo =
    raw["No APAR"] ??
    raw["No_APAR"] ??
    raw["noApar"] ??
    raw["No"] ??
    raw["NO"] ??
    "";
  let noAparStr = String(rawNo).trim();
  // If numeric like "01" or "1", normalize to "APAR-01" so it aligns with standard ID convention
  if (noAparStr && /^\d+$/.test(noAparStr)) {
    noAparStr = `APAR-${noAparStr.padStart(2, "0")}`;
  }

  const lokasiStr = String(
    raw["Area"] ?? raw["Lokasi"] ?? raw["lokasi"] ?? raw["AREA"] ?? "",
  ).trim();
  const jenisStr = String(
    raw["Jenis"] ??
      raw["Jenis APAR"] ??
      raw["jenisApar"] ??
      raw["JENIS"] ??
      "Liquid Gas",
  ).trim();
  const kapasitasStr = String(
    raw["Kapasitas"] ?? raw["kapasitas"] ?? raw["KAPASITAS"] ?? "",
  ).trim();
  let expiredStr = String(
    raw["Expired"] ?? raw["expired"] ?? raw["EXPIRED"] ?? "",
  ).trim();
  if (expiredStr.includes("T") && expiredStr.endsWith("Z")) {
    const d = new Date(expiredStr);
    if (!isNaN(d.getTime())) {
      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();
      expiredStr = `${day}/${month}/${year}`;
    }
  }

  const statusStr = String(raw["Status"] ?? raw["status"] ?? "Aktif").trim();

  return {
    noApar: noAparStr,
    lokasi: lokasiStr,
    jenisApar: jenisStr,
    kapasitas: kapasitasStr,
    expired: expiredStr,
    status: statusStr.toLowerCase() === "tidak aktif" ? "Tidak Aktif" : "Aktif",
  };
}

/**
 * Normalizes Google Sheet row for Master_Jenis_APAR:
 * Header: ID | Jenis APAR | Status
 * Target: id | jenis | status
 */
export function normalizeJenisRow(
  raw: Record<string, unknown>,
  index: number,
): JenisApar {
  const id = String(
    raw["ID"] ?? raw["id"] ?? raw["Id"] ?? `J${index + 1}`,
  ).trim();
  const jenis = String(
    raw["Jenis APAR"] ??
      raw["Jenis_APAR"] ??
      raw["Jenis"] ??
      raw["jenis"] ??
      "",
  ).trim();
  const statusRaw = String(raw["Status"] ?? raw["status"] ?? "Aktif").trim();
  const status =
    statusRaw.toLowerCase() === "tidak aktif" ? "Tidak Aktif" : "Aktif";

  return { id, jenis, status };
}

/**
 * Normalizes Google Sheet row for Master_Kapasitas:
 * Header: ID Kapasitas | Kapasitas | Satuan | Status
 * Target: id | kapasitas (number) | satuan | status
 */
export function normalizeKapasitasRow(
  raw: Record<string, unknown>,
  index: number,
): KapasitasApar {
  const id = String(
    raw["ID Kapasitas"] ??
      raw["ID_Kapasitas"] ??
      raw["ID"] ??
      raw["id"] ??
      `K${index + 1}`,
  ).trim();
  const rawKap = raw["Kapasitas"] ?? raw["kapasitas"] ?? 0;
  let kapNum =
    typeof rawKap === "number"
      ? rawKap
      : parseFloat(String(rawKap).replace(",", "."));
  if (isNaN(kapNum)) kapNum = 0;

  const rawSatuan = String(raw["Satuan"] ?? raw["satuan"] ?? "Kg").trim();
  const statusRaw = String(raw["Status"] ?? raw["status"] ?? "Aktif").trim();
  const status =
    statusRaw.toLowerCase() === "tidak aktif" ? "Tidak Aktif" : "Aktif";

  return { id, kapasitas: kapNum, satuan: rawSatuan || "Kg", status };
}

function normalizeInspectionDate(value: unknown): string {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  const text = String(value || "").trim();
  const isoDate = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoDate) {
    return `${isoDate[1]}-${isoDate[2].padStart(2, "0")}-${isoDate[3].padStart(2, "0")}`;
  }

  const englishDate = text.match(
    /^(?:[A-Za-z]{3}\s+)?([A-Za-z]{3})\s+(\d{1,2})\s+(\d{4})/,
  );
  if (englishDate) {
    const month = [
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
    if (month >= 0) {
      return `${englishDate[3]}-${String(month + 1).padStart(2, "0")}-${englishDate[2].padStart(2, "0")}`;
    }
  }

  return text;
}

function normalizeInspectionRow(
  raw: Record<string, unknown>,
): InspeksiRecord | null {
  const values = new Map(
    Object.entries(raw).map(([key, value]) => [
      key.toLowerCase().replace(/[^a-z0-9]/g, ""),
      value,
    ]),
  );
  const getValue = (...keys: string[]) =>
    keys
      .map((key) => values.get(key.toLowerCase().replace(/[^a-z0-9]/g, "")))
      .find((value) => value !== undefined && value !== null && value !== "");
  const readObject = <T>(value: unknown, fallback: T): T => {
    if (typeof value !== "string") return (value as T) || fallback;
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  };

  const inspeksiId = String(
    getValue("inspeksiId", "inspectionId", "idInspeksi") || "",
  ).trim();
  const noApar = String(getValue("noApar", "No APAR") || "").trim();
  if (!inspeksiId || !noApar) return null;

  const rawFoto = readObject<unknown[]>(
    getValue("foto", "fotoJson", "photos"),
    [],
  );
  const fotoUrl = normalizeDriveImageUrl(
    String(
      getValue("fotoUrl", "Foto_URL", "Foto URL", "photoUrl") || "",
    ).trim(),
  );
  const foto = Array.isArray(rawFoto)
    ? rawFoto.flatMap((item, index) => {
        if (!item || typeof item !== "object") return [];
        const photo = item as Record<string, unknown>;
        const url = normalizeDriveImageUrl(
          String(photo.url || photo.fotoUrl || photo.Foto_URL || ""),
        );
        return url
          ? [
              {
                slotId: String(photo.slotId || `foto-${index + 1}`),
                label: String(photo.label || `Foto ${index + 1}`),
                url,
              },
            ]
          : [];
      })
    : [];
  if (foto.length === 0 && fotoUrl) {
    foto.push({ slotId: "full-apar", label: "Foto APAR", url: fotoUrl });
  }

  const rawChecklist = readObject<Record<string, string>>(
    getValue("checklist", "checklistJson"),
    {},
  );
  const checklist = Object.keys(rawChecklist).length
    ? rawChecklist
    : {
        placement: String(getValue("placementFinal") || ""),
        visibility: String(getValue("visibilityFinal") || ""),
        cylinder: String(getValue("cylinderFinal") || ""),
        hoseNozzle: String(getValue("hoseNozzleFinal") || ""),
        pinSegel: String(getValue("pinSealFinal") || ""),
        pressureGauge: String(getValue("pressureGaugeFinal") || ""),
        expiry: String(getValue("labelExpiredFinal") || ""),
      };

  const rawConclusion = String(
    getValue("kesimpulan", "overallStatus", "Overall_Status") || "",
  ).toLowerCase();
  const kesimpulan: InspeksiRecord["kesimpulan"] = rawConclusion.includes(
    "tidak",
  )
    ? "Tidak Layak"
    : rawConclusion.includes("review")
      ? "Perlu Review"
      : "Layak";
  const rawAction = readObject<Record<string, unknown>>(
    getValue("tindakanPerbaikanJson", "tindakanPerbaikanData"),
    {},
  );
  const tanggalValue = getValue("tanggalInspeksi", "tanggal");
  const tanggalInspeksi = normalizeInspectionDate(tanggalValue);
  const timestamp = String(
    getValue("timestamp", "waktuCatat") || tanggalInspeksi,
  );
  const readCheckStatus = (...keys: string[]) => {
    const value = getValue(...keys);
    return isCheckStatus(value) ? value : undefined;
  };
  const placementFinal = readCheckStatus(
    "Placement_Final",
    "placementFinal",
    "placement_final",
  );
  const visibilityFinal = readCheckStatus(
    "Visibility_Final",
    "visibilityFinal",
    "visibility_final",
  );
  const cylinderFinal = readCheckStatus(
    "Cylinder_Final",
    "cylinderFinal",
    "cylinder_final",
  );
  const hoseNozzleFinal = readCheckStatus(
    "Hose_Nozzle_Final",
    "hoseNozzleFinal",
    "hose_nozzle_final",
  );
  const pinSealFinal = readCheckStatus(
    "Pin_Seal_Final",
    "pinSealFinal",
    "pin_seal_final",
  );
  const pressureGaugeFinal = readCheckStatus(
    "Pressure_Gauge_Final",
    "pressureGaugeFinal",
    "pressure_gauge_final",
  );
  const labelExpiredFinal = readCheckStatus(
    "Label_Expired_Final",
    "labelExpiredFinal",
    "label_expired_final",
  );
  const checksFinal: Record<string, CheckStatus> = {
    ...(placementFinal && { placement: placementFinal }),
    ...(visibilityFinal && { visibility: visibilityFinal }),
    ...(cylinderFinal && { cylinder: cylinderFinal }),
    ...(hoseNozzleFinal && { hose_nozzle: hoseNozzleFinal }),
    ...(pinSealFinal && { pin_seal: pinSealFinal }),
    ...(pressureGaugeFinal && { pressure_gauge: pressureGaugeFinal }),
    ...(labelExpiredFinal && { label_expired: labelExpiredFinal }),
  };
  const repairFlag = String(
    getValue("perluPerbaikan", "Perlu Perbaikan") ||
      rawAction.perluPerbaikan ||
      "",
  )
    .toLowerCase()
    .trim();
  const perluPerbaikan =
    rawAction.perluPerbaikan === true ||
    ["ya", "true", "1"].includes(repairFlag);
  const jenisKetidaksesuaian = String(
    rawAction.jenisKetidaksesuaian || getValue("jenisKetidaksesuaian") || "",
  );
  const tindakanKeterangan = String(
    rawAction.keterangan ||
      getValue("tindakanPerbaikan", "keteranganTindakan") ||
      "",
  );

  return {
    inspeksiId,
    inspectionId: inspeksiId,
    noApar,
    lokasi: String(getValue("lokasi", "area") || ""),
    jenisApar: String(getValue("jenisApar", "jenis") || ""),
    kapasitas: String(getValue("kapasitas") || ""),
    expired: String(getValue("expired") || ""),
    tanggalInspeksi,
    checklist,
    foto,
    fotoUrl: fotoUrl || foto[0]?.url || "",
    tindakanPerbaikan: {
      perluPerbaikan,
      jenisKetidaksesuaian,
      keterangan: tindakanKeterangan,
    },
    kesimpulan,
    overallStatus:
      kesimpulan === "Layak"
        ? "LAYAK"
        : kesimpulan === "Perlu Review"
          ? "PERLU REVIEW"
          : "TIDAK LAYAK",
    catatan: String(getValue("catatan") || tindakanKeterangan || ""),
    timestamp,
    placement_final: placementFinal,
    visibility_final: visibilityFinal,
    cylinder_final: cylinderFinal,
    hose_nozzle_final: hoseNozzleFinal,
    pin_seal_final: pinSealFinal,
    pressure_gauge_final: pressureGaugeFinal,
    label_expired_final: labelExpiredFinal,
    checksFinal,
  };
}

function normalizeInspectionRows(data: unknown): InspeksiRecord[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const normalized = normalizeInspectionRow(row as Record<string, unknown>);
    return normalized ? [normalized] : [];
  });
}

function isCheckStatus(value: unknown): value is CheckStatus {
  return (
    value === "SESUAI" ||
    value === "TIDAK SESUAI" ||
    value === "TIDAK DAPAT DIDETEKSI"
  );
}

function buildInspectionSheetPayload(
  data: Record<string, unknown>,
): InspeksiSheetPayload {
  const finalValue = (column: string, alias: string) => {
    const value = data[column] ?? data[alias];
    return isCheckStatus(value) ? value : "TIDAK DAPAT DIDETEKSI";
  };
  const placementFinal = finalValue("Placement_Final", "placement_final");
  const visibilityFinal = finalValue("Visibility_Final", "visibility_final");
  const cylinderFinal = finalValue("Cylinder_Final", "cylinder_final");
  const hoseNozzleFinal = finalValue("Hose_Nozzle_Final", "hose_nozzle_final");
  const pinSealFinal = finalValue("Pin_Seal_Final", "pin_seal_final");
  const pressureGaugeFinal = finalValue(
    "Pressure_Gauge_Final",
    "pressure_gauge_final",
  );
  const labelExpiredFinal = finalValue(
    "Label_Expired_Final",
    "label_expired_final",
  );
  const photoUrl = String(
    data.Foto_URL ||
      data.fotoUrl ||
      (Array.isArray(data.foto)
        ? (data.foto[0] as Record<string, unknown> | undefined)?.url || ""
        : ""),
  );
  const statuses = [
    placementFinal,
    visibilityFinal,
    cylinderFinal,
    hoseNozzleFinal,
    pinSealFinal,
    pressureGaugeFinal,
    labelExpiredFinal,
  ];
  const overallStatus = statuses.includes("TIDAK SESUAI")
    ? "TIDAK LAYAK"
    : statuses.includes("TIDAK DAPAT DIDETEKSI")
      ? "PERLU REVIEW"
      : "LAYAK";

  return {
    Inspection_ID: String(
      data.Inspection_ID || data.inspectionId || data.inspeksiId || "",
    ),
    Tanggal_Inspeksi: String(
      data.Tanggal_Inspeksi || data.tanggalInspeksi || data.tanggal || "",
    ),
    No_APAR: String(data.No_APAR || data.noApar || ""),
    Lokasi: String(data.Lokasi || data.lokasi || ""),
    Jenis_APAR: String(data.Jenis_APAR || data.jenisApar || data.jenis || ""),
    Kapasitas: String(data.Kapasitas || data.kapasitas || ""),
    Expired: String(data.Expired || data.expired || ""),
    Foto_URL: photoUrl,
    Placement_Final: placementFinal,
    Visibility_Final: visibilityFinal,
    Cylinder_Final: cylinderFinal,
    Hose_Nozzle_Final: hoseNozzleFinal,
    Pin_Seal_Final: pinSealFinal,
    Pressure_Gauge_Final: pressureGaugeFinal,
    Label_Expired_Final: labelExpiredFinal,
    Overall_Status: overallStatus,
    Catatan: String(data.Catatan || data.catatan || ""),
    Timestamp: String(
      data.Timestamp || data.timestamp || new Date().toISOString(),
    ),
  };
}

// ── HTTP helpers ───────────────────────────────────────────────────────────────
async function scriptGet<T>(
  action: string,
  params?: Record<string, string>,
): Promise<ApiResponse<T>> {
  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.trim() === "") {
    console.error("[AppsScript GET] APPS_SCRIPT_URL kosong.");
    return {
      success: false,
      error: "APPS_SCRIPT_URL belum dikonfigurasi di .env.local",
    };
  }

  try {
    const url = new URL(APPS_SCRIPT_URL);
    url.searchParams.set("action", action);
    // Google Apps Script security parameter: key (and fallback secret)
    url.searchParams.set("key", APPS_SCRIPT_SECRET);
    url.searchParams.set("secret", APPS_SCRIPT_SECRET);

    if (params) {
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    }

    // Safe logging without showing key/secret
    const safeUrl = new URL(url.toString());
    safeUrl.searchParams.delete("key");
    safeUrl.searchParams.delete("secret");
    console.log(
      `[AppsScript GET] ACTION: ${action} | URL: ${safeUrl.toString()}`,
    );

    const res = await fetch(url.toString(), { cache: "no-store" });
    if (!res.ok) {
      console.error(
        `[AppsScript GET] HTTP Error: ${res.status} ${res.statusText}`,
      );
      return { success: false, error: `HTTP ${res.status}: ${res.statusText}` };
    }

    const text = await res.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      console.error(
        `[AppsScript GET] Respon bukan JSON valid: ${text.slice(0, 300)}`,
      );
      return {
        success: false,
        error: `Respon Apps Script bukan JSON: ${text.slice(0, 150)}`,
      };
    }

    console.log(
      `[AppsScript GET] ACTION: ${action} | RESPONSE:`,
      typeof json === "object" ? JSON.stringify(json).slice(0, 200) : json,
    );

    // Extract raw data from varied Apps Script response envelopes
    if (Array.isArray(json)) {
      return { success: true, data: json as T };
    }
    if (json && typeof json === "object") {
      const obj = json as Record<string, unknown>;
      if (obj.success === false || obj.error) {
        return {
          success: false,
          error: String(
            obj.error || obj.message || "Apps Script mengembalikan error",
          ),
        };
      }
      if (Array.isArray(obj.data)) {
        return { success: true, data: obj.data as T };
      }
      if (Array.isArray(obj.result)) {
        return { success: true, data: obj.result as T };
      }
      if (Array.isArray(obj.records)) {
        return { success: true, data: obj.records as T };
      }
      if ("data" in obj) {
        return { success: true, data: obj.data as T };
      }
    }

    return { success: true, data: json as T };
  } catch (err) {
    console.error(`[AppsScript GET] Fetch failed:`, err);
    return {
      success: false,
      error: `Koneksi gagal: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function scriptPost<T>(
  action: string,
  body: Record<string, unknown>,
): Promise<ApiResponse<T>> {
  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.trim() === "") {
    console.error("[AppsScript POST] APPS_SCRIPT_URL kosong.");
    return {
      success: false,
      error: "APPS_SCRIPT_URL belum dikonfigurasi di .env.local",
    };
  }

  try {
    const payload = {
      action,
      key: APPS_SCRIPT_SECRET,
      secret: APPS_SCRIPT_SECRET,
      ...body,
    };

    console.log(`[AppsScript POST] ACTION: ${action}`);

    const res = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      console.error(
        `[AppsScript POST] HTTP Error: ${res.status} ${res.statusText}`,
      );
      return { success: false, error: `HTTP ${res.status}: ${res.statusText}` };
    }

    const text = await res.text();
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      console.error(
        `[AppsScript POST] Respon bukan JSON: ${text.slice(0, 300)}`,
      );
      return {
        success: false,
        error: `Respon Apps Script bukan JSON: ${text.slice(0, 150)}`,
      };
    }

    console.log(
      `[AppsScript POST] ACTION: ${action} | RESPONSE:`,
      typeof json === "object" ? JSON.stringify(json).slice(0, 200) : json,
    );

    if (json && typeof json === "object") {
      const obj = json as Record<string, unknown>;
      if (obj.success === false || obj.error) {
        return {
          success: false,
          error: String(
            obj.error || obj.message || "Apps Script mengembalikan error",
          ),
        };
      }
      return { success: true, data: (obj.data ?? obj) as T };
    }

    return { success: true, data: json as T };
  } catch (err) {
    console.error(`[AppsScript POST] Fetch failed:`, err);
    return {
      success: false,
      error: `Koneksi gagal: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// ── Master Data ────────────────────────────────────────────────────────────────
export async function getMasterApar(): Promise<ApiResponse<Apar[]>> {
  if (USE_MOCK) {
    console.log("[AppsScript] Menggunakan MOCK_APAR (Mode MOCK aktif)");
    return { success: true, data: MOCK_APAR };
  }

  // 1. Coba action 'apar'
  let res = await scriptGet<unknown[]>("apar");
  if (!res.success || !Array.isArray(res.data) || res.data.length === 0) {
    // 2. Coba action 'master'
    const resMaster = await scriptGet<unknown[]>("master");
    if (
      resMaster.success &&
      Array.isArray(resMaster.data) &&
      resMaster.data.length > 0
    ) {
      res = resMaster;
    } else {
      // 3. Coba action 'getMasterApar'
      const resAlt = await scriptGet<unknown[]>("getMasterApar");
      if (
        resAlt.success &&
        Array.isArray(resAlt.data) &&
        resAlt.data.length > 0
      ) {
        res = resAlt;
      }
    }
  }

  if (!res.success) {
    console.error(`[AppsScript] Gagal mengambil Master_APAR:`, res.error);
    return {
      success: false,
      error: res.error || "Gagal mengambil data dari Google Sheets",
    };
  }

  if (!Array.isArray(res.data)) {
    return {
      success: false,
      error: "Data Master_APAR yang diterima bukan array",
    };
  }

  // Map data Google Sheet (No APAR, Area, Jenis, Kapasitas, Expired, Status) ke interface Apar
  const rawList = res.data as Record<string, unknown>[];
  const normalized = rawList.map(normalizeAparRow);

  console.log("ACTION: apar (normalized)");
  console.log("RESULT COUNT:", normalized.length);

  return { success: true, data: normalized };
}

export async function getMasterJenis(): Promise<ApiResponse<JenisApar[]>> {
  if (USE_MOCK) return { success: true, data: MOCK_JENIS_APAR };

  let res = await scriptGet<unknown[]>("jenis");
  if (!res.success || !Array.isArray(res.data) || res.data.length === 0) {
    const resAlt = await scriptGet<unknown[]>("getMasterJenis");
    if (
      resAlt.success &&
      Array.isArray(resAlt.data) &&
      resAlt.data.length > 0
    ) {
      res = resAlt;
    }
  }

  if (!res.success) {
    console.error(`[AppsScript] Gagal mengambil Master_Jenis:`, res.error);
    return {
      success: false,
      error: res.error || "Gagal mengambil data Jenis APAR",
    };
  }

  if (!Array.isArray(res.data)) {
    return {
      success: false,
      error: "Data Master_Jenis yang diterima bukan array",
    };
  }

  const rawList = res.data as Record<string, unknown>[];
  const normalized = rawList.map(normalizeJenisRow);

  console.log("ACTION: jenis (normalized)");
  console.log("RESULT COUNT:", normalized.length);

  return { success: true, data: normalized };
}

export async function getMasterKapasitas(): Promise<
  ApiResponse<KapasitasApar[]>
> {
  if (USE_MOCK) return { success: true, data: MOCK_KAPASITAS };

  let res = await scriptGet<unknown[]>("kapasitas");
  if (!res.success || !Array.isArray(res.data) || res.data.length === 0) {
    const resAlt = await scriptGet<unknown[]>("getMasterKapasitas");
    if (
      resAlt.success &&
      Array.isArray(resAlt.data) &&
      resAlt.data.length > 0
    ) {
      res = resAlt;
    }
  }

  if (!res.success) {
    console.error(`[AppsScript] Gagal mengambil Master_Kapasitas:`, res.error);
    return {
      success: false,
      error: res.error || "Gagal mengambil data Kapasitas",
    };
  }

  if (!Array.isArray(res.data)) {
    return {
      success: false,
      error: "Data Master_Kapasitas yang diterima bukan array",
    };
  }

  const rawList = res.data as Record<string, unknown>[];
  const normalized = rawList.map(normalizeKapasitasRow);

  console.log("ACTION: kapasitas (normalized)");
  console.log("RESULT COUNT:", normalized.length);

  return { success: true, data: normalized };
}

// ── Master APAR Mutations ──────────────────────────────────────────────────────
export async function addApar(
  data: Omit<Apar, "status"> & { status?: AparStatus },
): Promise<ApiResponse<{ noApar: string }>> {
  if (USE_MOCK) {
    return { success: true, data: { noApar: data.noApar } };
  }

  // Kirim baik field Google Sheet maupun camelCase agar kompatibel dengan Apps Script
  const payload: Record<string, unknown> = {
    "No APAR": data.noApar,
    Jenis: data.jenisApar,
    Area: data.lokasi,
    Kapasitas: data.kapasitas,
    Expired: data.expired || "",
    Status: data.status || "Aktif",

    noApar: data.noApar,
    jenisApar: data.jenisApar,
    lokasi: data.lokasi,
    kapasitas: data.kapasitas,
    expired: data.expired || "",
    status: data.status || "Aktif",
  };

  return scriptPost<{ noApar: string }>("addApar", payload);
}

export async function updateApar(
  data: Partial<Apar> & { noApar: string },
): Promise<ApiResponse<{ noApar: string }>> {
  if (USE_MOCK) {
    return { success: true, data: { noApar: data.noApar } };
  }

  const payload: Record<string, unknown> = {
    "No APAR": data.noApar,
    Jenis: data.jenisApar,
    Area: data.lokasi,
    Kapasitas: data.kapasitas,
    Expired: data.expired,
    Status: data.status,

    noApar: data.noApar,
    jenisApar: data.jenisApar,
    lokasi: data.lokasi,
    kapasitas: data.kapasitas,
    expired: data.expired,
    status: data.status,
  };

  return scriptPost<{ noApar: string }>("updateApar", payload);
}

// ── Master Jenis Mutations ─────────────────────────────────────────────────────
export async function addJenis(jenis: string): Promise<ApiResponse<JenisApar>> {
  if (USE_MOCK) {
    const newId = `J${String(Date.now()).slice(-4)}`;
    return { success: true, data: { id: newId, jenis, status: "Aktif" } };
  }
  return scriptPost<JenisApar>("addJenis", {
    jenis,
    "Jenis APAR": jenis,
  });
}

// ── Master Kapasitas Mutations ─────────────────────────────────────────────────
export async function addKapasitas(
  kapasitas: number,
  satuan: string,
): Promise<ApiResponse<KapasitasApar>> {
  if (USE_MOCK) {
    const newId = `K${String(Date.now()).slice(-4)}`;
    return {
      success: true,
      data: { id: newId, kapasitas, satuan, status: "Aktif" },
    };
  }
  return scriptPost<KapasitasApar>("addKapasitas", {
    kapasitas,
    satuan,
    Kapasitas: kapasitas,
    Satuan: satuan,
  });
}

// ── Inspeksi ───────────────────────────────────────────────────────────────────
export async function getInspeksiList(): Promise<
  ApiResponse<InspeksiRecord[]>
> {
  if (USE_MOCK) return { success: true, data: MOCK_INSPEKSI };

  const res = await scriptGet<unknown[]>("getInspeksi");
  if (res.success && Array.isArray(res.data)) {
    return { success: true, data: normalizeInspectionRows(res.data) };
  }

  const resAlt = await scriptGet<unknown[]>("inspeksi");
  if (resAlt.success && Array.isArray(resAlt.data)) {
    return { success: true, data: normalizeInspectionRows(resAlt.data) };
  }

  const resLegacy = await scriptGet<unknown[]>("getInspection");
  if (!resLegacy.success || !Array.isArray(resLegacy.data))
    return resLegacy as ApiResponse<InspeksiRecord[]>;
  return { success: true, data: normalizeInspectionRows(resLegacy.data) };
}

export async function getInspeksiById(
  id: string,
): Promise<ApiResponse<InspeksiRecord>> {
  if (USE_MOCK) {
    const found = MOCK_INSPEKSI.find((i) => i.inspeksiId === id);
    return found
      ? { success: true, data: found }
      : { success: false, error: "Inspeksi tidak ditemukan" };
  }
  const result = await scriptGet<unknown>("getInspeksi", { id });
  if (!result.success || !result.data) {
    return {
      success: false,
      error: result.error || "Inspeksi tidak ditemukan",
    };
  }
  const rows = normalizeInspectionRows(
    Array.isArray(result.data) ? result.data : [result.data],
  );
  const found = rows.find((record) => record.inspeksiId === id);
  return found
    ? { success: true, data: found }
    : { success: false, error: "Inspeksi tidak ditemukan" };
}

export async function getNextSequence(dateStr: string): Promise<number> {
  if (USE_MOCK) {
    const datePart = dateStr.replace(/-/g, "");
    const existing = MOCK_INSPEKSI.filter((i) =>
      i.inspeksiId.includes(datePart),
    );
    return existing.length + 1;
  }
  const res = await scriptGet<{ sequence: number }>("getNextSequence", {
    date: dateStr,
  });
  return res.data?.sequence ?? 1;
}

export async function saveInspeksi(
  data: Omit<InspeksiRecord, "timestamp"> & { timestamp?: string },
): Promise<ApiResponse<{ inspeksiId: string }>> {
  if (USE_MOCK) {
    return { success: true, data: { inspeksiId: data.inspeksiId } };
  }

  const payload = buildInspectionSheetPayload({ ...data });

  const res = await scriptPost<{ inspeksiId: string }>("saveInspection", {
    ...payload,
  });
  if (res.success) return res;

  return scriptPost<{ inspeksiId: string }>("saveInspeksi", { ...payload });
}

export async function updateInspeksi(
  data: InspeksiRecord,
): Promise<ApiResponse<{ inspeksiId: string }>> {
  if (USE_MOCK) return { success: true, data: { inspeksiId: data.inspeksiId } };
  return scriptPost<{ inspeksiId: string }>("updateInspeksi", {
    ...buildInspectionSheetPayload({ ...data }),
  });
}

export async function deleteInspeksi(
  ids: string[],
): Promise<ApiResponse<{ deletedCount: number }>> {
  if (USE_MOCK) return { success: true, data: { deletedCount: ids.length } };
  return scriptPost<{ deletedCount: number }>("deleteInspeksi", { ids });
}

// ── Dashboard ──────────────────────────────────────────────────────────────────
export async function getDashboardStats(): Promise<
  ApiResponse<DashboardStats>
> {
  if (USE_MOCK) return { success: true, data: MOCK_DASHBOARD };
  return scriptGet<DashboardStats>("getDashboard");
}

// ── Upload ─────────────────────────────────────────────────────────────────────
export async function uploadPhoto(params: {
  base64: string;
  fileName: string;
  mimeType: string;
  noApar: string;
  inspeksiId: string;
}): Promise<ApiResponse<{ url: string; fileId: string }>> {
  if (USE_MOCK) {
    return { success: true, data: { url: "", fileId: `mock-${Date.now()}` } };
  }
  const result = await scriptPost<{ url: string; fileId: string }>(
    "uploadPhoto",
    params,
  );
  if (!result.success || !result.data) return result;
  return {
    ...result,
    data: { ...result.data, url: normalizeDriveImageUrl(result.data.url) },
  };
}
