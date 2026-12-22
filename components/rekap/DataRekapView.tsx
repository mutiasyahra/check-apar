"use client";

import { useState, useMemo } from "react";
import {
  TableProperties,
  LayoutGrid,
  LayoutList,
  Search,
  X,
  Printer,
  MapPin,
  AlertCircle,
  AlertTriangle,
  Flame,
  Eye,
  Camera,
  FileSpreadsheet,
  Trash2,
  CheckSquare,
  Edit3,
} from "lucide-react";
import { KesimpulanBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useNotification } from "@/components/ui/NotificationProvider";
import {
  calculateOverallStatus7,
  formatDate,
  formatDateShort,
  overallStatusToKesimpulan,
  getDriveImageProxyUrl,
  cn,
} from "@/lib/utils";
import type { CheckStatus, InspeksiRecord } from "@/lib/types";

interface DataRekapViewProps {
  records: InspeksiRecord[];
  totalMasterApar?: number;
  onRefresh?: () => void;
  onSelectInspect?: () => void;
  onUpdateRecord?: (record: InspeksiRecord) => Promise<string | null>;
  onDeleteRecord?: (id: string) => Promise<string | null>;
  onDeleteRecords?: (ids: string[]) => Promise<string | null>;
}

type ViewMode = "tabel" | "kolom";
type CardLayout = "grid" | "list";
type FilterStatus = "Semua" | "Layak" | "Tidak Layak";
type FilterPeriode = string; // 'Semua' | 'YYYY-MM' (bulan tertentu)

const EDIT_CHECK_ITEMS: {
  key: string;
  label: string;
  aiKey: keyof InspeksiRecord;
  finalKey: keyof InspeksiRecord;
}[] = [
  {
    key: "placement",
    label: "Pemasangan APAR",
    aiKey: "placement_ai",
    finalKey: "placement_final",
  },
  {
    key: "visibility",
    label: "Kemudahan Terlihat",
    aiKey: "visibility_ai",
    finalKey: "visibility_final",
  },
  {
    key: "cylinder",
    label: "Kondisi Tabung",
    aiKey: "cylinder_ai",
    finalKey: "cylinder_final",
  },
  {
    key: "hose_nozzle",
    label: "Selang & Nozzle",
    aiKey: "hose_nozzle_ai",
    finalKey: "hose_nozzle_final",
  },
  {
    key: "pin_seal",
    label: "Pin & Segel",
    aiKey: "pin_seal_ai",
    finalKey: "pin_seal_final",
  },
  {
    key: "pressure_gauge",
    label: "Indikator Tekanan",
    aiKey: "pressure_gauge_ai",
    finalKey: "pressure_gauge_final",
  },
  {
    key: "label_expired",
    label: "Label & Kadaluarsa",
    aiKey: "label_expired_ai",
    finalKey: "label_expired_final",
  },
];

const CHECK_STATUS_OPTIONS: { value: CheckStatus; label: string }[] = [
  { value: "SESUAI", label: "Sesuai" },
  { value: "TIDAK SESUAI", label: "Tidak sesuai" },
  { value: "TIDAK DAPAT DIDETEKSI", label: "Tidak dapat dideteksi" },
];

function toCheckStatus(value: unknown, legacyValue?: unknown): CheckStatus {
  const status = String(value || "")
    .toUpperCase()
    .trim();
  if (
    status === "SESUAI" ||
    status === "TIDAK SESUAI" ||
    status === "TIDAK DAPAT DIDETEKSI"
  ) {
    return status;
  }

  const legacy = String(legacyValue || "")
    .toLowerCase()
    .trim();
  if (["ya", "baik", "utuh", "zona hijau", "berlaku"].includes(legacy))
    return "SESUAI";
  if (
    [
      "tidak",
      "tidak baik",
      "tidak utuh",
      "tidak zona hijau",
      "tidak berlaku",
    ].includes(legacy)
  ) {
    return "TIDAK SESUAI";
  }
  return "TIDAK DAPAT DIDETEKSI";
}

function getRecordPeriod(record: InspeksiRecord): string {
  const rawDate: unknown = record.tanggalInspeksi || record.timestamp || "";
  if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
    return `${rawDate.getFullYear()}-${String(rawDate.getMonth() + 1).padStart(2, "0")}`;
  }

  const value = String(rawDate).trim();
  const isoDate = value.match(/^(\d{4})-(\d{2})/);
  if (isoDate) return `${isoDate[1]}-${isoDate[2]}`;

  const dayFirstDate = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dayFirstDate) {
    return `${dayFirstDate[3]}-${dayFirstDate[2].padStart(2, "0")}`;
  }

  const parsedDate = new Date(value);
  if (!Number.isNaN(parsedDate.getTime())) {
    return `${parsedDate.getFullYear()}-${String(parsedDate.getMonth() + 1).padStart(2, "0")}`;
  }

  return value.slice(0, 7);
}

function getFinalStatus(
  record: InspeksiRecord,
  key: string,
  legacyKey: string,
): string {
  const checksFinal = record.checksFinal || {};
  const direct =
    record[`${key}_final` as keyof InspeksiRecord] || checksFinal[key];
  if (
    direct === "SESUAI" ||
    direct === "TIDAK SESUAI" ||
    direct === "TIDAK DAPAT DIDETEKSI"
  ) {
    return direct;
  }

  const legacy = String(record.checklist?.[legacyKey] || "")
    .toLowerCase()
    .trim();
  if (["ya", "baik", "utuh", "zona hijau", "berlaku"].includes(legacy)) {
    return "SESUAI";
  }
  if (
    [
      "tidak",
      "tidak baik",
      "tidak utuh",
      "tidak zona hijau",
      "tidak berlaku",
    ].includes(legacy)
  ) {
    return "TIDAK SESUAI";
  }
  if (["tidak terbaca", "-"].includes(legacy)) {
    return "TIDAK DAPAT DIDETEKSI";
  }
  return "";
}

function getChecklistStatusTone(status: string): string {
  return status === "SESUAI"
    ? "text-success"
    : status === "TIDAK SESUAI"
      ? "text-danger"
      : "text-amber-700";
}

function getChecklistBadgeTone(status: string): string {
  return status === "SESUAI"
    ? "bg-success-light text-success"
    : status === "TIDAK SESUAI"
      ? "bg-danger-light text-danger"
      : "bg-amber-100 text-amber-700";
}

function getChecklistStatusLabel(
  status: string,
  compliant: string,
  nonCompliant: string,
): string {
  return status === "SESUAI"
    ? compliant
    : status === "TIDAK SESUAI"
      ? nonCompliant
      : "Perlu dicek";
}

function getExportNote(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    const text = String(value).trim();
    return text || "-";
  }
  if (value && typeof value === "object") {
    const note = value as Record<string, unknown>;
    for (const key of ["catatan", "keterangan", "note", "text", "value"]) {
      if (typeof note[key] === "string" && note[key].trim()) {
        return note[key].trim();
      }
    }
  }
  return "-";
}

