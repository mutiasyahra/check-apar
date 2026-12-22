"use client";

import { useState, useCallback } from "react";
import type {
  InspeksiRecord,
  InspeksiSession,
  FotoInspeksi,
  TindakanPerbaikanData,
  CheckStatus,
} from "@/lib/types";
import {
  generateInspeksiId,
  getTodayString,
  autoKesimpulan,
  getExpiryCheckStatus,
  getFromStorage,
  setToStorage,
} from "@/lib/utils";
import { SESSION_STORAGE_KEY, INSPEKSI_STORAGE_KEY } from "@/lib/constants";
import { optimizeImageForVision } from "@/lib/image-optimization";

// ── Session management ─────────────────────────────────────────────────────────

export function createInspeksiSession(params: {
  noApar: string;
  lokasi: string;
  jenisApar: string;
  kapasitas: string;
  expired?: string;
}): InspeksiSession {
  const today = getTodayString();
  // Count existing sessions for today to generate sequence
  const sessions = getFromStorage<Record<string, InspeksiSession>>(
    SESSION_STORAGE_KEY,
    {},
  );
  const todayCount = Object.values(sessions).filter((s) =>
    s.inspeksiId.includes(today.replace(/-/g, "")),
  ).length;

  const inspeksiId = generateInspeksiId(today, todayCount + 1);
  const session: InspeksiSession = {
    inspeksiId,
    noApar: params.noApar,
    lokasi: params.lokasi,
    jenisApar: params.jenisApar,
    kapasitas: params.kapasitas,
    expired: params.expired || "",
    tanggalInspeksi: today,
    startedAt: new Date().toISOString(),
  };

  sessions[inspeksiId] = session;
  setToStorage(SESSION_STORAGE_KEY, sessions);
  return session;
}

export function getInspeksiSession(inspeksiId: string): InspeksiSession | null {
  const sessions = getFromStorage<Record<string, InspeksiSession>>(
    SESSION_STORAGE_KEY,
    {},
  );
  return sessions[inspeksiId] || null;
}

// ── Save completed inspeksi ────────────────────────────────────────────────────

