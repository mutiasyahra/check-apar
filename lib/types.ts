// ── Enums & Primitives ─────────────────────────────────────────────────────────
export type AparStatus = "Aktif" | "Tidak Aktif";
export type Kesimpulan = "Layak" | "Tidak Layak" | "Perlu Review";
export type CheckStatus = "SESUAI" | "TIDAK SESUAI" | "TIDAK DAPAT DIDETEKSI";
export type OverallStatus = "LAYAK" | "TIDAK LAYAK" | "PERLU REVIEW";
export type ChecklistOptionType = "ok" | "warning" | "danger";

// ── AI Vision Types ────────────────────────────────────────────────────────────
export interface CheckItemResult {
  status: CheckStatus;
  note: string;
  confidence: number;
}

export interface AiVisionResult {
  isApar: boolean;
  confidence: number;
  validationStatus: "accepted" | "rejected";
  validationToken?: string;
  message?: string;
}

// ── Master Data ───────────────────────────────────────────────────────────────
export interface Apar {
  noApar: string;
  lokasi: string;
  jenisApar: string;
  kapasitas: string;
  status: AparStatus;
  expired?: string; // format: DD/MM/YYYY atau kosong
}

export interface JenisApar {
  id: string;
  jenis: string;
  status: AparStatus;
}

export interface KapasitasApar {
  id: string;
  kapasitas: number;
  satuan: string;
  status: AparStatus;
}

// ── Checklist ──────────────────────────────────────────────────────────────────
export interface ChecklistOptionDef {
  value: string;
  label: string;
  type: ChecklistOptionType;
}

export interface ChecklistItemDef {
  id: string;
  label: string;
  description: string;
  options: ChecklistOptionDef[];
}

// ── Foto ───────────────────────────────────────────────────────────────────────
export interface FotoSlot {
  id: string;
  label: string;
  icon: string;
  required: boolean;
}

export interface FotoInspeksi {
  slotId: string;
  label: string;
  preview: string; // base64 data URL for local preview
  file?: File;
  url?: string; // Google Drive URL after upload
}

export interface FotoRecord {
  slotId: string;
  label: string;
  url: string;
}

// ── Tindakan ───────────────────────────────────────────────────────────────────
export interface TindakanPerbaikanData {
  perluPerbaikan: boolean;
  jenisKetidaksesuaian?: string;
  keterangan?: string;
}

// ── Inspeksi ───────────────────────────────────────────────────────────────────
export interface InspeksiSession {
  inspeksiId: string;
  noApar: string;
  lokasi: string;
  jenisApar: string;
  kapasitas: string;
  expired?: string;
  tanggalInspeksi: string;
  startedAt: string;
}

export interface InspeksiRecord {
  inspeksiId: string;
  inspectionId?: string; // Alias for Google Sheets
  noApar: string;
  lokasi: string;
  jenisApar: string;
  kapasitas: string;
  expired?: string;
  tanggalInspeksi: string;
  checklist: Record<string, string>;
  foto: FotoRecord[];
  fotoUrl?: string;
  tindakanPerbaikan: TindakanPerbaikanData;
  kesimpulan: Kesimpulan;
  overallStatus?: OverallStatus;
  catatan?: string;

  // Legacy/display-only AI fields. The sheet serializer intentionally omits them.
  placement_ai?: CheckStatus;
  placement_final?: CheckStatus;
  visibility_ai?: CheckStatus;
  visibility_final?: CheckStatus;
  cylinder_ai?: CheckStatus;
  cylinder_final?: CheckStatus;
  hose_nozzle_ai?: CheckStatus;
  hose_nozzle_final?: CheckStatus;
  pin_seal_ai?: CheckStatus;
  pin_seal_final?: CheckStatus;
  pressure_gauge_ai?: CheckStatus;
  pressure_gauge_final?: CheckStatus;
  label_expired_ai?: CheckStatus;
  label_expired_final?: CheckStatus;

  // checksFinal is the one canonical set of seven persisted checklist values.
  // checksAi remains optional for older local records and the unchanged result UI.
  checksAi?: Record<string, CheckItemResult>;
  checksFinal?: Record<string, CheckStatus>;

  folderFoto?: string;
  timestamp: string;
}

export interface InspeksiSheetPayload {
  Inspection_ID: string;
  Tanggal_Inspeksi: string;
  No_APAR: string;
  Lokasi: string;
  Jenis_APAR: string;
  Kapasitas: string;
  Expired: string;
  Foto_URL: string;
  Placement_Final: CheckStatus;
  Visibility_Final: CheckStatus;
  Cylinder_Final: CheckStatus;
  Hose_Nozzle_Final: CheckStatus;
  Pin_Seal_Final: CheckStatus;
  Pressure_Gauge_Final: CheckStatus;
  Label_Expired_Final: CheckStatus;
  Overall_Status: OverallStatus;
  Catatan: string;
  Timestamp: string;
}

// ── Dashboard ──────────────────────────────────────────────────────────────────
export interface DashboardStats {
  totalApar: number;
  sudahDiinspeksi: number;
  belumDiinspeksi: number;
  layak: number;
  tidakLayak: number;
  inspeksiBulanIni: number;
}

// ── API ────────────────────────────────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