export function DataRekapView({
  records,
  totalMasterApar,
  onSelectInspect,
  onUpdateRecord,
  onDeleteRecord,
  onDeleteRecords,
}: DataRekapViewProps) {
  const { notify, confirm } = useNotification();

  // View state: 'tabel' or 'kolom'
  const [viewMode, setViewMode] = useState<ViewMode>("kolom");
  // Card layout in kolom mode: 'grid' (2 kolom) or 'list' (1 kolom)
  const [cardLayout, setCardLayout] = useState<CardLayout>("grid");

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("Semua");
  const [filterLokasi, setFilterLokasi] = useState<string>("Semua");
  // Default ke bulan ini
  const thisMonthStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);
  const [filterBulan, setFilterBulan] = useState<string>("Semua");
  const [filterTahun, setFilterTahun] = useState<string>("Semua");

  // Selection mode (multi-delete)
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editingRecord, setEditingRecord] = useState<InspeksiRecord | null>(
    null,
  );
  const [editForm, setEditForm] = useState({
    lokasi: "",
    jenisApar: "",
    kapasitas: "",
    tanggalInspeksi: "",
    checksFinal: {} as Record<string, CheckStatus>,
    perluPerbaikan: false,
    jenisKetidaksesuaian: "",
    catatan: "",
  });
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  // Modal detail & photo lightbox states
  const [selectedDetail, setSelectedDetail] = useState<InspeksiRecord | null>(
    null,
  );
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  const toggleSelected = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllFiltered = () => {
    setSelectedIds((current) => {
      const next = new Set(current);
      const allSelected =
        filteredRecords.length > 0 &&
        filteredRecords.every((record) => next.has(record.inspeksiId));
      filteredRecords.forEach((record) => {
        if (allSelected) next.delete(record.inspeksiId);
        else next.add(record.inspeksiId);
      });
      return next;
    });
  };

  const requestDelete = async (ids: string[]) => {
    if (ids.length === 0 || isDeleting) return;
    const deleteHandler = ids.length === 1 ? onDeleteRecord : onDeleteRecords;
    if (!deleteHandler) {
      notify("Aksi hapus belum tersedia.", "error");
      return;
    }
    const confirmText =
      ids.length === 1
        ? "Hapus data inspeksi ini? Tindakan ini tidak dapat dibatalkan."
        : `Hapus ${ids.length} data inspeksi terpilih? Tindakan ini tidak dapat dibatalkan.`;
    const confirmed = await confirm({
      title: "Konfirmasi hapus",
      message: confirmText,
      confirmLabel: "Hapus",
      tone: "danger",
    });
    if (!confirmed) return;

    setIsDeleting(true);
    let error: string | null;
    try {
      error =
        ids.length === 1
          ? await onDeleteRecord!(ids[0])
          : await onDeleteRecords!(ids);
    } catch {
      error = "Terjadi kesalahan saat menghapus data.";
    } finally {
      setIsDeleting(false);
    }
    if (error) {
      notify(error, "error");
      return;
    }

    setSelectedIds((current) => {
      const next = new Set(current);
      ids.forEach((id) => next.delete(id));
      return next;
    });
    if (selectedDetail && ids.includes(selectedDetail.inspeksiId))
      setSelectedDetail(null);
    notify(`${ids.length} data inspeksi berhasil dihapus.`, "success");
  };

  const openEdit = (record: InspeksiRecord) => {
    const isoDate = record.tanggalInspeksi.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    const dmyDate = record.tanggalInspeksi.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    const date = new Date(record.tanggalInspeksi);
    const dateValue =
      isoDate ||
      (dmyDate
        ? `${dmyDate[3]}-${dmyDate[2]}-${dmyDate[1]}`
        : Number.isNaN(date.getTime())
          ? ""
          : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`);
    const finalChecks = record.checksFinal || {};
    const legacy = record.checklist || {};
    const checksFinal: Record<string, CheckStatus> = {
      placement: toCheckStatus(
        record.placement_final || finalChecks.placement,
        legacy.terpasang,
      ),
      visibility: toCheckStatus(
        record.visibility_final || finalChecks.visibility,
        legacy.terpasang,
      ),
      cylinder: toCheckStatus(
        record.cylinder_final || finalChecks.cylinder,
        legacy.kondisiTabung,
      ),
      hose_nozzle: toCheckStatus(
        record.hose_nozzle_final || finalChecks.hose_nozzle,
        legacy.selangNozzle,
      ),
      pin_seal: toCheckStatus(
        record.pin_seal_final || finalChecks.pin_seal,
        legacy.pinSegel,
      ),
      pressure_gauge: toCheckStatus(
        record.pressure_gauge_final || finalChecks.pressure_gauge,
        legacy.pressureGauge,
      ),
      label_expired: toCheckStatus(
        record.label_expired_final || finalChecks.label_expired,
        legacy.expiry || legacy.labelInstruksi,
      ),
    };
    setEditForm({
      lokasi: record.lokasi || "",
      jenisApar: record.jenisApar || "",
      kapasitas: record.kapasitas || "",
      tanggalInspeksi: dateValue,
      checksFinal,
      perluPerbaikan: Boolean(record.tindakanPerbaikan?.perluPerbaikan),
      jenisKetidaksesuaian:
        record.tindakanPerbaikan?.jenisKetidaksesuaian || "",
      catatan: record.catatan || "",
    });
    setEditingRecord(record);
    setSelectedDetail(null);
  };

  const saveEditedRecord = async () => {
    if (!editingRecord || !onUpdateRecord || isSavingEdit) return;
    setIsSavingEdit(true);
    const checksFinal = editForm.checksFinal;
    const overallStatus = calculateOverallStatus7(checksFinal);
    const kesimpulan = overallStatusToKesimpulan(overallStatus);
    const asLegacyValue = (
      status: CheckStatus,
      yes: string,
      no: string,
      unknown = no,
    ) =>
      status === "SESUAI"
        ? yes
        : status === "TIDAK DAPAT DIDETEKSI"
          ? unknown
          : no;
    const updatedRecord = {
      ...editingRecord,
      lokasi: editForm.lokasi,
      jenisApar: editForm.jenisApar,
      kapasitas: editForm.kapasitas,
      tanggalInspeksi: editForm.tanggalInspeksi,
      kesimpulan,
      overallStatus,
      checksFinal,
      checklist: {
        ...editingRecord.checklist,
        terpasang: asLegacyValue(checksFinal.placement, "Ya", "Tidak"),
        kondisiTabung: asLegacyValue(
          checksFinal.cylinder,
          "Baik",
          "Tidak Baik",
        ),
        selangNozzle: asLegacyValue(
          checksFinal.hose_nozzle,
          "Baik",
          "Tidak Baik",
        ),
        pinSegel: asLegacyValue(checksFinal.pin_seal, "Utuh", "Tidak Utuh"),
        pressureGauge: asLegacyValue(
          checksFinal.pressure_gauge,
          "Zona Hijau",
          "Tidak Zona Hijau",
          "Tidak Terbaca",
        ),
        labelInstruksi: asLegacyValue(checksFinal.label_expired, "Ya", "Tidak"),
        expiry: asLegacyValue(
          checksFinal.label_expired,
          "Berlaku",
          "Tidak Berlaku",
          "Tidak Terbaca",
        ),
      },
      placement_final: checksFinal.placement,
      visibility_final: checksFinal.visibility,
      cylinder_final: checksFinal.cylinder,
      hose_nozzle_final: checksFinal.hose_nozzle,
      pin_seal_final: checksFinal.pin_seal,
      pressure_gauge_final: checksFinal.pressure_gauge,
      label_expired_final: checksFinal.label_expired,
      catatan: editForm.catatan,
      tindakanPerbaikan: {
        ...editingRecord.tindakanPerbaikan,
        perluPerbaikan: editForm.perluPerbaikan,
        jenisKetidaksesuaian: editForm.perluPerbaikan
          ? editForm.jenisKetidaksesuaian
          : undefined,
        keterangan: editForm.catatan,
      },
    };
    const error = await onUpdateRecord(updatedRecord);
    setIsSavingEdit(false);
    if (error) {
      notify(error, "error");
      return;
    }
    setEditingRecord(null);
    notify("Data inspeksi berhasil diperbarui.", "success");
  };

  // Extract unique locations from records
  const uniqueLocations = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.lokasi) set.add(r.lokasi);
    });
    return Array.from(set).sort();
  }, [records]);

  // Daftar bulan (01 - 12) dan tahun yang tersedia
  const monthOptions = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const val = String(i + 1).padStart(2, "0");
      const label = new Date(2026, i, 1).toLocaleDateString("id-ID", {
        month: "long",
      });
      return { value: val, label };
    });
  }, []);

  const yearOptions = useMemo(() => {
    const years = new Set<string>();
    years.add(String(new Date().getFullYear()));
    records.forEach((r) => {
      const ym = getRecordPeriod(r);
      if (ym && ym.length >= 4) {
        years.add(ym.slice(0, 4));
      }
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [records]);

  // Filtered records
  const filteredRecords = records.filter((r) => {
    // Keyword search
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      const matchNoApar = (r.noApar || "").toLowerCase().includes(q);
      const matchLokasi = (r.lokasi || "").toLowerCase().includes(q);
      const matchId = (r.inspeksiId || "").toLowerCase().includes(q);
      const matchJenis = (r.jenisApar || "").toLowerCase().includes(q);
      const matchCatatan = (
        r.tindakanPerbaikan?.jenisKetidaksesuaian ||
        r.catatan ||
        ""
      )
        .toLowerCase()
        .includes(q);
      if (
        !matchNoApar &&
        !matchLokasi &&
        !matchId &&
        !matchJenis &&
        !matchCatatan
      ) {
        return false;
      }
    }

    // Status filter
    if (filterStatus !== "Semua" && r.kesimpulan !== filterStatus) {
      return false;
    }

    // Lokasi filter
    if (filterLokasi !== "Semua" && r.lokasi !== filterLokasi) {
      return false;
    }

    // Periode filter — filter berdasarkan bulan & tahun
    if (filterTahun !== "Semua" || filterBulan !== "Semua") {
      const recordPeriod = getRecordPeriod(r);
      if (!recordPeriod) return false;
      if (filterTahun !== "Semua" && !recordPeriod.startsWith(filterTahun))
        return false;
      if (filterBulan !== "Semua" && recordPeriod.slice(5, 7) !== filterBulan)
        return false;
    }

    return true;
  });

  const isThisMonthSelected =
    filterTahun !== "Semua" &&
    filterBulan !== "Semua" &&
    `${filterTahun}-${filterBulan}` === thisMonthStr;

  // Metrics — hitung berdasarkan periode aktif
  const recordsInPeriode = useMemo(() => {
    if (filterTahun === "Semua" && filterBulan === "Semua") return records;
    return records.filter((r) => {
      const recordPeriod = getRecordPeriod(r);
      if (!recordPeriod) return false;
      if (filterTahun !== "Semua" && !recordPeriod.startsWith(filterTahun))
        return false;
      if (filterBulan !== "Semua" && recordPeriod.slice(5, 7) !== filterBulan)
        return false;
      return true;
    });
  }, [records, filterTahun, filterBulan]);

  const totalCount = recordsInPeriode.length;
  const layakCount = recordsInPeriode.filter(
    (r) => r.kesimpulan === "Layak",
  ).length;
  const tidakLayakCount = recordsInPeriode.filter(
    (r) => r.kesimpulan === "Tidak Layak",
  ).length;
  const layakPercent =
    totalCount > 0 ? Math.round((layakCount / totalCount) * 100) : 0;

  // Export final inspection results in a staff-readable workbook.
  const handleExportExcel = async () => {
    if (filteredRecords.length === 0) {
      notify("Belum ada data untuk diekspor.", "warning");
      return;
    }

    const rows = filteredRecords.map((record) => [
      record.inspeksiId,
      record.tanggalInspeksi,
      record.noApar,
      record.lokasi,
      record.jenisApar,
      record.kapasitas,
      record.expired || "",
      record.fotoUrl || record.foto?.[0]?.url || "",
      getFinalStatus(record, "placement", "terpasang"),
      getFinalStatus(record, "visibility", "terpasang"),
      getFinalStatus(record, "cylinder", "kondisiTabung"),
      getFinalStatus(record, "hose_nozzle", "selangNozzle"),
      getFinalStatus(record, "pin_seal", "pinSegel"),
      getFinalStatus(record, "pressure_gauge", "pressureGauge"),
      getFinalStatus(record, "label_expired", "expiry"),
      record.overallStatus ||
        (record.kesimpulan === "Layak"
          ? "LAYAK"
          : record.kesimpulan === "Tidak Layak"
            ? "TIDAK LAYAK"
            : "PERLU REVIEW"),
      getExportNote(
        getExportNote(record.catatan) === "-"
          ? record.tindakanPerbaikan?.keterangan
          : record.catatan,
      ),
      record.timestamp || "",
    ]);

    try {
      const response = await fetch("/api/inspeksi/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      if (!response.ok) throw new Error("Gagal membuat file Excel.");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `rekap-inspeksi-apar-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      notify("Gagal membuat file Excel.", "error");
    }
  };

  // Print function
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col w-full h-full pb-20 animate-in fade-in duration-200">
      {/* ── Top Header Rekap ────────────────────────────────────────── */}
      <div className="bg-card px-3.5 pt-2 pb-2 space-y-2">
        {/* Title row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            <TableProperties className="w-4 h-4 text-primary flex-shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-text leading-tight truncate">
                Monitoring Inspeksi APAR
              </h2>
              <p className="text-[10px] text-text-secondary leading-tight">
                {records.length} inspeksi tersimpan
              </p>
            </div>
          </div>

          {/* View Mode Toggle: Kolom vs Tabel */}
          <div className="flex bg-surface p-0.5 rounded-xl border border-border">
            <button
              type="button"
              onClick={() => setViewMode("kolom")}
              className={cn(
                "flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all",
                viewMode === "kolom"
                  ? "bg-primary text-white shadow-2xs"
                  : "text-text-muted hover:text-text",
              )}
              title="Tampilkan dalam Kolom / Kartu"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>Kolom</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("tabel")}
              className={cn(
                "flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all",
                viewMode === "tabel"
                  ? "bg-primary text-white shadow-2xs"
                  : "text-text-muted hover:text-text",
              )}
              title="Tampilkan dalam Tabel"
            >
              <TableProperties className="w-3 h-3" />
              <span>Tabel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stats + Search + Filter (inside sticky header) */}
      <div className="bg-card border-b border-border/80 px-3.5 pb-2.5 space-y-2 pt-2">
        {/* ── Summary Statistics Cards (Ultra-compact for HP) ───────── */}
        <div className="grid grid-cols-3 gap-1.5 pt-0.5">
          <div className="bg-surface rounded-xl p-1.5 sm:p-2 border border-border flex flex-col items-center justify-center text-center">
            <span className="text-[8.5px] font-bold text-text-muted uppercase tracking-wider leading-none">
              {isThisMonthSelected ? "Diperiksa" : "Total"}
            </span>
            <span className="text-sm font-black text-text leading-tight mt-0.5">
              {totalCount}
              {isThisMonthSelected && totalMasterApar ? (
                <span className="text-[9.5px] font-normal text-text-muted">
                  /{totalMasterApar}
                </span>
              ) : (
                <span className="text-[9.5px] font-normal text-text-muted">
                  {" "}
                  APAR
                </span>
              )}
            </span>
          </div>

          <div className="bg-success-light/60 rounded-xl p-1.5 sm:p-2 border border-success/20 flex flex-col items-center justify-center text-center">
            <span className="text-[8.5px] font-bold text-success uppercase tracking-wider leading-none">
              Layak
            </span>
            <span className="text-sm font-black text-success leading-tight mt-0.5">
              {layakCount}{" "}
              <span className="text-[9.5px] font-bold">({layakPercent}%)</span>
            </span>
          </div>

          <div className="bg-danger-light/60 rounded-xl p-1.5 sm:p-2 border border-danger/20 flex flex-col items-center justify-center text-center">
            <span className="text-[8.5px] font-bold text-danger uppercase tracking-wider leading-none">
              Temuan
            </span>
            <span className="text-sm font-black text-danger leading-tight mt-0.5">
              {tidakLayakCount}{" "}
              <span className="text-[9.5px] font-bold">Unit</span>
            </span>
          </div>
        </div>

        {/* ── Monthly Progress Alert Banner (If some APARs not yet checked this month) ── */}
        {isThisMonthSelected &&
          totalMasterApar &&
          totalMasterApar > totalCount && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-2 px-2.5 flex items-center justify-between text-xs animate-in fade-in">
              <div className="flex items-center gap-1.5 text-amber-900">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                <span className="text-[10.5px] font-medium">
                  <span className="font-extrabold text-amber-800">
                    {totalMasterApar - totalCount} APAR
                  </span>{" "}
                  belum diperiksa bulan ini
                </span>
              </div>
              {onSelectInspect && (
                <button
                  type="button"
                  onClick={onSelectInspect}
                  className="text-[10px] font-bold bg-amber-500 hover:bg-amber-600 text-white px-2 py-0.5 rounded-lg transition-colors shadow-2xs whitespace-nowrap"
                >
                  Cek Sekarang
                </button>
              )}
            </div>
          )}

        {/* ── Search & Filter Controls ─────────────────────────────── */}
        <div className="space-y-1.5 pt-0.5">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari No. APAR, lokasi, catatan..."
              className="w-full h-8 pl-8 pr-7 bg-surface border border-border rounded-lg text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Status Filters & Export Buttons */}
          <div className="flex items-center justify-between gap-1 overflow-x-auto scrollbar-hide">
            <div className="flex items-center gap-1 flex-shrink-0">
              {(["Semua", "Layak", "Tidak Layak"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={cn(
                    "px-2 py-0.5 rounded-lg text-[10.5px] font-bold transition-all flex items-center gap-1 whitespace-nowrap",
                    filterStatus === st
                      ? st === "Semua"
                        ? "bg-primary text-white shadow-2xs"
                        : st === "Layak"
                          ? "bg-success text-white shadow-2xs"
                          : "bg-danger text-white shadow-2xs"
                      : "bg-surface text-text-secondary hover:bg-border-light border border-border",
                  )}
                >
                  <span>{st}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={handleExportExcel}
                className="flex items-center gap-1 text-[10px] font-semibold text-text bg-surface hover:bg-border-light border border-border px-2 py-0.5 rounded-lg transition-colors"
                title="Download Excel"
              >
                <FileSpreadsheet className="w-3 h-3 text-primary" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1 text-[10px] font-semibold text-text bg-surface hover:bg-border-light border border-border px-2 py-0.5 rounded-lg transition-colors"
                title="Cetak Laporan"
              >
                <Printer className="w-3 h-3 text-text-secondary" />
                <span>Cetak</span>
              </button>
            </div>
          </div>

          {/* Dropdown Filters: Lokasi & Periode */}
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={filterLokasi}
              onChange={(e) => setFilterLokasi(e.target.value)}
              className="h-7 text-[11px] bg-surface border border-border rounded-lg px-2 text-text focus:outline-none"
            >
              <option value="Semua">Semua Lokasi</option>
              {uniqueLocations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            <select
              value={filterBulan}
              onChange={(e) => setFilterBulan(e.target.value)}
              className="h-7 text-[11px] bg-surface border border-border rounded-lg px-2 text-text focus:outline-none"
            >
              <option value="Semua">Semua Bulan</option>
              {monthOptions.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={filterTahun}
              onChange={(e) => setFilterTahun(e.target.value)}
              className="h-7 text-[11px] bg-surface border border-border rounded-lg px-2 text-text focus:outline-none"
            >
              <option value="Semua">Semua Tahun</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* ── Content View: Kolom vs Tabel ────────────────────────────── */}
      <div className="flex-1 p-2.5 sm:p-3 bg-surface">
        {filteredRecords.length === 0 ? (
          /* Empty State */
          <div className="bg-card rounded-2xl p-6 border border-border text-center shadow-xs my-3">
            <div className="w-12 h-12 rounded-xl bg-surface flex items-center justify-center mx-auto text-text-muted mb-2.5">
              <TableProperties className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-text text-sm mb-1">
              Tidak Ada Data Rekap
            </h3>
            <p className="text-xs text-text-secondary max-w-xs mx-auto mb-3">
              {searchQuery ||
              filterStatus !== "Semua" ||
              filterLokasi !== "Semua"
                ? "Tidak ada inspeksi yang sesuai dengan filter yang dipilih."
                : "Belum ada data inspeksi APAR yang tersimpan. Lakukan inspeksi menggunakan kamera."}
            </p>
            {onSelectInspect && (
              <Button
                variant="primary"
                size="sm"
                onClick={onSelectInspect}
                icon={<Camera className="w-4 h-4" />}
                className="mx-auto"
              >
                Mulai Inspeksi Kamera
              </Button>
            )}
          </div>
        ) : viewMode === "kolom" ? (
          /* ── 1. KOLOM / KARTU VIEW ──────────────────────────────── */
          <div className="space-y-2.5">
            {/* Subheader: Count + Layout Switcher (2 Kolom / 1 Kolom) */}
            <div className="flex items-center justify-between text-[11px] text-text-muted px-0.5">
              <span>
                Menampilkan{" "}
                <b className="text-text">{filteredRecords.length}</b> data
              </span>

              {/* Grid / List Mode Switcher for Mobile */}
              <div className="flex items-center gap-0.5 bg-surface p-0.5 rounded-lg border border-border">
                <button
                  type="button"
                  onClick={() => setCardLayout("grid")}
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-all",
                    cardLayout === "grid"
                      ? "bg-primary text-white shadow-2xs"
                      : "text-text-muted hover:text-text",
                  )}
                  title="Tampilan 2 Kolom (Grid)"
                >
                  <LayoutGrid className="w-3 h-3" />
                  <span>2 Kolom</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCardLayout("list")}
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition-all",
                    cardLayout === "list"
                      ? "bg-primary text-white shadow-2xs"
                      : "text-text-muted hover:text-text",
                  )}
                  title="Tampilan 1 Kolom (List)"
                >
                  <LayoutList className="w-3 h-3" />
                  <span>1 Kolom</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsSelectMode((current) => !current);
                    setSelectedIds(new Set());
                  }}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[11px] font-semibold text-text hover:bg-surface"
                >
                  {isSelectMode ? (
                    <X className="h-3.5 w-3.5" />
                  ) : (
                    <CheckSquare className="h-3.5 w-3.5" />
                  )}
                  {isSelectMode ? "Batal pilih" : "Pilih data"}
                </button>
                {isSelectMode && (
                  <>
                    <button
                      type="button"
                      onClick={toggleAllFiltered}
                      disabled={filteredRecords.length === 0}
                      className="min-h-8 rounded-lg border border-border bg-card px-2.5 text-[11px] font-semibold text-text disabled:opacity-50"
                    >
                      {filteredRecords.length > 0 &&
                      filteredRecords.every((record) =>
                        selectedIds.has(record.inspeksiId),
                      )
                        ? "Batal semua"
                        : "Pilih semua"}
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDelete(Array.from(selectedIds))}
                      disabled={selectedIds.size === 0 || isDeleting}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-danger px-2.5 text-[11px] font-bold text-white disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus ({selectedIds.size})
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* ── CARD GRID (2 KOLOM) OR LIST (1 KOLOM) ─────────────── */}
            {cardLayout === "grid" ? (
              /* ── 2 KOLOM (GRID MINI KHUSUS HP) ──────────────────── */
              <div className="grid grid-cols-2 gap-2">
                {filteredRecords.map((inspeksi) => {
                  const fotoUrl = inspeksi.foto?.[0]?.url;
                  const isLayak = inspeksi.kesimpulan === "Layak";

                  return (
                    <div
                      key={inspeksi.inspeksiId}
                      className="bg-card rounded-xl p-2 border border-border/80 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between gap-1.5 text-left"
                    >
                      {/* Card Header: APAR No + Status Pill */}
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 min-w-0">
                            <Flame
                              className={cn(
                                "w-3.5 h-3.5 flex-shrink-0",
                                isLayak ? "text-success" : "text-danger",
                              )}
                            />
                            <h4 className="font-black text-text text-xs leading-none truncate">
                              {inspeksi.noApar}
                            </h4>
                          </div>

                          {/* Compact Status Pill */}
                          <span
                            className={cn(
                              "text-[9px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap flex-shrink-0 flex items-center gap-1",
                              isLayak
                                ? "bg-success-light text-success border border-success/20"
                                : "bg-danger-light text-danger border border-danger/20",
                            )}
                          >
                            <span
                              className={cn(
                                "w-1.5 h-1.5 rounded-full",
                                isLayak ? "bg-success" : "bg-danger",
                              )}
                            />
                            {inspeksi.kesimpulan}
                          </span>
                        </div>

                        {/* Location & Spec */}
                        <div className="flex items-center justify-between gap-1 mt-1 text-[10px]">
                          <p className="text-text-secondary flex items-center gap-0.5 min-w-0 truncate">
                            <MapPin className="w-2.5 h-2.5 text-primary flex-shrink-0" />
                            <span className="truncate">{inspeksi.lokasi}</span>
                          </p>
                          <span className="text-[8.5px] bg-surface font-medium px-1 py-0.2 rounded text-text-muted border border-border flex-shrink-0">
                            {inspeksi.kapasitas}
                          </span>
                        </div>
                      </div>

                      {/* Middle Info & Checklist 2x2 Grid */}
                      <div className="bg-surface/80 rounded-lg p-1.5 border border-border-light space-y-1.5">
                        {fotoUrl && (
                          <button
                            type="button"
                            onClick={() => setPreviewPhotoUrl(fotoUrl)}
                            className="relative group w-full h-14 rounded-md overflow-hidden border border-primary/20 block"
                            title="Klik untuk lihat foto"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getDriveImageProxyUrl(fotoUrl)}
                              alt={inspeksi.noApar}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/25 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity">
                              <Eye className="w-3.5 h-3.5" />
                            </div>
                          </button>
                        )}

                        {/* 2x2 Parameters: label on top, value below */}
                        <div className="grid grid-cols-2 gap-x-1.5 gap-y-1 text-[10px]">
                          <div className="min-w-0">
                            <span className="text-[8.5px] text-text-muted block leading-none">
                              Tanggal
                            </span>
                            <span className="font-semibold text-text text-[10px] truncate block mt-0.5">
                              {formatDateShort(inspeksi.tanggalInspeksi)}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-[8.5px] text-text-muted block leading-none">
                              Tekanan
                            </span>
                            <span
                              className={cn(
                                "font-semibold text-[10px] truncate block mt-0.5",
                                getChecklistStatusTone(
                                  getFinalStatus(
                                    inspeksi,
                                    "pressure_gauge",
                                    "pressureGauge",
                                  ),
                                ),
                              )}
                            >
                              {getChecklistStatusLabel(
                                getFinalStatus(
                                  inspeksi,
                                  "pressure_gauge",
                                  "pressureGauge",
                                ),
                                "Zona Hijau",
                                "Tidak aman",
                              )}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-[8.5px] text-text-muted block leading-none">
                              Pin Segel
                            </span>
                            <span
                              className={cn(
                                "font-semibold text-[10px] truncate block mt-0.5",
                                getChecklistStatusTone(
                                  getFinalStatus(inspeksi, "pin_seal", "pinSegel"),
                                ),
                              )}
                            >
                              {getChecklistStatusLabel(
                                getFinalStatus(inspeksi, "pin_seal", "pinSegel"),
                                "Utuh",
                                "Tidak aman",
                              )}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-[8.5px] text-text-muted block leading-none">
                              Tabung
                            </span>
                            <span
                              className={cn(
                                "font-semibold text-[10px] truncate block mt-0.5",
                                getChecklistStatusTone(
                                  getFinalStatus(
                                    inspeksi,
                                    "cylinder",
                                    "kondisiTabung",
                                  ),
                                ),
                              )}
                            >
                              {getChecklistStatusLabel(
                                getFinalStatus(
                                  inspeksi,
                                  "cylinder",
                                  "kondisiTabung",
                                ),
                                "Baik",
                                "Tidak aman",
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Temuan Masalah Alert */}
                        {inspeksi.tindakanPerbaikan?.perluPerbaikan && (
                          <div className="px-1.5 py-0.5 bg-danger-light/80 rounded border border-danger/25 text-danger text-[9px] flex items-center gap-1">
                            <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0" />
                            <span className="truncate font-semibold">
                              {inspeksi.tindakanPerbaikan
                                .jenisKetidaksesuaian || "Perlu perbaikan"}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between pt-0.5 border-t border-border-light text-[10px]">
                        <span className="font-mono text-[8px] text-text-muted truncate max-w-[70px]">
                          {inspeksi.inspeksiId}
                        </span>
                        <div className="flex items-center gap-1">
                          {isSelectMode && (
                            <input
                              type="checkbox"
                              checked={selectedIds.has(inspeksi.inspeksiId)}
                              onChange={() =>
                                toggleSelected(inspeksi.inspeksiId)
                              }
                              aria-label={`Pilih inspeksi ${inspeksi.inspeksiId}`}
                              className="h-4 w-4 accent-primary"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(inspeksi)}
                            title="Edit inspeksi"
                            aria-label={`Edit inspeksi ${inspeksi.inspeksiId}`}
                            className="rounded p-1 text-text-secondary hover:bg-primary-light hover:text-primary"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDelete([inspeksi.inspeksiId])}
                            title="Hapus inspeksi"
                            aria-label={`Hapus inspeksi ${inspeksi.inspeksiId}`}
                            className="rounded p-1 text-danger hover:bg-danger-light"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedDetail(inspeksi)}
                            className="font-bold text-primary hover:text-primary-dark text-[10px] flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-primary-light hover:bg-primary/20 transition-colors"
                          >
                            <Eye className="w-2.5 h-2.5" />
                            <span>Detail</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* ── 1 KOLOM (LIST PENUH KHUSUS HP) ─────────────────── */
              <div className="grid grid-cols-1 gap-2.5">
                {filteredRecords.map((inspeksi) => {
                  const fotoUrl = inspeksi.foto?.[0]?.url;
                  const isLayak = inspeksi.kesimpulan === "Layak";

                  return (
                    <div
                      key={inspeksi.inspeksiId}
                      className="bg-card rounded-xl p-3 border border-border/80 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between gap-2 text-left"
                    >
                      {/* Header Card */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className={cn(
                              "w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs flex-shrink-0",
                              isLayak
                                ? "bg-success-light text-success"
                                : "bg-danger-light text-danger",
                            )}
                          >
                            <Flame className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-black text-text text-sm leading-tight truncate">
                                {inspeksi.noApar}
                              </h4>
                              <span className="text-[10px] bg-surface font-medium px-1.5 py-0.2 rounded text-text-secondary border border-border flex-shrink-0">
                                {inspeksi.jenisApar} • {inspeksi.kapasitas}
                              </span>
                            </div>
                            <p className="text-[11px] text-text-secondary flex items-center gap-1 mt-0.5 min-w-0">
                              <MapPin className="w-3 h-3 text-primary flex-shrink-0" />
                              <span className="truncate">
                                {inspeksi.lokasi}
                              </span>
                            </p>
                          </div>
                        </div>

                        <KesimpulanBadge
                          kesimpulan={inspeksi.kesimpulan}
                          size="sm"
                        />
                      </div>

                      {/* Middle Info */}
                      <div className="bg-surface/80 rounded-lg p-2 border border-border-light space-y-1.5">
                        <div className="flex items-center gap-2.5">
                          {fotoUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewPhotoUrl(fotoUrl)}
                              className="relative group w-11 h-11 rounded-lg overflow-hidden flex-shrink-0 border border-primary/30"
                              title="Klik untuk perbesar foto"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={getDriveImageProxyUrl(fotoUrl)}
                                alt={inspeksi.noApar}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                <Eye className="w-3 h-3" />
                              </div>
                            </button>
                          )}

                          <div className="flex-1 min-w-0 grid grid-cols-4 gap-1 text-[10px]">
                            <div className="min-w-0">
                              <span className="text-[8.5px] text-text-muted block leading-none">
                                Tanggal
                              </span>
                              <span className="font-semibold text-text text-[10.5px] truncate block mt-0.5">
                                {formatDateShort(inspeksi.tanggalInspeksi)}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[8.5px] text-text-muted block leading-none">
                                Tekanan
                              </span>
                              <span
                                className={cn(
                                  "font-semibold text-[10.5px] truncate block mt-0.5",
                                  getChecklistStatusTone(
                                    getFinalStatus(
                                      inspeksi,
                                      "pressure_gauge",
                                      "pressureGauge",
                                    ),
                                  ),
                                )}
                              >
                                {getChecklistStatusLabel(
                                  getFinalStatus(
                                    inspeksi,
                                    "pressure_gauge",
                                    "pressureGauge",
                                  ),
                                  "Zona Hijau",
                                  "Tidak aman",
                                )}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[8.5px] text-text-muted block leading-none">
                                Pin Segel
                              </span>
                              <span
                                className={cn(
                                  "font-semibold text-[10.5px] truncate block mt-0.5",
                                  getChecklistStatusTone(
                                    getFinalStatus(
                                      inspeksi,
                                      "pin_seal",
                                      "pinSegel",
                                    ),
                                  ),
                                )}
                              >
                                {getChecklistStatusLabel(
                                  getFinalStatus(
                                    inspeksi,
                                    "pin_seal",
                                    "pinSegel",
                                  ),
                                  "Utuh",
                                  "Tidak aman",
                                )}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <span className="text-[8.5px] text-text-muted block leading-none">
                                Tabung
                              </span>
                              <span
                                className={cn(
                                  "font-semibold text-[10.5px] truncate block mt-0.5",
                                  getChecklistStatusTone(
                                    getFinalStatus(
                                      inspeksi,
                                      "cylinder",
                                      "kondisiTabung",
                                    ),
                                  ),
                                )}
                              >
                                {getChecklistStatusLabel(
                                  getFinalStatus(
                                    inspeksi,
                                    "cylinder",
                                    "kondisiTabung",
                                  ),
                                  "Baik",
                                  "Tidak aman",
                                )}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Temuan Masalah */}
                        {inspeksi.tindakanPerbaikan?.perluPerbaikan && (
                          <div className="px-2 py-0.5 bg-danger-light/70 rounded-lg border border-danger/30 text-danger text-[10.5px] flex items-center gap-1.5">
                            <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                            <span className="font-bold flex-shrink-0 text-[10px]">
                              Temuan:
                            </span>
                            <span className="truncate font-medium text-[10.5px]">
                              {inspeksi.tindakanPerbaikan
                                .jenisKetidaksesuaian ||
                                "Perlu perbaikan vendor"}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Footer Actions */}
                      <div className="flex items-center justify-between pt-0.5 border-t border-border-light text-xs">
                        <span className="text-[10px] font-mono text-text-muted truncate max-w-[130px]">
                          {inspeksi.inspeksiId}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isSelectMode && (
                            <input
                              type="checkbox"
                              checked={selectedIds.has(inspeksi.inspeksiId)}
                              onChange={() =>
                                toggleSelected(inspeksi.inspeksiId)
                              }
                              aria-label={`Pilih inspeksi ${inspeksi.inspeksiId}`}
                              className="h-4 w-4 accent-primary"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(inspeksi)}
                            title="Edit inspeksi"
                            aria-label={`Edit inspeksi ${inspeksi.inspeksiId}`}
                            className="rounded-lg p-1.5 text-text-secondary hover:bg-primary-light hover:text-primary"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDelete([inspeksi.inspeksiId])}
                            title="Hapus inspeksi"
                            aria-label={`Hapus inspeksi ${inspeksi.inspeksiId}`}
                            className="rounded-lg p-1.5 text-danger hover:bg-danger-light"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedDetail(inspeksi)}
                            className="font-bold text-primary hover:text-primary-dark text-[11px] flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-primary-light hover:bg-primary/20 transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Detail</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* ── 2. TABEL VIEW ───────────────────────────────────────── */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsSelectMode((current) => !current);
                    setSelectedIds(new Set());
                  }}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[11px] font-semibold text-text hover:bg-surface"
                >
                  {isSelectMode ? (
                    <X className="h-3.5 w-3.5" />
                  ) : (
                    <CheckSquare className="h-3.5 w-3.5" />
                  )}
                  {isSelectMode ? "Batal pilih" : "Pilih data"}
                </button>
                {isSelectMode && (
                  <>
                    <button
                      type="button"
                      onClick={toggleAllFiltered}
                      disabled={filteredRecords.length === 0}
                      className="min-h-8 rounded-lg border border-border bg-card px-2.5 text-[11px] font-semibold text-text disabled:opacity-50"
                    >
                      {filteredRecords.length > 0 &&
                      filteredRecords.every((record) =>
                        selectedIds.has(record.inspeksiId),
                      )
                        ? "Batal semua"
                        : "Pilih semua"}
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDelete(Array.from(selectedIds))}
                      disabled={selectedIds.size === 0 || isDeleting}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-danger px-2.5 text-[11px] font-bold text-white disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus ({selectedIds.size})
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-text-muted px-1">
              <span>
                Menampilkan{" "}
                <b className="text-text">{filteredRecords.length}</b> data dalam
                tabel
              </span>
              <span className="text-[11px] text-primary">
                Geser ke kanan untuk rincian &rarr;
              </span>
            </div>

            <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-xs">
              <div className="overflow-x-auto scrollbar-hide">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-surface border-b border-border text-[11px] font-bold text-text-muted uppercase tracking-wider">
                      <th className="py-3 px-3">No. APAR</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Tanggal</th>
                      <th className="py-3 px-3">Lokasi</th>
                      <th className="py-3 px-3">Jenis/Kapasitas</th>
                      <th className="py-3 px-3">Tekanan</th>
                      <th className="py-3 px-3">Segel</th>
                      <th className="py-3 px-3">Foto</th>
                      <th className="py-3 px-3">Temuan Masalah</th>
                      <th className="py-3 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-light">
                    {filteredRecords.map((inspeksi) => {
                      const fotoUrl = inspeksi.foto?.[0]?.url;

                      return (
                        <tr
                          key={inspeksi.inspeksiId}
                          className="hover:bg-surface/60 transition-colors"
                        >
                          {/* No APAR */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 font-black text-text">
                              <Flame className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                              <span>{inspeksi.noApar}</span>
                            </div>
                            <span className="text-[10px] font-mono text-text-muted block mt-0.5">
                              {inspeksi.inspeksiId}
                            </span>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <KesimpulanBadge
                              kesimpulan={inspeksi.kesimpulan}
                              size="sm"
                            />
                          </td>

                          {/* Tanggal */}
                          <td className="py-3 px-3 whitespace-nowrap text-text-secondary font-medium">
                            {formatDateShort(inspeksi.tanggalInspeksi)}
                          </td>

                          {/* Lokasi */}
                          <td className="py-3 px-3 whitespace-nowrap font-medium text-text">
                            <div className="flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-primary flex-shrink-0" />
                              <span>{inspeksi.lokasi}</span>
                            </div>
                          </td>

                          {/* Jenis & Kapasitas */}
                          <td className="py-3 px-3 whitespace-nowrap text-text-secondary">
                            {inspeksi.jenisApar} • {inspeksi.kapasitas}
                          </td>

                          {/* Tekanan */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={cn(
                                "text-[11px] font-semibold px-2 py-0.5 rounded-md",
                                getChecklistBadgeTone(
                                  getFinalStatus(
                                    inspeksi,
                                    "pressure_gauge",
                                    "pressureGauge",
                                  ),
                                ),
                              )}
                            >
                              {getChecklistStatusLabel(
                                getFinalStatus(
                                  inspeksi,
                                  "pressure_gauge",
                                  "pressureGauge",
                                ),
                                "Zona Hijau",
                                "Tidak aman",
                              )}
                            </span>
                          </td>

                          {/* Segel */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={cn(
                                "text-[11px] font-semibold px-2 py-0.5 rounded-md",
                                getChecklistBadgeTone(
                                  getFinalStatus(inspeksi, "pin_seal", "pinSegel"),
                                ),
                              )}
                            >
                              {getChecklistStatusLabel(
                                getFinalStatus(inspeksi, "pin_seal", "pinSegel"),
                                "Utuh",
                                "Tidak aman",
                              )}
                            </span>
                          </td>

                          {/* Foto thumbnail */}
                          <td className="py-3 px-3 whitespace-nowrap">
                            {fotoUrl ? (
                              <button
                                type="button"
                                onClick={() => setPreviewPhotoUrl(fotoUrl)}
                                className="w-8 h-8 rounded-lg overflow-hidden border border-border hover:border-primary transition-all flex items-center justify-center"
                                title="Klik untuk lihat foto"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={getDriveImageProxyUrl(fotoUrl)}
                                  alt="Foto APAR"
                                  className="w-full h-full object-cover"
                                />
                              </button>
                            ) : (
                              <span className="text-[10px] text-text-muted">
                                -
                              </span>
                            )}
                          </td>

                          {/* Temuan Masalah */}
                          <td className="py-3 px-3 max-w-[180px] truncate text-text-secondary">
                            {inspeksi.tindakanPerbaikan?.perluPerbaikan ? (
                              <span className="text-danger font-medium">
                                ⚠️{" "}
                                {
                                  inspeksi.tindakanPerbaikan
                                    .jenisKetidaksesuaian
                                }
                              </span>
                            ) : (
                              <span className="text-text-muted text-[11px]">
                                Tidak ada
                              </span>
                            )}
                          </td>

                          {/* Aksi */}
                          <td className="py-3 px-3 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {isSelectMode && (
                                <input
                                  type="checkbox"
                                  checked={selectedIds.has(inspeksi.inspeksiId)}
                                  onChange={() =>
                                    toggleSelected(inspeksi.inspeksiId)
                                  }
                                  aria-label={`Pilih inspeksi ${inspeksi.inspeksiId}`}
                                  className="h-4 w-4 accent-primary"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => openEdit(inspeksi)}
                                className="rounded p-1 text-text-secondary hover:bg-primary-light hover:text-primary"
                                title="Edit inspeksi"
                                aria-label={`Edit inspeksi ${inspeksi.inspeksiId}`}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  requestDelete([inspeksi.inspeksiId])
                                }
                                className="rounded p-1 text-danger hover:bg-danger-light"
                                title="Hapus inspeksi"
                                aria-label={`Hapus inspeksi ${inspeksi.inspeksiId}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedDetail(inspeksi)}
                                className="px-2 py-1 bg-primary-light hover:bg-primary/20 text-primary rounded-lg text-xs font-bold transition-colors"
                              >
                                Rincian
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Modal Detail Popup ──────────────────────────────────────── */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-card rounded-3xl shadow-2xl border border-border overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 bg-surface border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center font-bold">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-text text-sm">
                    {selectedDetail.noApar} — Detail Inspeksi
                  </h3>
                  <p className="text-[11px] text-text-secondary">
                    ID: {selectedDetail.inspeksiId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="w-8 h-8 rounded-full bg-card hover:bg-border-light flex items-center justify-center text-text-muted hover:text-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto space-y-4">
              {/* Photo preview if present */}
              {selectedDetail.foto?.[0]?.url && (
                <div className="rounded-2xl overflow-hidden border border-border max-h-56 bg-black/5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getDriveImageProxyUrl(selectedDetail.foto[0].url)}
                    alt={selectedDetail.noApar}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Status and specs */}
              <div className="bg-surface rounded-2xl p-3 border border-border space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-text-muted">
                    Hasil Kelaikan:
                  </span>
                  <KesimpulanBadge
                    kesimpulan={selectedDetail.kesimpulan}
                    size="md"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-muted">Lokasi Penempatan:</span>
                  <span className="font-bold text-text">
                    {selectedDetail.lokasi}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-muted">Jenis & Kapasitas:</span>
                  <span className="font-semibold text-text">
                    {selectedDetail.jenisApar} • {selectedDetail.kapasitas}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-muted">Tanggal Inspeksi:</span>
                  <span className="font-semibold text-text">
                    {formatDate(selectedDetail.tanggalInspeksi)}
                  </span>
                </div>
              </div>

              {/* Checklist details */}
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-text uppercase tracking-wider">
                  Hasil Parameter Checklist (7 Item)
                </h4>
                {selectedDetail.placement_final ||
                selectedDetail.checksFinal ? (
                  <div className="bg-surface rounded-2xl p-3 border border-border divide-y divide-border-light text-xs">
                    {[
                      {
                        label: "1. Pemasangan APAR",
                        final:
                          selectedDetail.placement_final ||
                          selectedDetail.checksFinal?.placement,
                        ai: selectedDetail.placement_ai,
                      },
                      {
                        label: "2. Kemudahan Terlihat",
                        final:
                          selectedDetail.visibility_final ||
                          selectedDetail.checksFinal?.visibility,
                        ai: selectedDetail.visibility_ai,
                      },
                      {
                        label: "3. Kondisi Tabung",
                        final:
                          selectedDetail.cylinder_final ||
                          selectedDetail.checksFinal?.cylinder,
                        ai: selectedDetail.cylinder_ai,
                      },
                      {
                        label: "4. Selang & Nozzle",
                        final:
                          selectedDetail.hose_nozzle_final ||
                          selectedDetail.checksFinal?.hose_nozzle,
                        ai: selectedDetail.hose_nozzle_ai,
                      },
                      {
                        label: "5. Pin & Segel",
                        final:
                          selectedDetail.pin_seal_final ||
                          selectedDetail.checksFinal?.pin_seal,
                        ai: selectedDetail.pin_seal_ai,
                      },
                      {
                        label: "6. Indikator Tekanan",
                        final:
                          selectedDetail.pressure_gauge_final ||
                          selectedDetail.checksFinal?.pressure_gauge,
                        ai: selectedDetail.pressure_gauge_ai,
                      },
                      {
                        label: "7. Label & Kadaluarsa",
                        final:
                          selectedDetail.label_expired_final ||
                          selectedDetail.checksFinal?.label_expired,
                        ai: selectedDetail.label_expired_ai,
                      },
                    ].map((item) => {
                      const finalVal = item.final || "TIDAK DAPAT DIDETEKSI";
                      return (
                        <div
                          key={item.label}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="text-text font-medium block">
                              {item.label}
                            </span>
                            {item.ai && item.ai !== finalVal && (
                              <span className="text-[10px] text-text-muted">
                                AI: {item.ai}
                              </span>
                            )}
                          </div>
                          <span
                            className={cn(
                              "font-bold text-[10px] px-2 py-0.5 rounded-md",
                              finalVal === "SESUAI"
                                ? "bg-success-light text-success"
                                : finalVal === "TIDAK SESUAI"
                                  ? "bg-danger-light text-danger"
                                  : "bg-amber-100 text-amber-700",
                            )}
                          >
                            {finalVal === "SESUAI"
                              ? "✓ Sesuai"
                              : finalVal === "TIDAK SESUAI"
                                ? "✗ Tidak Sesuai"
                                : "? Review"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-surface rounded-2xl p-3 border border-border divide-y divide-border-light text-xs">
                    {Object.entries(selectedDetail.checklist || {}).map(
                      ([key, val]) => (
                        <div
                          key={key}
                          className="py-1.5 flex items-center justify-between"
                        >
                          <span className="text-text-secondary capitalize">
                            {key.replace(/([A-Z])/g, " $1")}
                          </span>
                          <span
                            className={cn(
                              "font-bold",
                              [
                                "Ya",
                                "Baik",
                                "Utuh",
                                "Zona Hijau",
                                "Berlaku",
                              ].includes(val)
                                ? "text-success"
                                : "text-danger",
                            )}
                          >
                            {val}
                          </span>
                        </div>
                      ),
                    )}
                  </div>
                )}
              </div>

              {/* Catatan Staff */}
              {selectedDetail.catatan && (
                <div className="p-3 bg-surface rounded-2xl border border-border text-xs text-text space-y-1">
                  <p className="font-bold text-[10px] text-text-secondary uppercase tracking-wider">
                    Catatan Staff:
                  </p>
                  <p className="italic">
                    &ldquo;{selectedDetail.catatan}&rdquo;
                  </p>
                </div>
              )}

              {/* Action notes if issue */}
              {selectedDetail.tindakanPerbaikan?.perluPerbaikan && (
                <div className="p-3 bg-danger-light rounded-2xl border border-danger/30 text-xs text-danger space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Perlu Tindakan Perbaikan:</span>
                  </p>
                  <p>{selectedDetail.tindakanPerbaikan.jenisKetidaksesuaian}</p>
                  {selectedDetail.tindakanPerbaikan.keterangan && (
                    <p className="text-[11px] text-danger/80">
                      Catatan: {selectedDetail.tindakanPerbaikan.keterangan}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-surface border-t border-border flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedDetail(null)}
              >
                Tutup
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openEdit(selectedDetail)}
                  icon={<Edit3 className="h-4 w-4" />}
                >
                  Edit
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingRecord && (
        <div className="fixed inset-0 z-60 flex items-end justify-center bg-black/60 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-xs sm:items-center sm:p-4">
          <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-text">
                  Edit Data Inspeksi
                </h3>
                <p className="truncate text-[11px] text-text-muted">
                  {editingRecord.inspeksiId} · {editingRecord.noApar}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="rounded-full p-2 text-text-muted hover:bg-border-light"
                aria-label="Tutup editor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 overflow-y-auto p-4 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-semibold text-text">
                Lokasi
                <input
                  value={editForm.lokasi}
                  onChange={(event) =>
                    setEditForm({ ...editForm, lokasi: event.target.value })
                  }
                  className="h-10 min-w-0 rounded-lg border border-border bg-white px-3 text-sm font-normal focus:border-primary focus:outline-none"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-text">
                Tanggal inspeksi
                <input
                  type="date"
                  value={editForm.tanggalInspeksi}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      tanggalInspeksi: event.target.value,
                    })
                  }
                  className="h-10 min-w-0 rounded-lg border border-border bg-white px-3 text-sm font-normal focus:border-primary focus:outline-none"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-text">
                Jenis APAR
                <input
                  value={editForm.jenisApar}
                  onChange={(event) =>
                    setEditForm({ ...editForm, jenisApar: event.target.value })
                  }
                  className="h-10 min-w-0 rounded-lg border border-border bg-white px-3 text-sm font-normal focus:border-primary focus:outline-none"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-text">
                Kapasitas
                <input
                  value={editForm.kapasitas}
                  onChange={(event) =>
                    setEditForm({ ...editForm, kapasitas: event.target.value })
                  }
                  className="h-10 min-w-0 rounded-lg border border-border bg-white px-3 text-sm font-normal focus:border-primary focus:outline-none"
                />
              </label>
              <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary-light/50 px-3 py-2 sm:col-span-2">
                <span className="text-xs font-semibold text-text">
                  Kesimpulan otomatis dari hasil final
                </span>
                <KesimpulanBadge
                  kesimpulan={overallStatusToKesimpulan(
                    calculateOverallStatus7(editForm.checksFinal),
                  )}
                  size="sm"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <h4 className="text-xs font-bold uppercase text-text">
                  Hasil 7 parameter
                </h4>
                {EDIT_CHECK_ITEMS.map((item) => (
                  <label
                    key={item.key}
                    className="grid gap-1 rounded-lg border border-border bg-surface p-2.5 text-xs"
                  >
                    <span className="font-semibold text-text">
                      {item.label}
                    </span>
                    <span className="text-[10px] text-text-muted">
                      AI:{" "}
                      {String(
                        editingRecord[item.aiKey] ||
                          "Tidak dijalankan pada form manual",
                      )}
                    </span>
                    <select
                      value={editForm.checksFinal[item.key]}
                      onChange={(event) =>
                        setEditForm({
                          ...editForm,
                          checksFinal: {
                            ...editForm.checksFinal,
                            [item.key]: event.target.value as CheckStatus,
                          },
                        })
                      }
                      className="h-9 rounded-lg border border-border bg-white px-2 text-sm font-normal focus:border-primary focus:outline-none"
                    >
                      {CHECK_STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <label className="flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-text sm:col-span-2">
                <input
                  type="checkbox"
                  checked={editForm.perluPerbaikan}
                  onChange={(event) =>
                    setEditForm({
                      ...editForm,
                      perluPerbaikan: event.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-primary"
                />
                Apakah diperlukan tindakan perbaikan?
              </label>
              {editForm.perluPerbaikan && (
                <label className="grid gap-1 text-xs font-semibold text-text sm:col-span-2">
                  Jenis ketidaksesuaian
                  <input
                    value={editForm.jenisKetidaksesuaian}
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        jenisKetidaksesuaian: event.target.value,
                      })
                    }
                    className="h-10 min-w-0 rounded-lg border border-border bg-white px-3 text-sm font-normal focus:border-primary focus:outline-none"
                  />
                </label>
              )}
              {editingRecord.foto.length > 0 && (
                <div className="grid gap-1 text-xs sm:col-span-2">
                  <span className="font-semibold text-text">
                    Foto inspeksi tersimpan
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {editingRecord.foto.map((foto, index) => (
                      <a
                        key={`${foto.slotId}-${index}`}
                        href={foto.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-primary/20 bg-primary-light px-2.5 py-1.5 font-semibold text-primary"
                      >
                        {foto.label || `Foto ${index + 1}`}
                      </a>
                    ))}
                  </div>
                </div>
              )}
              <label className="grid gap-1 text-xs font-semibold text-text sm:col-span-2">
                Catatan
                <textarea
                  value={editForm.catatan}
                  onChange={(event) =>
                    setEditForm({ ...editForm, catatan: event.target.value })
                  }
                  rows={3}
                  className="min-h-20 resize-y rounded-lg border border-border bg-white px-3 py-2 text-sm font-normal focus:border-primary focus:outline-none"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-border bg-surface p-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingRecord(null)}
                disabled={isSavingEdit}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={saveEditedRecord}
                loading={isSavingEdit}
              >
                Simpan Perubahan
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Photo Lightbox Modal ────────────────────────────────────── */}
      {previewPhotoUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div className="relative max-w-sm w-full bg-card rounded-3xl overflow-hidden shadow-2xl p-2">
            <button
              type="button"
              onClick={() => setPreviewPhotoUrl(null)}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black"
            >
              <X className="w-4 h-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getDriveImageProxyUrl(previewPhotoUrl)}
              alt="Foto APAR Full"
              className="w-full max-h-[70vh] object-contain rounded-2xl"
            />
            <p className="text-center text-xs text-text-muted py-2 font-medium">
              Foto Bukti Inspeksi APAR
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