export async function submitInspeksi(params: {
  session: InspeksiSession;
  fotos: FotoInspeksi[];
  checklist: Record<string, string>;
  tindakanPerbaikan: TindakanPerbaikanData;
  kesimpulan: "Layak" | "Tidak Layak";
}): Promise<{ success: boolean; error?: string }> {
  const { session, fotos, checklist, tindakanPerbaikan } = params;

  try {
    const statusFromAnswer = (
      answer: string | undefined,
      passing: string[],
      failing: string[],
      fallback: CheckStatus,
    ): CheckStatus => {
      const normalized = answer?.trim().toLowerCase();
      if (normalized && passing.includes(normalized)) return "SESUAI";
      if (normalized && failing.includes(normalized)) return "TIDAK SESUAI";
      return fallback;
    };
    const masterExpiryStatus = getExpiryCheckStatus(
      session.expired,
      session.tanggalInspeksi,
    );
    const checksFinal: Record<string, CheckStatus> = {
      placement: statusFromAnswer(
        checklist.terpasang,
        ["ya"],
        ["tidak"],
        "SESUAI",
      ),
      visibility: statusFromAnswer(
        checklist.terpasang,
        ["ya"],
        ["tidak"],
        "SESUAI",
      ),
      cylinder: statusFromAnswer(
        checklist.kondisiTabung,
        ["baik"],
        ["tidak baik"],
        "SESUAI",
      ),
      hose_nozzle: statusFromAnswer(
        checklist.selangNozzle,
        ["baik"],
        ["tidak baik"],
        "SESUAI",
      ),
      pin_seal: statusFromAnswer(
        checklist.pinSegel,
        ["utuh"],
        ["tidak utuh"],
        "SESUAI",
      ),
      pressure_gauge: statusFromAnswer(
        checklist.pressureGauge,
        ["zona hijau"],
        ["tidak zona hijau"],
        "SESUAI",
      ),
      label_expired:
        masterExpiryStatus !== "TIDAK DAPAT DIDETEKSI"
          ? masterExpiryStatus
          : statusFromAnswer(
              checklist.expiry || checklist.labelInstruksi,
              ["berlaku", "ya"],
              ["tidak berlaku", "tidak"],
              "TIDAK DAPAT DIDETEKSI",
            ),
    };
    const finalStatuses = Object.values(checksFinal);
    const overallStatus = finalStatuses.includes("TIDAK SESUAI")
      ? "TIDAK LAYAK"
      : finalStatuses.includes("TIDAK DAPAT DIDETEKSI")
        ? "PERLU REVIEW"
        : "LAYAK";
    const finalKesimpulan =
      overallStatus === "LAYAK"
        ? "Layak"
        : overallStatus === "TIDAK LAYAK"
          ? "Tidak Layak"
          : "Perlu Review";

    const fullAparPhoto = fotos.find((foto) => foto.slotId === "full-apar");
    if (!fullAparPhoto?.preview) {
      throw new Error("Foto keseluruhan APAR wajib disertakan.");
    }

    const optimizedFullAparPhoto = await optimizeImageForVision(
      fullAparPhoto.preview,
    );
    const validationResponse = await fetch("/api/ai/vision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image: optimizedFullAparPhoto,
      }),
    });
    const validation = await validationResponse.json();
    if (
      !validationResponse.ok ||
      !validation.success ||
      validation.data?.isApar !== true ||
      !validation.data?.validationToken
    ) {
      throw new Error(
        validation.data?.message ||
          validation.error ||
          "Foto tidak terdeteksi sebagai APAR. Silakan ambil foto APAR yang akan diperiksa.",
      );
    }
    const photoValidationToken = validation.data.validationToken as string;

    const uploadedFotos: InspeksiRecord["foto"] = [];
    let photoUploadProof = "";
    for (const foto of fotos) {
      const slotName = foto.slotId.replace(/[^a-zA-Z0-9_-]/g, "_");
      const isFullAparPhoto = foto.slotId === "full-apar";
      const mimeType = isFullAparPhoto
        ? "image/jpeg"
        : foto.file?.type || "image/jpeg";
      const extension = mimeType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base64: isFullAparPhoto ? optimizedFullAparPhoto : foto.preview,
          fileName: `${session.noApar}_${session.inspeksiId}_${slotName}.${extension}`,
          mimeType,
          noApar: session.noApar,
          inspeksiId: session.inspeksiId,
          ...(foto.slotId === "full-apar" && {
            photoValidationToken,
            requiresAparValidation: true,
          }),
        }),
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.success) {
        throw new Error(
          uploadData.error || `Gagal mengunggah foto ${foto.label}`,
        );
      }

      uploadedFotos.push({
        slotId: foto.slotId,
        label: foto.label,
        url: uploadData.data?.url || "",
      });
      if (foto.slotId === "full-apar") {
        photoUploadProof = uploadData.data?.photoUploadProof || "";
        if (!photoUploadProof) {
          throw new Error(
            "Bukti validasi foto tidak tersedia. Silakan unggah ulang.",
          );
        }
      }
    }

    const record: InspeksiRecord = {
      inspeksiId: session.inspeksiId,
      noApar: session.noApar,
      lokasi: session.lokasi,
      jenisApar: session.jenisApar,
      kapasitas: session.kapasitas,
      expired: session.expired || "",
      tanggalInspeksi: session.tanggalInspeksi,
      fotoUrl:
        uploadedFotos.find((foto) => foto.slotId === "full-apar")?.url || "",
      checklist,
      checksFinal,
      foto: uploadedFotos,
      tindakanPerbaikan,
      kesimpulan: finalKesimpulan,
      overallStatus,
      timestamp: new Date().toISOString(),
    };

    const res = await fetch("/api/inspeksi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isAparValidated: true,
        photoUploadProof,
        Inspection_ID: session.inspeksiId,
        Tanggal_Inspeksi: session.tanggalInspeksi,
        No_APAR: session.noApar,
        Lokasi: session.lokasi,
        Jenis_APAR: session.jenisApar,
        Kapasitas: session.kapasitas,
        Expired: session.expired || "",
        Foto_URL: record.fotoUrl,
        placement_final: checksFinal.placement,
        visibility_final: checksFinal.visibility,
        cylinder_final: checksFinal.cylinder,
        hose_nozzle_final: checksFinal.hose_nozzle,
        pin_seal_final: checksFinal.pin_seal,
        pressure_gauge_final: checksFinal.pressure_gauge,
        label_expired_final: checksFinal.label_expired,
        Overall_Status: overallStatus,
        Catatan: tindakanPerbaikan.keterangan || "",
        Timestamp: record.timestamp,
      }),
    });

    const data = await res.json();
    if (!data.success)
      throw new Error(data.error || "Gagal menyimpan inspeksi");

    const records = getFromStorage<InspeksiRecord[]>(INSPEKSI_STORAGE_KEY, []);
    records.unshift(record);
    setToStorage(INSPEKSI_STORAGE_KEY, records);

    return { success: true };
  } catch (err) {
    return { success: false, error: String(err) };
  }
}

// ── Hook for reading inspeksi records ─────────────────────────────────────────

export function useInspeksiRecords() {
  const [records, setRecords] = useState<InspeksiRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/inspeksi");
      const data = await res.json();
      if (data.success) {
        // Merge with localStorage records for mock mode
        const localRecords = getFromStorage<InspeksiRecord[]>(
          INSPEKSI_STORAGE_KEY,
          [],
        );
        const merged = [...localRecords, ...(data.data || [])];
        // Deduplicate by inspeksiId
        const seen = new Set<string>();
        const deduped = merged.filter((r) => {
          if (seen.has(r.inspeksiId)) return false;
          seen.add(r.inspeksiId);
          return true;
        });
        setRecords(deduped);
      }
    } catch {
      setError("Gagal memuat riwayat inspeksi.");
    } finally {
      setLoading(false);
    }
  }, []);

  return { records, loading, error, refetch: fetch_ };
}

// ── Auto kesimpulan ────────────────────────────────────────────────────────────
export { autoKesimpulan };
