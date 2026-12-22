"use client";

import {
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
  Suspense,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  MapPin,
  Flame,
  Pencil,
  ClipboardList,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Plus,
  Camera,
  TableProperties,
  RefreshCw,
  X,
  Search,
} from "lucide-react";
import { CameraViewfinder } from "@/components/camera/CameraViewfinder";
import type { CameraViewfinderRef } from "@/components/camera/CameraViewfinder";
import {
  QuickInspectModal,
  type InspectionSavePayload,
} from "@/components/inspeksi/QuickInspectModal";
import { DataRekapView } from "@/components/rekap/DataRekapView";
import { AddAparModal } from "@/components/apar/AddAparModal";
import { useNotification } from "@/components/ui/NotificationProvider";
import { useApar } from "@/hooks/useApar";
import {
  generateInspeksiId,
  getTodayString,
  getFromStorage,
  normalizeDriveImageUrl,
  setToStorage,
  cn,
} from "@/lib/utils";
import { INSPEKSI_STORAGE_KEY } from "@/lib/constants";
import type { Apar, InspeksiRecord } from "@/lib/types";

type ActiveSubmenu = "kamera" | "rekap";

function normalizeLocalPhotoLinks(record: InspeksiRecord): InspeksiRecord {
  const foto = (record.foto || []).map((photo) => ({
    ...photo,
    url: normalizeDriveImageUrl(photo.url),
  }));
  return {
    ...record,
    foto,
    fotoUrl: normalizeDriveImageUrl(record.fotoUrl || foto[0]?.url),
  };
}

function deduplicateInspectionRecords(
  records: InspeksiRecord[],
): InspeksiRecord[] {
  const recordsById = new Map<string, InspeksiRecord>();
  records.forEach((record) => {
    const id = record.inspeksiId || record.inspectionId;
    if (!id) return;

    const existing = recordsById.get(id);
    recordsById.set(id, {
      ...existing,
      ...record,
      foto: record.foto?.length ? record.foto : existing?.foto || [],
      fotoUrl:
        record.fotoUrl || existing?.fotoUrl || record.foto?.[0]?.url || "",
    });
  });
  return Array.from(recordsById.values());
}

function CameraInspectionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useNotification();
  const tabParam = searchParams.get("tab");
  const {
    aparList,
    jenisList,
    kapasitasList,
    addApar,
    updateApar,
    addJenis,
    addKapasitas,
  } = useApar();
  const cameraRef = useRef<CameraViewfinderRef>(null);

  // ── 2 Main Sub-Menus: 'kamera' | 'rekap' ──────────────────────
  const [activeSubmenu, setActiveSubmenu] = useState<ActiveSubmenu>(
    tabParam === "rekap" ? "rekap" : "kamera",
  );
  const [isSubmenuDropdownOpen, setIsSubmenuDropdownOpen] = useState(false);

  // Active APAR selection & modal
  const [selectedNoApar, setSelectedNoApar] = useState<string>("");
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerFilter, setPickerFilter] = useState<"semua" | "belum" | "sudah">(
    "semua",
  );
  const [pickerSearch, setPickerSearch] = useState("");
  const [isAddAparOpen, setIsAddAparOpen] = useState(false);

  // Auto-select first APAR when list loads
  useEffect(() => {
    if (aparList.length > 0 && !selectedNoApar) {
      setSelectedNoApar(aparList[0].noApar);
    }
  }, [aparList, selectedNoApar]);

  // Inline field editing states
  const [editedLokasi, setEditedLokasi] = useState<string | null>(null);
  const [editedJenis, setEditedJenis] = useState<string | null>(null);
  const [editedKapasitas, setEditedKapasitas] = useState<string | null>(null);
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [isSavingAparInfo, setIsSavingAparInfo] = useState(false);
  // "Ketik lain" states in picker edit mode
  const [isPickerKetikJenis, setIsPickerKetikJenis] = useState(false);
  const [pickerJenisCustom, setPickerJenisCustom] = useState("");
  const [isPickerKetikKapasitas, setIsPickerKetikKapasitas] = useState(false);
  const [pickerKapasitasCustom, setPickerKapasitasCustom] = useState("");
  const [pickerEditSaving, setPickerEditSaving] = useState(false);

  // Camera & Inspection Modal states
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [isInspectModalOpen, setIsInspectModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Records for Data Rekap
  const [rekapRecords, setRekapRecords] = useState<InspeksiRecord[]>([]);

  // Load records from API and localStorage
  const loadRecords = useCallback(async () => {
    try {
      const apiRes = await fetch("/api/inspeksi")
        .then((r) => r.json())
        .catch(() => ({ success: false, data: [] }));

      const localRecords = getFromStorage<InspeksiRecord[]>(
        INSPEKSI_STORAGE_KEY,
        [],
      ).map(normalizeLocalPhotoLinks);
      const apiRecords: InspeksiRecord[] = apiRes.success ? apiRes.data : [];
      const localById = new Map(
        localRecords.map((record) => [record.inspeksiId, record]),
      );
      const mergedApiRecords = apiRecords.map((record) => {
        const localRecord = localById.get(record.inspeksiId);
        localById.delete(record.inspeksiId);
        return {
          ...localRecord,
          ...record,
          foto: record.foto?.length ? record.foto : localRecord?.foto || [],
          fotoUrl:
            record.fotoUrl ||
            localRecord?.fotoUrl ||
            record.foto?.[0]?.url ||
            "",
        };
      });
      const deduped = deduplicateInspectionRecords([
        ...mergedApiRecords,
        ...localById.values(),
      ]).sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );

      setRekapRecords(deduped);
    } catch {
      const localRecords = getFromStorage<InspeksiRecord[]>(
        INSPEKSI_STORAGE_KEY,
        [],
      ).map(normalizeLocalPhotoLinks);
      setRekapRecords(deduplicateInspectionRecords(localRecords));
    }
  }, []);

  const updateInspectionRecord = async (
    record: InspeksiRecord,
  ): Promise<string | null> => {
    try {
      const response = await fetch("/api/inspeksi", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        return result.error || "Gagal mengubah data inspeksi.";
      }

      const localRecords = getFromStorage<InspeksiRecord[]>(
        INSPEKSI_STORAGE_KEY,
        [],
      );
      const updatedRecords = localRecords.map((item) =>
        item.inspeksiId === record.inspeksiId ? record : item,
      );
      setToStorage(INSPEKSI_STORAGE_KEY, updatedRecords);
      await loadRecords();
      return null;
    } catch {
      return "Koneksi gagal saat mengubah data inspeksi.";
    }
  };

  const deleteInspectionRecords = async (
    ids: string[],
  ): Promise<string | null> => {
    try {
      const response = await fetch("/api/inspeksi", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        return result.error || "Gagal menghapus data inspeksi.";
      }

      const idSet = new Set(ids);
      const localRecords = getFromStorage<InspeksiRecord[]>(
        INSPEKSI_STORAGE_KEY,
        [],
      );
      setToStorage(
        INSPEKSI_STORAGE_KEY,
        localRecords.filter((item) => !idSet.has(item.inspeksiId)),
      );
      await loadRecords();
      return null;
    } catch {
      return "Koneksi gagal saat menghapus data inspeksi.";
    }
  };

  useEffect(() => {
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    if (tabParam === "rekap") {
      setActiveSubmenu("rekap");
      loadRecords();
    } else if (tabParam === "kamera") {
      setActiveSubmenu("kamera");
    }
  }, [tabParam, loadRecords]);

  const handleSwitchSubmenu = (tab: ActiveSubmenu) => {
    setActiveSubmenu(tab);
    setIsSubmenuDropdownOpen(false);
    if (tab === "rekap") {
      loadRecords();
      router.replace("/?tab=rekap");
    } else {
      router.replace("/");
    }
  };

  // Current active APAR details
  const currentApar: Apar = useMemo(() => {
    const found = aparList.find((a) => a.noApar === selectedNoApar);
    if (found) {
      return {
        ...found,
        lokasi: editedLokasi ?? found.lokasi,
        jenisApar: editedJenis ?? found.jenisApar,
        kapasitas: editedKapasitas ?? found.kapasitas,
      };
    }
    const firstApar = aparList[0];
    return {
      noApar: selectedNoApar || firstApar?.noApar || "APAR-01",
      lokasi: editedLokasi ?? firstApar?.lokasi ?? "Pos 1",
      jenisApar: editedJenis ?? firstApar?.jenisApar ?? "Liquid Gas",
      kapasitas: editedKapasitas ?? firstApar?.kapasitas ?? "2 Kg",
      status: "Aktif",
      expired: firstApar?.expired || "10/05/2027",
    };
  }, [aparList, selectedNoApar, editedLokasi, editedJenis, editedKapasitas]);

  const handleSaveAparInfo = async () => {
    const lokasi = currentApar.lokasi.trim();
    if (!lokasi) {
      notify("Lokasi APAR wajib diisi.", "warning");
      return;
    }

    setIsSavingAparInfo(true);
    const result = await updateApar({ ...currentApar, lokasi });
    setIsSavingAparInfo(false);
    if (!result.success) {
      notify(result.error || "Gagal menyimpan perubahan data APAR.", "error");
      return;
    }

    setEditedLokasi(null);
    setEditedJenis(null);
    setEditedKapasitas(null);
    setIsEditingInfo(false);
  };

  // Current month string: YYYY-MM
  const thisMonthStr = useMemo(() => new Date().toISOString().slice(0, 7), []);

  // Map of APARs inspected this month: noApar -> date string
  const inspectedThisMonthMap = useMemo(() => {
    const map = new Map<string, string>();
    rekapRecords.forEach((r) => {
      const d = r.tanggalInspeksi || r.timestamp?.slice(0, 10) || "";
      if (d.startsWith(thisMonthStr)) {
        map.set(r.noApar, d);
      }
    });
    return map;
  }, [rekapRecords, thisMonthStr]);

  const totalAparCount = aparList.length;
  const inspectedCountThisMonth = aparList.filter((a) =>
    inspectedThisMonthMap.has(a.noApar),
  ).length;
  const uninspectedCountThisMonth = Math.max(
    0,
    totalAparCount - inspectedCountThisMonth,
  );

  // Filtered APARs for picker modal
  const filteredPickerAparList = useMemo(() => {
    const query = pickerSearch.trim().toLowerCase();
    return aparList.filter((a) => {
      if (
        query &&
        !a.noApar.toLowerCase().includes(query) &&
        !a.lokasi.toLowerCase().includes(query)
      ) {
        return false;
      }
      const isInspected = inspectedThisMonthMap.has(a.noApar);
      if (pickerFilter === "belum") return !isInspected;
      if (pickerFilter === "sudah") return isInspected;
      return true;
    });
  }, [aparList, inspectedThisMonthMap, pickerFilter, pickerSearch]);

  // When switching APAR, reset overrides
  const handleSelectApar = (apar: Apar) => {
    setSelectedNoApar(apar.noApar);
    setEditedLokasi(null);
    setEditedJenis(null);
    setEditedKapasitas(null);
    setIsEditingInfo(false);
    setIsPickerOpen(false);
  };

  // When photo captured from camera, prompt inspection modal
  const handleCapturePhoto = (photoBase64: string) => {
    setCapturedPhoto(photoBase64);
    setIsInspectModalOpen(true);
  };

  // Save inspection handler
  const handleSaveInspection = async (data: InspectionSavePayload) => {
    setIsSaving(true);
    try {
      if (data.isAparValidated !== true) {
        throw new Error("Foto harus divalidasi sebagai APAR sebelum disimpan.");
      }
      const today = getTodayString();
      const existing = getFromStorage<InspeksiRecord[]>(
        INSPEKSI_STORAGE_KEY,
        [],
      );
      const todayCount = existing.filter((i) =>
        i.inspeksiId.includes(today.replace(/-/g, "")),
      ).length;
      const inspeksiId = generateInspeksiId(today, todayCount + 1);

      // 1. Upload photo to Google Drive via Apps Script
      let drivePhotoUrl = "";
      let photoUploadProof = "";
      let uploadWarning = "";
      if (data.photoToUpload) {
        try {
          const uploadResponse = await fetch("/api/upload", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              base64: data.photoToUpload,
              fileName: `${currentApar.noApar}_${inspeksiId}.jpg`,
              mimeType: "image/jpeg",
              noApar: currentApar.noApar,
              inspeksiId,
              photoValidationToken: data.photoValidationToken,
              requiresAparValidation: true,
            }),
          });
          const uploadRes = await uploadResponse.json();
          if (
            !uploadResponse.ok ||
            !uploadRes.success ||
            !uploadRes.data?.url
          ) {
            const rawErr = String(uploadRes.error || "");
            if (rawErr.includes("permission to access the requested document")) {
              // Drive OAuth belum diotorisasi — lanjutkan save tanpa foto Drive
              uploadWarning =
                "⚠ Foto tidak tersimpan ke Drive (izin belum disetujui di Apps Script). Data inspeksi berhasil disimpan.";
              console.warn("[Upload] Drive permission error:", rawErr);
            } else {
              uploadWarning = `⚠ Upload foto gagal: ${uploadRes.error || "unknown"}. Data inspeksi tetap disimpan.`;
              console.warn("[Upload] Upload failed:", rawErr);
            }
          } else {
            drivePhotoUrl = uploadRes.data.url;
            photoUploadProof = uploadRes.data.photoUploadProof || "";
          }
        } catch (uploadErr) {
          uploadWarning = "⚠ Upload foto gagal (koneksi). Data inspeksi tetap disimpan.";
          console.warn("[Upload] Exception:", uploadErr);
        }
      }

      // Use Drive URL only — never store raw base64 in record/sheet (terlalu besar)
      const finalPhotoUrl = drivePhotoUrl;

      const record: InspeksiRecord = {
        inspeksiId,
        inspectionId: inspeksiId,
        noApar: currentApar.noApar,
        lokasi: currentApar.lokasi,
        jenisApar: currentApar.jenisApar,
        kapasitas: currentApar.kapasitas,
        expired: currentApar.expired || "",
        tanggalInspeksi: today,
        checklist: data.checklist,
        foto: finalPhotoUrl
          ? [{ slotId: "full-apar", label: "Foto APAR", url: finalPhotoUrl }]
          : [],
        fotoUrl: finalPhotoUrl,
        tindakanPerbaikan: data.tindakanPerbaikan,
        kesimpulan: data.kesimpulan,
        overallStatus: data.overallStatus,
        catatan: data.catatan,

        // Final inspection statuses
        placement_final: data.checksFinal.placement,
        visibility_final: data.checksFinal.visibility,
        cylinder_final: data.checksFinal.cylinder,
        hose_nozzle_final: data.checksFinal.hose_nozzle,
        pin_seal_final: data.checksFinal.pin_seal,
        pressure_gauge_final: data.checksFinal.pressure_gauge,
        label_expired_final: data.checksFinal.label_expired,

        checksFinal: data.checksFinal,
        timestamp: new Date().toISOString(),
      };

      const actionNotes = [
        data.catatan,
        data.tindakanPerbaikan.perluPerbaikan &&
        data.tindakanPerbaikan.jenisKetidaksesuaian
          ? `Jenis ketidaksesuaian: ${data.tindakanPerbaikan.jenisKetidaksesuaian}`
          : "",
        data.tindakanPerbaikan.keterangan &&
        data.tindakanPerbaikan.keterangan !== data.catatan
          ? data.tindakanPerbaikan.keterangan
          : "",
      ]
        .map((note) => String(note || "").trim())
        .filter(Boolean);

      // Send only final statuses to the spreadsheet API. AI remains in the local UI record.
      const sheetPayload = {
        isAparValidated: data.isAparValidated,
        aparConfidence: data.aparConfidence,
        photoUploadProof,
        Inspection_ID: inspeksiId,
        Tanggal_Inspeksi: today,
        No_APAR: currentApar.noApar,
        Lokasi: currentApar.lokasi,
        Jenis_APAR: currentApar.jenisApar,
        Kapasitas: currentApar.kapasitas,
        Expired: currentApar.expired || "",
        Foto_URL: finalPhotoUrl,
        placement_final: data.checksFinal.placement,
        visibility_final: data.checksFinal.visibility,
        cylinder_final: data.checksFinal.cylinder,
        hose_nozzle_final: data.checksFinal.hose_nozzle,
        pin_seal_final: data.checksFinal.pin_seal,
        pressure_gauge_final: data.checksFinal.pressure_gauge,
        label_expired_final: data.checksFinal.label_expired,
        Overall_Status: data.overallStatus,
        Catatan: Array.from(new Set(actionNotes)).join(" | "),
        Timestamp: record.timestamp,
      };

      const saveRes = await fetch("/api/inspeksi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sheetPayload),
      })
        .then((r) => r.json())
        .catch(() => ({ success: false }));

      if (!saveRes.success) {
        console.warn(
          "[SaveInspeksi] Apps Script response:",
          saveRes.error || "gagal",
        );
        const rawErr = String(saveRes.error || "");
        let friendlyErr =
          saveRes.error || "Gagal menyimpan inspeksi ke spreadsheet.";
        if (rawErr.includes("permission to access the requested document")) {
          friendlyErr =
            "Izin akses Google Spreadsheet ditolak. Pastikan akun Google Apps Script memiliki hak akses Editor pada spreadsheet Anda.";
        }
        throw new Error(friendlyErr);
      }

      // 3. Save locally for instantaneous offline/rekap access
      existing.unshift(record);
      setToStorage(INSPEKSI_STORAGE_KEY, existing);
      setRekapRecords((records) =>
        deduplicateInspectionRecords([record, ...records]),
      );

      // Refresh data rekap view
      loadRecords();

      // Close modal and notify success
      setIsInspectModalOpen(false);
      if (uploadWarning) {
        notify(uploadWarning, "warning");
      }
      notify(
        `Inspeksi berhasil disimpan. ${record.noApar} • Status: ${record.kesimpulan}`,
        "success",
        { label: "Rekap", onClick: () => handleSwitchSubmenu("rekap") },
      );
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan inspeksi. Silakan coba kembali.",
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#121E1D] relative overflow-hidden select-none">
      {/* ── Top Header: Ultra-Minimalist Single Line (No clutter) ───── */}
      <header
        className={cn(
          "z-40 px-3 flex items-center justify-between",
          activeSubmenu === "kamera"
            ? "absolute top-2 left-0 right-0 pt-3.5 pb-2 safe-top pointer-events-none"
            : "sticky top-0 bg-card pt-2.5 pb-1.5 pointer-events-auto",
        )}
      >
        {/* Left: 1 Compact Mode Switcher Button with Dropdown (Kamera / Data Rekap) */}
        <div className="relative pointer-events-auto">
          <button
            type="button"
            onClick={() => setIsSubmenuDropdownOpen(!isSubmenuDropdownOpen)}
            className="flex items-center gap-1.5 bg-black/70 hover:bg-black/85 backdrop-blur-md text-white px-3 py-1.5 rounded-xl border border-white/20 shadow-xl active:scale-95 transition-all text-xs font-bold"
            title="Klik untuk memilih mode Kamera atau Data Rekap"
          >
            {activeSubmenu === "kamera" ? (
              <>
                <Camera className="w-3.5 h-3.5 text-primary" />
                <span>Kamera</span>
              </>
            ) : (
              <>
                <TableProperties className="w-3.5 h-3.5 text-primary" />
                <span>Data Rekap</span>
                {rekapRecords.length > 0 && (
                  <span className="text-[10px] bg-primary text-white font-black px-1.5 py-0.2 rounded-full">
                    {rekapRecords.length}
                  </span>
                )}
              </>
            )}
            <ChevronDown
              className={cn(
                "w-3.5 h-3.5 text-white/70 transition-transform duration-150",
                isSubmenuDropdownOpen ? "rotate-180" : "",
              )}
            />
          </button>

          {/* Minimalist Dropdown Menu for 2 Sub-Menus */}
          {isSubmenuDropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsSubmenuDropdownOpen(false)}
              />
              <div className="absolute top-full mt-1.5 left-0 w-52 bg-card/98 backdrop-blur-md rounded-2xl shadow-2xl border border-border p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <button
                  type="button"
                  onClick={() => handleSwitchSubmenu("kamera")}
                  className={cn(
                    "w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-colors",
                    activeSubmenu === "kamera"
                      ? "bg-primary text-white font-bold"
                      : "text-text hover:bg-surface",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center",
                        activeSubmenu === "kamera"
                          ? "bg-white/20 text-white"
                          : "bg-primary-light text-primary",
                      )}
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className="font-bold leading-tight">Kamera Inspeksi</p>
                      <p
                        className={cn(
                          "text-[10px]",
                          activeSubmenu === "kamera"
                            ? "text-white/80"
                            : "text-text-muted",
                        )}
                      >
                        Scan & cek fisik
                      </p>
                    </div>
                  </div>
                  {activeSubmenu === "kamera" && (
                    <CheckCircle2 className="w-4 h-4 text-white" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchSubmenu("rekap")}
                  className={cn(
                    "w-full flex items-center justify-between p-2 rounded-xl text-left text-xs transition-colors mt-1",
                    activeSubmenu === "rekap"
                      ? "bg-primary text-white font-bold"
                      : "text-text hover:bg-surface",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center",
                        activeSubmenu === "rekap"
                          ? "bg-white/20 text-white"
                          : "bg-primary-light text-primary",
                      )}
                    >
                      <TableProperties className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className="font-bold leading-tight">Data Rekap</p>
                      <p
                        className={cn(
                          "text-[10px]",
                          activeSubmenu === "rekap"
                            ? "text-white/80"
                            : "text-text-muted",
                        )}
                      >
                        Tabel & kolom hasil
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded-full font-bold",
                      activeSubmenu === "rekap"
                        ? "bg-white/30 text-white"
                        : "bg-surface text-text-muted",
                    )}
                  >
                    {rekapRecords.length}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* ── SUB-MENU 1: KAMERA INSPEKSI ─────────────────────────── */}
      {/* ─────────────────────────────────────────────────────────── */}
      {activeSubmenu === "kamera" && (
        <main className="flex-1 w-full h-full relative flex flex-col justify-end p-3 pb-4 safe-bottom">
          {/* Full Screen Camera Viewfinder (Large, clear, and spacious) */}
          <div className="absolute inset-0 z-0">
            <CameraViewfinder
              ref={cameraRef}
              onCapturePhoto={handleCapturePhoto}
              capturedPhoto={capturedPhoto}
            />
          </div>

          {/* ── Unified Minimalist Bottom Bar (~62px height, space-saving) ── */}
          <div className="relative z-20 mb-2 w-full bg-black/75 hover:bg-black/85 backdrop-blur-md rounded-2xl p-2 px-3 shadow-2xl border border-white/20 text-white flex items-center justify-between gap-2.5">
            {/* Left: APAR Info & Quick Location (Tap to change APAR or edit) */}
            <button
              type="button"
              onClick={() => setIsPickerOpen(true)}
              className="flex-1 min-w-0 text-left group flex items-center gap-2"
              title="Klik untuk mengganti APAR atau ubah lokasi"
            >
              <div className="w-8 h-8 rounded-xl bg-white/10 group-hover:bg-primary/20 flex items-center justify-center text-primary shrink-0 transition-colors">
                <Flame className="w-4 h-4 fill-primary/30" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-black text-xs text-white tracking-wide group-hover:text-primary transition-colors">
                    {currentApar.noApar}
                  </span>
                  {inspectedThisMonthMap.has(currentApar.noApar) ? (
                    <span className="text-[8.5px] bg-success/25 text-success border border-success/40 font-bold px-1.5 py-0.2 rounded flex items-center gap-0.5">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Sudah
                    </span>
                  ) : (
                    <span className="text-[8.5px] bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold px-1.5 py-0.2 rounded">
                      Belum
                    </span>
                  )}
                  <ChevronDown className="w-3 h-3 text-white/50 group-hover:text-white" />
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] text-white/70 mt-0.5">
                  <p className="flex items-center gap-1 truncate max-w-30">
                    <MapPin className="w-2.5 h-2.5 text-primary shrink-0" />
                    <span className="truncate">{currentApar.lokasi}</span>
                  </p>
                  {uninspectedCountThisMonth > 0 && (
                    <span className="text-[9px] text-amber-300 font-bold whitespace-nowrap">
                      (Sisa {uninspectedCountThisMonth})
                    </span>
                  )}
                </div>
              </div>
            </button>

            {/* Center: Camera Shutter Button (Compact, elegant circle) */}
            <div className="flex flex-col items-center shrink-0">
              {capturedPhoto ? (
                /* Thumbnail if photo taken */
                <button
                  type="button"
                  onClick={() => setCapturedPhoto(null)}
                  className="relative w-10 h-10 rounded-xl overflow-hidden border border-success/60 active:scale-95 transition-all shadow-md group"
                  title="Foto Terambil. Klik untuk foto ulang"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={capturedPhoto}
                    alt="Thumb"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/30 group-hover:bg-black/50 flex items-center justify-center text-white">
                    <RefreshCw className="w-3 h-3" />
                  </div>
                </button>
              ) : (
                /* Shutter capture button */
                <button
                  type="button"
                  onClick={() => cameraRef.current?.capturePhoto()}
                  className="w-11 h-11 rounded-full bg-white/20 hover:bg-white/35 backdrop-blur-md border border-white/75 flex items-center justify-center transition-all active:scale-90 shadow-md"
                  title="Ambil Foto APAR"
                  aria-label="Ambil Foto"
                >
                  <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-primary shadow-xs">
                    <Camera className="w-4 h-4 stroke-[2.5]" />
                  </div>
                </button>
              )}
              <span className="text-[8px] font-bold text-white/80 mt-0.5">
                {capturedPhoto ? "Foto Ulang" : "Foto"}
              </span>
            </div>

            {/* Right: Direct Inspection Action Button */}
            <button
              type="button"
              onClick={() => setIsInspectModalOpen(true)}
              className="bg-primary hover:bg-primary-dark text-white font-black text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 shadow-md shadow-primary/30 active:scale-95 transition-all shrink-0"
              title="Buka Checklist Pemeriksaan APAR"
            >
              <ClipboardList className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{capturedPhoto ? "Lanjut Cek" : "Auto Cek"}</span>
            </button>
          </div>
        </main>
      )}

      {/* ─────────────────────────────────────────────────────────── */}
      {/* ── SUB-MENU 2: DATA REKAP (TABEL ATAU KOLOM) ─────────────── */}
      {/* ─────────────────────────────────────────────────────────── */}
      {activeSubmenu === "rekap" && (
        <div className="flex-1 w-full h-full bg-card overflow-y-auto">
          <DataRekapView
            records={rekapRecords}
            totalMasterApar={aparList.length}
            onRefresh={loadRecords}
            onSelectInspect={() => handleSwitchSubmenu("kamera")}
            onUpdateRecord={updateInspectionRecord}
            onDeleteRecord={(id) => deleteInspectionRecords([id])}
            onDeleteRecords={deleteInspectionRecords}
          />
        </div>
      )}

      {/* ── Minimalist APAR Selector & Quick Edit Modal ──────────── */}
      {isPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-card rounded-t-3xl sm:rounded-3xl shadow-2xl border border-border overflow-hidden animate-in slide-in-from-bottom-4 duration-150">
            {/* Modal Header */}
            <div className="p-3.5 bg-surface border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-primary" />
                <span className="text-xs font-black text-text uppercase tracking-wider">
                  Pilih / Ubah Info APAR
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsPickerOpen(false)}
                className="w-7 h-7 rounded-full bg-card hover:bg-border-light flex items-center justify-center text-text-muted hover:text-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Edit Location Section */}
            <div className="p-3 bg-surface/50 border-b border-border-light space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-text">
                  Lokasi APAR Saat Ini:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    isEditingInfo
                      ? void handleSaveAparInfo()
                      : setIsEditingInfo(true)
                  }
                  disabled={isSavingAparInfo}
                  className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  {isSavingAparInfo ? (
                    "Menyimpan..."
                  ) : (
                    <>
                      <Pencil className="w-3 h-3" />
                      {isEditingInfo ? "Simpan" : "Ubah Data"}
                    </>
                  )}
                </button>
              </div>

              {isEditingInfo ? (
                <div className="space-y-2 pt-1">
                  <input
                    type="text"
                    value={currentApar.lokasi}
                    onChange={(e) => setEditedLokasi(e.target.value)}
                    className="w-full h-8 text-xs px-3 bg-white border border-primary/40 rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
                    placeholder="Nama lokasi di lapangan..."
                  />
                  <div className="grid grid-cols-2 gap-2">
                    {/* Jenis APAR dengan "ketik lain" */}
                    {isPickerKetikJenis ? (
                      <input
                        type="text"
                        value={pickerJenisCustom}
                        onChange={(e) => setPickerJenisCustom(e.target.value)}
                        placeholder="Jenis baru..."
                        autoFocus
                        className="w-full h-8 text-xs px-2 bg-white border border-primary rounded-xl focus:outline-none"
                      />
                    ) : (
                      <select
                        value={currentApar.jenisApar}
                        onChange={(e) => {
                          if (e.target.value === "__ketik__") {
                            setIsPickerKetikJenis(true);
                            setPickerJenisCustom("");
                          } else {
                            setEditedJenis(e.target.value);
                          }
                        }}
                        className="w-full h-8 text-xs px-2 bg-white border border-primary/40 rounded-xl focus:outline-none"
                      >
                        {jenisList.map((j) => (
                          <option key={j.id} value={j.jenis}>
                            {j.jenis}
                          </option>
                        ))}
                        <option value="__ketik__">+ Ketik jenis lain</option>
                      </select>
                    )}
                    {/* Kapasitas dengan "ketik lain" */}
                    {isPickerKetikKapasitas ? (
                      <input
                        type="text"
                        value={pickerKapasitasCustom}
                        onChange={(e) =>
                          setPickerKapasitasCustom(e.target.value)
                        }
                        placeholder="Contoh: 6 kg"
                        autoFocus
                        className="w-full h-8 text-xs px-2 bg-white border border-primary rounded-xl focus:outline-none"
                      />
                    ) : (
                      <select
                        value={currentApar.kapasitas}
                        onChange={(e) => {
                          if (e.target.value === "__ketik__") {
                            setIsPickerKetikKapasitas(true);
                            setPickerKapasitasCustom("");
                          } else {
                            setEditedKapasitas(e.target.value);
                          }
                        }}
                        className="w-full h-8 text-xs px-2 bg-white border border-primary/40 rounded-xl focus:outline-none"
                      >
                        {kapasitasList.map((k) => (
                          <option
                            key={k.id}
                            value={`${k.kapasitas} ${k.satuan}`}
                          >
                            {k.kapasitas} {k.satuan}
                          </option>
                        ))}
                        <option value="__ketik__">
                          + Ketik kapasitas lain
                        </option>
                      </select>
                    )}
                  </div>
                  {/* Tombol Selesai — simpan jenis/kapasitas baru ke master jika ada */}
                  {(isPickerKetikJenis || isPickerKetikKapasitas) && (
                    <button
                      type="button"
                      disabled={pickerEditSaving}
                      onClick={async () => {
                        setPickerEditSaving(true);
                        if (isPickerKetikJenis && pickerJenisCustom.trim()) {
                          const res = await addJenis(pickerJenisCustom.trim());
                          if (res.success) {
                            setEditedJenis(
                              res.data?.jenis ?? pickerJenisCustom.trim(),
                            );
                          }
                          setIsPickerKetikJenis(false);
                        }
                        if (
                          isPickerKetikKapasitas &&
                          pickerKapasitasCustom.trim()
                        ) {
                          const res = await addKapasitas(
                            pickerKapasitasCustom.trim(),
                          );
                          if (res.success && res.data) {
                            setEditedKapasitas(
                              `${res.data.kapasitas} ${res.data.satuan}`,
                            );
                          }
                          setIsPickerKetikKapasitas(false);
                        }
                        setPickerEditSaving(false);
                      }}
                      className="w-full h-7 text-[11px] font-bold bg-primary text-white rounded-xl flex items-center justify-center gap-1"
                    >
                      {pickerEditSaving
                        ? "Menyimpan..."
                        : "Konfirmasi & Simpan ke Master"}
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs text-text-secondary flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="font-semibold">{currentApar.lokasi}</span>
                  <span className="text-[10px] text-text-muted">
                    ({currentApar.jenisApar} • {currentApar.kapasitas})
                  </span>
                  {currentApar.expired && (
                    <span className="text-[10px] text-text-muted ml-auto">
                      Exp: {currentApar.expired}
                    </span>
                  )}
                </p>
              )}
            </div>

            {/* Monthly Inspection Progress Card */}
            <div className="mx-3 mt-2.5 p-2.5 bg-surface rounded-2xl border border-border">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-extrabold text-text flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  Status Inspeksi Bulan Ini
                </span>
                <span className="text-[11px] font-bold text-text-secondary">
                  <span className="text-primary font-black">
                    {inspectedCountThisMonth}
                  </span>
                  /{totalAparCount} APAR
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full h-1.5 bg-border/80 rounded-full overflow-hidden mb-2">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{
                    width: `${totalAparCount > 0 ? (inspectedCountThisMonth / totalAparCount) * 100 : 0}%`,
                  }}
                />
              </div>

              {/* Filter Tabs for quick selection */}
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => setPickerFilter("semua")}
                  className={cn(
                    "py-1 px-1 rounded-xl text-[10.5px] font-bold transition-all text-center",
                    pickerFilter === "semua"
                      ? "bg-primary text-white shadow-2xs"
                      : "bg-card text-text-secondary hover:text-text border border-border/60",
                  )}
                >
                  Semua ({totalAparCount})
                </button>
                <button
                  type="button"
                  onClick={() => setPickerFilter("belum")}
                  className={cn(
                    "py-1 px-1 rounded-xl text-[10.5px] font-bold transition-all text-center flex items-center justify-center gap-1",
                    pickerFilter === "belum"
                      ? "bg-amber-500 text-white shadow-2xs"
                      : "bg-card text-amber-700 hover:bg-amber-50 border border-amber-300/80",
                  )}
                >
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>Belum ({uninspectedCountThisMonth})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickerFilter("sudah")}
                  className={cn(
                    "py-1 px-1 rounded-xl text-[10.5px] font-bold transition-all text-center flex items-center justify-center gap-1",
                    pickerFilter === "sudah"
                      ? "bg-success text-white shadow-2xs"
                      : "bg-card text-success hover:bg-success-light/40 border border-success/30",
                  )}
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>Sudah ({inspectedCountThisMonth})</span>
                </button>
              </div>
            </div>

            {/* List of APARs */}
            <div className="px-3 pt-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  type="search"
                  value={pickerSearch}
                  onChange={(event) => setPickerSearch(event.target.value)}
                  placeholder="Ketik nomor APAR atau lokasi..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl border border-border bg-card text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  aria-label="Cari nomor APAR atau lokasi"
                />
              </div>
            </div>
            <div className="p-2 max-h-60 overflow-y-auto divide-y divide-border-light">
              <div className="flex items-center justify-between px-2 py-1">
                <p className="text-[10px] font-bold text-text-muted uppercase tracking-wider">
                  {pickerFilter === "belum"
                    ? `APAR Belum Dicek (${filteredPickerAparList.length})`
                    : pickerFilter === "sudah"
                      ? `APAR Sudah Dicek (${filteredPickerAparList.length})`
                      : `Daftar Semua APAR (${filteredPickerAparList.length})`}
                </p>
                {/* Tombol tambah APAR baru */}
                <button
                  type="button"
                  onClick={() => {
                    setIsPickerOpen(false);
                    setIsAddAparOpen(true);
                  }}
                  className="flex items-center gap-0.5 text-[10px] font-bold text-primary hover:text-primary-dark transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Tambah
                </button>
              </div>

              {filteredPickerAparList.length === 0 ? (
                <div className="p-4 text-center text-xs text-text-secondary">
                  {pickerFilter === "belum"
                    ? "🎉 Semua APAR sudah diperiksa bulan ini!"
                    : pickerFilter === "sudah"
                      ? "Belum ada APAR yang diinspeksi bulan ini."
                      : "Tidak ada data APAR."}
                </div>
              ) : (
                filteredPickerAparList.map((a) => {
                  const isInspected = inspectedThisMonthMap.has(a.noApar);
                  const isCurrent = a.noApar === currentApar.noApar;

                  return (
                    <button
                      key={a.noApar}
                      type="button"
                      onClick={() => handleSelectApar(a)}
                      className={cn(
                        "w-full flex items-center justify-between p-2.5 rounded-xl text-left text-xs transition-colors my-0.5",
                        isCurrent
                          ? "bg-primary text-white font-bold shadow-xs"
                          : "hover:bg-primary-50 text-text",
                      )}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <p className="font-extrabold">{a.noApar}</p>
                          {/* Monthly Status Badge */}
                          {isInspected ? (
                            <span
                              className={cn(
                                "text-[9px] font-bold px-1.5 py-0.2 rounded-full flex items-center gap-0.5",
                                isCurrent
                                  ? "bg-white/25 text-white"
                                  : "bg-success-light text-success border border-success/30",
                              )}
                            >
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              <span>Sudah</span>
                            </span>
                          ) : (
                            <span
                              className={cn(
                                "text-[9px] font-bold px-1.5 py-0.2 rounded-full",
                                isCurrent
                                  ? "bg-amber-400 text-slate-900 font-black"
                                  : "bg-amber-100 text-amber-700 border border-amber-300",
                              )}
                            >
                              Belum
                            </span>
                          )}
                        </div>
                        <p
                          className={cn(
                            "text-[10px] truncate mt-0.5",
                            isCurrent ? "text-white/85" : "text-text-secondary",
                          )}
                        >
                          {a.lokasi}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={cn(
                            "text-[10px] font-medium block",
                            isCurrent ? "text-white/90" : "text-text-muted",
                          )}
                        >
                          {a.jenisApar}
                        </span>
                        <span
                          className={cn(
                            "text-[9px] block",
                            isCurrent ? "text-white/75" : "text-text-muted",
                          )}
                        >
                          {a.kapasitas}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Quick Inspection Checklist Modal ──────────────────────── */}
      <QuickInspectModal
        isOpen={isInspectModalOpen}
        onClose={() => setIsInspectModalOpen(false)}
        apar={currentApar}
        capturedPhoto={capturedPhoto}
        onSave={handleSaveInspection}
        loading={isSaving}
      />

      {/* ── Tambah APAR Baru Modal ─────────────────────────────────── */}
      <AddAparModal
        isOpen={isAddAparOpen}
        onClose={() => setIsAddAparOpen(false)}
        jenisList={jenisList}
        kapasitasList={kapasitasList}
        onSave={addApar}
        onAddJenis={addJenis}
        onAddKapasitas={addKapasitas}
      />
    </div>
  );
}

export default function CameraInspectionPage() {
  return (
    <Suspense fallback={<div className="flex-1 bg-[#121E1D]" />}>
      <CameraInspectionContent />
    </Suspense>
  );
}
