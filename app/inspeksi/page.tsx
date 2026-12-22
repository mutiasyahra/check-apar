"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { Navbar } from "@/components/layout/Navbar";
import { AparSelector } from "@/components/apar/AparSelector";
import { AparInfo } from "@/components/apar/AparInfo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useNotification } from "@/components/ui/NotificationProvider";
import { useApar } from "@/hooks/useApar";
import { createInspeksiSession } from "@/hooks/useInspeksi";
import { getTodayString, formatDate } from "@/lib/utils";
import type { Apar } from "@/lib/types";
import { Calendar, ClipboardList, AlertCircle } from "lucide-react";

export default function InspeksiPage() {
  const { notify } = useNotification();
  const router = useRouter();
  const { aparList, jenisList, kapasitasList, loading, error } = useApar();

  const [selectedNoApar, setSelectedNoApar] = useState("");
  const [lokasi, setLokasi] = useState("");
  const [jenisApar, setJenisApar] = useState("");
  const [kapasitas, setKapasitas] = useState("");
  const [isStarting, setIsStarting] = useState(false);

  // Auto-fill when APAR selected
  const handleSelectApar = (apar: Apar) => {
    setSelectedNoApar(apar.noApar);
    if (apar.noApar) {
      setLokasi(apar.lokasi);
      setJenisApar(apar.jenisApar);
      setKapasitas(apar.kapasitas);
    } else {
      setLokasi("");
      setJenisApar("");
      setKapasitas("");
    }
  };

  const isReady = selectedNoApar && lokasi && jenisApar && kapasitas;

  const handleStart = () => {
    if (!isReady) return;
    setIsStarting(true);
    try {
      const session = createInspeksiSession({
        noApar: selectedNoApar,
        lokasi,
        jenisApar,
        kapasitas,
        expired:
          aparList.find((apar) => apar.noApar === selectedNoApar)?.expired ||
          "",
      });
      router.push(`/inspeksi/${session.inspeksiId}`);
    } catch {
      setIsStarting(false);
      notify("Gagal membuat sesi inspeksi. Coba lagi.", "error");
    }
  };

  return (
    <div className="flex flex-col min-h-full pb-24">
      <PageHeader
        title="Mulai Inspeksi"
        subtitle="Pilih APAR yang akan diperiksa"
      />

      <div className="flex-1 px-4 py-5 space-y-5">
        {/* Date info */}
        <div className="flex items-center gap-2 text-sm text-text-secondary">
          <Calendar className="w-4 h-4 text-primary" />
          <span>Tanggal Inspeksi: </span>
          <span className="font-semibold text-text">
            {formatDate(getTodayString())}
          </span>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 bg-danger-light text-danger text-sm rounded-xl px-4 py-3">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Step 1: Pilih APAR */}
        <Card>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-6 h-6 rounded-lg bg-primary-light flex items-center justify-center">
              <span className="text-xs font-bold text-primary">1</span>
            </div>
            <h2 className="text-sm font-bold text-text">Pilih No. APAR</h2>
          </div>
          <AparSelector
            aparList={aparList}
            selectedNoApar={selectedNoApar}
            onSelect={handleSelectApar}
            loading={loading}
          />
        </Card>

        {/* Step 2: Info APAR — appears after selection */}
        {selectedNoApar && (
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-lg bg-primary-light flex items-center justify-center">
                <span className="text-xs font-bold text-primary">2</span>
              </div>
              <div>
                <h2 className="text-sm font-bold text-text">Data APAR</h2>
                <p className="text-xs text-text-muted">
                  Data otomatis — bisa diedit jika diperlukan
                </p>
              </div>
            </div>
            <AparInfo
              lokasi={lokasi}
              jenisApar={jenisApar}
              kapasitas={kapasitas}
              jenisList={jenisList}
              kapasitasList={kapasitasList}
              onLokasiChange={setLokasi}
              onJenisChange={setJenisApar}
              onKapasitasChange={setKapasitas}
            />
          </Card>
        )}

        {/* Info box */}
        {selectedNoApar && (
          <div className="bg-primary-light border border-primary/20 rounded-xl px-4 py-3 flex items-start gap-2">
            <ClipboardList className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-primary">
                Siap memulai inspeksi?
              </p>
              <p className="text-xs text-text-secondary mt-0.5">
                Pastikan data APAR sudah benar sebelum melanjutkan. Data yang
                sudah tersimpan tidak dapat diubah.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Sticky start button */}
      <div className="sticky bottom-20 px-4 pb-4 bg-gradient-to-t from-surface via-surface/90 to-transparent pt-4">
        <Button
          size="lg"
          fullWidth
          disabled={!isReady}
          loading={isStarting}
          onClick={handleStart}
          icon={<ClipboardList className="w-5 h-5" />}
        >
          Mulai Inspeksi
        </Button>
      </div>

      <Navbar />
    </div>
  );
}
