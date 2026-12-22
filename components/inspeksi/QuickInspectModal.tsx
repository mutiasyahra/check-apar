"use client";

import {
  useState,
  useMemo,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
} from "react";
import {
  X,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Flame,
  MapPin,
  Sparkles,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  calculateOverallStatus7,
  overallStatusToKesimpulan,
  cn,
  getExpiryCheckStatus,
} from "@/lib/utils";
import type {
  Apar,
  CheckStatus,
  OverallStatus,
  Kesimpulan,
  TindakanPerbaikanData,
  AiVisionResult,
} from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { useNotification } from "@/components/ui/NotificationProvider";
import {
  optimizeImageForVision,
  createFastAiThumbnail,
} from "@/lib/image-optimization";

export interface InspectionSavePayload {
  isAparValidated: true;
  aparConfidence: number;
  photoValidationToken: string;
  photoToUpload: string;
  checksFinal: Record<string, CheckStatus>;
  overallStatus: OverallStatus;
  kesimpulan: Kesimpulan;
  catatan: string;
  tindakanPerbaikan: TindakanPerbaikanData;
  checklist: Record<string, string>;
}

interface QuickInspectModalProps {
  isOpen: boolean;
  onClose: () => void;
  apar: Apar;
  capturedPhoto: string | null;
  onSave: (data: InspectionSavePayload) => Promise<void>;
  loading?: boolean;
}

// 7 official checklist parameters as specified by user
const SEVEN_INSPECTION_ITEMS = [
  {
    key: "placement" as const,
    label: "1. Pemasangan APAR",
    description: "APAR terpasang pada tempat yang ditentukan (bracket/dinding)",
    legacyKey: "terpasang",
  },
  {
    key: "visibility" as const,
    label: "2. Kemudahan Terlihat",
    description: "APAR mudah terlihat & bebas dari halangan barang lain",
    legacyKey: "terpasang",
  },
  {
    key: "cylinder" as const,
    label: "3. Kondisi Tabung",
    description: "Tabung tidak berkarat, tidak penyok, dan tidak keropos",
    legacyKey: "kondisiTabung",
  },
  {
    key: "hose_nozzle" as const,
    label: "4. Selang & Nozzle",
    description: "Selang & nozzle terpasang rapi, tidak retak / rusak",
    legacyKey: "selangNozzle",
  },
  {
    key: "pin_seal" as const,
    label: "5. Pin & Segel",
    description: "Pin pengaman dan segel masih utuh pada tuas",
    legacyKey: "pinSegel",
  },
  {
    key: "pressure_gauge" as const,
    label: "6. Indikator Tekanan",
    description: "Jarum penunjuk tekanan berada pada zona hijau",
    legacyKey: "pressureGauge",
  },
  {
    key: "label_expired" as const,
    label: "7. Label & Kadaluarsa",
    description: "Instruksi terbaca jelas & tanggal kadaluarsa masih berlaku",
    legacyKey: "expiry",
  },
];

function createDefaultChecklistFromApar(
  apar: Apar,
): Record<string, CheckStatus> {
  return {
    placement: "SESUAI",
    visibility: "SESUAI",
    cylinder: "SESUAI",
    hose_nozzle: "SESUAI",
    pin_seal: "SESUAI",
    pressure_gauge: "SESUAI",
    label_expired: getExpiryCheckStatus(apar.expired),
  };
}

export function QuickInspectModal({
  isOpen,
  onClose,
  apar,
  capturedPhoto,
  onSave,
  loading = false,
}: QuickInspectModalProps) {
  const { notify } = useNotification();

  // AI analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isAparDetected, setIsAparDetected] = useState<boolean | null>(null);
  const [isAnalysisComplete, setIsAnalysisComplete] = useState(false);
  const [aparConfidence, setAparConfidence] = useState(0);
  const [photoValidationToken, setPhotoValidationToken] = useState("");
  const [photoToUpload, setPhotoToUpload] = useState("");
  const analysisStartedForPhoto = useRef<string | null>(null);

  const [initialChecks, setInitialChecks] = useState<
    Record<string, CheckStatus>
  >(() => createDefaultChecklistFromApar(apar));
  const [checksFinal, setChecksFinal] = useState<Record<string, CheckStatus>>(
    () => createDefaultChecklistFromApar(apar),
  );

  const [catatan, setCatatan] = useState("");
  const [isDetailExpanded, setIsDetailExpanded] = useState(true);

  // Sync checklist defaults whenever selected APAR changes
  useEffect(() => {
    const defaults = createDefaultChecklistFromApar(apar);
    setInitialChecks(defaults);
    setChecksFinal(defaults);
  }, [apar]);

  // Run AI analysis when photo is captured and modal opens
  const runAiAnalysis = useCallback(
    async (photoBase64: string) => {
      setIsAnalyzing(true);
      setAiError(null);
      setAparConfidence(0);
      setIsAparDetected(null);
      setIsAnalysisComplete(false);
      setPhotoValidationToken("");
      setPhotoToUpload("");

      try {
        const [optimizedPhoto, fastThumbnail] = await Promise.all([
          optimizeImageForVision(photoBase64),
          createFastAiThumbnail(photoBase64),
        ]);

        const res = await fetch("/api/ai/vision", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            image: optimizedPhoto,
            analysisImage: fastThumbnail,
          }),
        });

        const data = (await res.json()) as {
          success: boolean;
          error?: string;
          data?: AiVisionResult;
        };

        if (!res.ok || !data.success || !data.data) {
          throw new Error(
            data.error || "Analisis foto gagal. Silakan coba lagi.",
          );
        }

        setAparConfidence(data.data.confidence);
        if (!data.data.isApar) {
          setIsAparDetected(false);
          setAiError(
            "Foto tidak terdeteksi sebagai APAR. Sistem ini hanya dapat digunakan untuk inspeksi APAR. Silakan ambil foto APAR.",
          );
          setIsAnalysisComplete(true);
          return;
        }

        if (data.data.validationToken) {
          setIsAparDetected(true);
          setPhotoToUpload(optimizedPhoto);
          setPhotoValidationToken(data.data.validationToken);
          setIsAnalysisComplete(true);
        } else {
          throw new Error(
            "Deteksi APAR berhasil, tetapi bukti validasi foto tidak tersedia. Coba lagi.",
          );
        }
      } catch (error) {
        setIsAparDetected(null);
        setPhotoValidationToken("");
        setPhotoToUpload("");
        setAiError(
          error instanceof Error
            ? error.message
            : "Analisis foto gagal. Silakan coba lagi.",
        );
      } finally {
        setIsAnalyzing(false);
      }
    },
    [],
  );

  const startAiAnalysis = useEffectEvent((photo: string) => {
    void runAiAnalysis(photo);
  });

  useEffect(() => {
    if (
      !isOpen ||
      !capturedPhoto ||
      analysisStartedForPhoto.current === capturedPhoto
    ) {
      return;
    }
    analysisStartedForPhoto.current = capturedPhoto;
    startAiAnalysis(capturedPhoto);
  }, [isOpen, capturedPhoto]);

  // Checklist defaults are local business rules; staff owns the final values.
  const computedOverallStatus: OverallStatus = useMemo(() => {
    return calculateOverallStatus7(checksFinal);
  }, [checksFinal]);

  const computedKesimpulan: Kesimpulan = useMemo(() => {
    return overallStatusToKesimpulan(computedOverallStatus);
  }, [computedOverallStatus]);
  const hasUndetectedFinal = Object.values(checksFinal).some(
    (status) => status === "TIDAK DAPAT DIDETEKSI",
  );
  const isSaveDisabled =
    loading ||
    isAnalyzing ||
    isAparDetected !== true ||
    !isAnalysisComplete ||
    !photoValidationToken ||
    hasUndetectedFinal;

  // Handle staff changing status of an individual item
  const handleToggleItemStatus = (key: string, newStatus: CheckStatus) => {
    setChecksFinal((prev) => ({
      ...prev,
      [key]: newStatus,
    }));
  };

  // Convert checksFinal to legacy checklist format for backwards compatibility
  const buildLegacyChecklist = (): Record<string, string> => {
    return {
      terpasang: checksFinal.placement === "SESUAI" ? "Ya" : "Tidak",
      kondisiTabung: checksFinal.cylinder === "SESUAI" ? "Baik" : "Tidak Baik",
      selangNozzle:
        checksFinal.hose_nozzle === "SESUAI" ? "Baik" : "Tidak Baik",
      pinSegel: checksFinal.pin_seal === "SESUAI" ? "Utuh" : "Tidak Utuh",
      pressureGauge:
        checksFinal.pressure_gauge === "SESUAI"
          ? "Zona Hijau"
          : checksFinal.pressure_gauge === "TIDAK SESUAI"
            ? "Tidak Zona Hijau"
            : "Tidak Terbaca",
      labelInstruksi: checksFinal.label_expired === "SESUAI" ? "Ya" : "Tidak",
      expiry:
        checksFinal.label_expired === "SESUAI"
          ? "Berlaku"
          : checksFinal.label_expired === "TIDAK SESUAI"
            ? "Tidak Berlaku"
            : "Tidak Terbaca",
    };
  };

  const handleSubmit = async () => {
    if (
      isAparDetected !== true ||
      !isAnalysisComplete ||
      !photoValidationToken ||
      !photoToUpload ||
      hasUndetectedFinal
    ) {
      return;
    }
    // Validation
    if (!apar.noApar || !apar.lokasi || !apar.jenisApar || !apar.kapasitas) {
      notify("Data APAR belum lengkap.", "warning");
      return;
    }
    if (!capturedPhoto) {
      notify("Foto APAR wajib ada.", "warning");
      return;
    }

    const legacy = buildLegacyChecklist();
    const hasDanger = Object.values(checksFinal).some(
      (s) => s === "TIDAK SESUAI",
    );
    await onSave({
      isAparValidated: true,
      aparConfidence,
      photoValidationToken,
      photoToUpload,
      checksFinal,
      overallStatus: computedOverallStatus,
      kesimpulan: computedKesimpulan,
      catatan: catatan.trim(),
      tindakanPerbaikan: {
        perluPerbaikan: hasDanger,
        jenisKetidaksesuaian: hasDanger
          ? Object.entries(checksFinal)
              .filter(([, s]) => s === "TIDAK SESUAI")
              .map(([k]) => k)
              .join(", ")
          : undefined,
        keterangan: catatan.trim() || undefined,
      },
      checklist: legacy,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-card rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in slide-in-from-bottom-4 duration-200">
        {/* Modal Top Bar */}
        <div className="p-3.5 border-b border-border-light flex items-center justify-between bg-surface/90">
          <div className="flex items-center gap-3 min-w-0">
            {capturedPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={capturedPhoto}
                alt="Foto APAR"
                className="w-12 h-12 rounded-2xl object-cover border border-primary/40 shadow-xs flex-shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-primary-light text-primary flex items-center justify-center flex-shrink-0">
                <Flame className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-text text-base leading-tight truncate">
                  {apar.noApar}
                </span>
                <span className="text-[10.5px] bg-primary-light text-primary font-bold px-2 py-0.5 rounded-md flex-shrink-0">
                  {apar.jenisApar} • {apar.kapasitas}
                </span>
              </div>
              <p className="text-xs text-text-secondary flex items-center gap-1 mt-0.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                <span className="truncate">{apar.lokasi}</span>
                {apar.expired && (
                  <span className="text-[10px] text-text-muted ml-1 flex-shrink-0">
                    (Exp: {apar.expired})
                  </span>
                )}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface hover:bg-border flex items-center justify-center text-text-muted transition-colors flex-shrink-0 ml-2"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 scrollbar-hide">
          {/* AI Analysis Status Badge */}
          {isAnalyzing ? (
            <div className="rounded-2xl p-3 bg-primary-light/60 border border-primary/30 flex items-center gap-2.5">
              <div className="w-6 h-6 rounded-lg bg-primary text-white flex items-center justify-center flex-shrink-0 animate-pulse">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-bold text-primary block leading-tight">
                  Memvalidasi Objek APAR...
                </span>
                <span className="text-[10.5px] text-text-secondary">
                  Checklist terisi otomatis. Sedang memverifikasi foto tabung.
                </span>
              </div>
            </div>
          ) : isAparDetected === true ? (
            <div className="rounded-xl px-3 py-1.5 bg-success-light/80 border border-success/30 flex items-center gap-2 text-success">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span className="text-xs font-bold">
                Foto Terverifikasi APAR ({Math.round(aparConfidence * 100)}%)
              </span>
            </div>
          ) : aiError ? (
            <div className="rounded-2xl p-3.5 bg-danger-light/80 border border-danger/30 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-danger text-xs font-medium">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{aiError}</span>
              </div>
              {capturedPhoto && (
                <button
                  type="button"
                  onClick={() => runAiAnalysis(capturedPhoto)}
                  disabled={isAnalyzing}
                  className="px-2 py-1 bg-white border border-danger/30 rounded-lg text-[10.5px] font-bold text-danger hover:bg-danger-light transition-colors flex items-center gap-1 flex-shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className="w-3 h-3" />
                  Coba Lagi
                </button>
              )}
            </div>
          ) : null}

          {isAparDetected !== false && (
            <>
              {/* Automatic Verification Banner */}
              <div
                className={cn(
                  "rounded-2xl p-4 border transition-all duration-200",
                  computedOverallStatus === "LAYAK"
                    ? "bg-gradient-to-br from-success-light/80 to-emerald-50 border-success/30"
                    : computedOverallStatus === "TIDAK LAYAK"
                      ? "bg-gradient-to-br from-danger-light/80 to-rose-50 border-danger/30"
                      : "bg-gradient-to-br from-amber-50 to-orange-50 border-amber-300/80",
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={cn(
                        "w-9 h-9 rounded-xl flex items-center justify-center text-white flex-shrink-0",
                        computedOverallStatus === "LAYAK"
                          ? "bg-success shadow-sm shadow-success/40"
                          : computedOverallStatus === "TIDAK LAYAK"
                            ? "bg-danger shadow-sm shadow-danger/40"
                            : "bg-amber-500 shadow-sm shadow-amber-500/40",
                      )}
                    >
                      {computedOverallStatus === "LAYAK" ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : computedOverallStatus === "TIDAK LAYAK" ? (
                        <AlertTriangle className="w-5 h-5" />
                      ) : (
                        <HelpCircle className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-text-muted uppercase tracking-wider block">
                        Hasil Status Pemeriksaan
                      </span>
                      <h4
                        className={cn(
                          "text-lg font-black leading-tight",
                          computedOverallStatus === "LAYAK"
                            ? "text-success"
                            : computedOverallStatus === "TIDAK LAYAK"
                              ? "text-danger"
                              : "text-amber-700",
                        )}
                      >
                        {computedOverallStatus === "LAYAK"
                          ? "KONDISI LAYAK"
                          : computedOverallStatus === "TIDAK LAYAK"
                            ? "TIDAK LAYAK"
                            : "PERLU REVIEW"}
                      </h4>
                    </div>
                  </div>

                  <span
                    className={cn(
                      "text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0",
                      computedOverallStatus === "LAYAK"
                        ? "bg-success/20 text-success"
                        : computedOverallStatus === "TIDAK LAYAK"
                          ? "bg-danger/20 text-danger"
                          : "bg-amber-100 text-amber-800 border border-amber-300",
                    )}
                  >
                    {computedOverallStatus === "LAYAK"
                      ? "Otomatis Sesuai"
                      : computedOverallStatus === "TIDAK LAYAK"
                        ? "Ada Temuan Masalah"
                        : "Verifikasi Staff"}
                  </span>
                </div>

                <p className="text-[11px] text-text-secondary mt-1">
                  {computedOverallStatus === "LAYAK"
                    ? "Semua 7 parameter pemeriksaan dinilai SESUAI."
                    : computedOverallStatus === "TIDAK LAYAK"
                      ? "Ditemukan parameter yang TIDAK SESUAI. Perlu perbaikan atau penggantian."
                      : "Terdapat parameter yang perlu diverifikasi staff secara manual."}
                </p>
              </div>

              {/* 7 Checklist Parameters with Staff Review / Correction */}
              <div className="border border-border-light rounded-2xl overflow-hidden bg-card shadow-xs">
                <div className="p-3 bg-surface/60 border-b border-border-light flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4 text-primary" />
                    <span className="text-xs font-extrabold text-text uppercase tracking-wider">
                      Checklist Pemeriksaan APAR
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsDetailExpanded(!isDetailExpanded)}
                    className="text-text-muted hover:text-text p-1 rounded-lg"
                  >
                    {isDetailExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {isDetailExpanded && (
                  <div className="p-3 space-y-2.5 divide-y divide-border-light">
                    {SEVEN_INSPECTION_ITEMS.map((item) => {
                      const initialStatus =
                        initialChecks[item.key] || "TIDAK DAPAT DIDETEKSI";
                      const finalStatus =
                        checksFinal[item.key] || "TIDAK DAPAT DIDETEKSI";
                      const isModifiedByStaff = finalStatus !== initialStatus;

                      return (
                        <div
                          key={item.key}
                          className="pt-2.5 first:pt-0 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h5 className="text-xs font-bold text-text leading-tight">
                                {item.label}
                              </h5>
                              <p className="text-[10px] text-text-muted truncate">
                                {item.description}
                              </p>
                            </div>

                            {/* Initial checklist value */}
                            <div className="flex items-center gap-1 flex-shrink-0">
                              <span className="text-[9px] text-text-muted font-bold uppercase">
                                Awal:
                              </span>
                              <span
                                className={cn(
                                  "text-[10px] font-bold px-1.5 py-0.5 rounded-md",
                                  initialStatus === "SESUAI"
                                    ? "bg-success-light text-success"
                                    : initialStatus === "TIDAK SESUAI"
                                      ? "bg-danger-light text-danger"
                                      : "bg-amber-100 text-amber-700",
                                )}
                              >
                                {initialStatus === "SESUAI"
                                  ? "✓ Sesuai"
                                  : initialStatus === "TIDAK SESUAI"
                                    ? "✗ Tdk Sesuai"
                                    : "? Review"}
                              </span>
                            </div>
                          </div>

                          {/* Staff Correction Selector Buttons */}
                          <div className="flex items-center gap-1 pt-0.5">
                            <span className="text-[9.5px] font-bold text-text-secondary flex-shrink-0 mr-1">
                              Ubah jika perlu:
                            </span>
                            {(
                              [
                                "SESUAI",
                                "TIDAK SESUAI",
                                "TIDAK DAPAT DIDETEKSI",
                              ] as CheckStatus[]
                            ).map((st) => {
                              const isSelected = finalStatus === st;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    handleToggleItemStatus(item.key, st)
                                  }
                                  className={cn(
                                    "flex-1 py-1 px-1 rounded-lg text-[10px] font-bold transition-all border text-center",
                                    isSelected
                                      ? st === "SESUAI"
                                        ? "bg-success text-white border-success shadow-2xs"
                                        : st === "TIDAK SESUAI"
                                          ? "bg-danger text-white border-danger shadow-2xs"
                                          : "bg-amber-500 text-white border-amber-500 shadow-2xs"
                                      : "bg-surface text-text-secondary border-border hover:bg-border-light",
                                  )}
                                >
                                  {st === "SESUAI"
                                    ? "Sesuai"
                                    : st === "TIDAK SESUAI"
                                      ? "Tidak Sesuai"
                                      : "Review"}
                                </button>
                              );
                            })}
                          </div>

                          {isModifiedByStaff && (
                            <span className="text-[9.5px] text-primary font-semibold block">
                              * Dikoreksi manual oleh staff (Nilai awal:{" "}
                              {initialStatus})
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {hasUndetectedFinal && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-300 rounded-xl p-2.5">
                  Periksa manual setiap aspek berstatus Review sebelum
                  menyimpan.
                </p>
              )}

              {/* Optional Notes / Catatan Tambahan */}
              <div className="bg-surface rounded-2xl p-3 border border-border-light space-y-1.5">
                <label className="text-[10.5px] font-bold text-text-secondary uppercase tracking-wider block">
                  Catatan / Keterangan Tambahan:
                </label>
                <input
                  type="text"
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Tabung telah dibersihkan, pin telah dirapikan..."
                  className="w-full h-8 text-xs px-3 bg-card border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary text-text placeholder:text-text-muted"
                />
              </div>
            </>
          )}
        </div>

        {/* Modal Bottom Bar: 1-Click Confirmation */}
        <div className="p-3.5 border-t border-border-light bg-card safe-bottom flex gap-3 pt-4">
          <Button
            variant="outline"
            size="md"
            onClick={onClose}
            className="flex-1"
          >
            Batal
          </Button>
          <Button
            variant={
              computedOverallStatus === "LAYAK"
                ? "primary"
                : computedOverallStatus === "TIDAK LAYAK"
                  ? "danger"
                  : "primary"
            }
            size="md"
            loading={loading}
            disabled={isSaveDisabled}
            onClick={handleSubmit}
            className="flex-2 font-bold"
            icon={
              loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )
            }
          >
            {loading
              ? "Menyimpan..."
              : isAnalyzing
                ? "AI sedang menganalisis..."
                : isAparDetected === false
                  ? "Foto bukan APAR"
                  : isAparDetected !== true
                    ? "Analisis foto APAR"
                    : hasUndetectedFinal
                      ? "Lengkapi Pemeriksaan Manual"
                      : computedOverallStatus === "LAYAK"
                        ? "Konfirmasi Simpan (Layak)"
                        : computedOverallStatus === "TIDAK LAYAK"
                          ? "Simpan (Tidak Layak)"
                          : "Konfirmasi Simpan (Perlu Review)"}
          </Button>
        </div>
      </div>
    </div>
  );
}
