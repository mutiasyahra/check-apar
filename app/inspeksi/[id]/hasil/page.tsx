'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  XCircle,
  MapPin,
  Flame,
  Calendar,
  Camera,
  RotateCcw,
  AlertTriangle,
  TableProperties,
  ChevronLeft,
} from 'lucide-react';
import { KesimpulanBadge, StatusDot } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CHECKLIST_ITEMS } from '@/lib/constants';
import { getAnswerType, formatDate, formatDateTime, getFromStorage, cn } from '@/lib/utils';
import { INSPEKSI_STORAGE_KEY } from '@/lib/constants';
import type { InspeksiRecord } from '@/lib/types';

export default function HasilInspeksiPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [record, setRecord] = useState<InspeksiRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      // Try localStorage first (mock/just submitted)
      const localRecords = getFromStorage<InspeksiRecord[]>(INSPEKSI_STORAGE_KEY, []);
      const localFound = localRecords.find((r) => r.inspeksiId === id);
      if (localFound) {
        setRecord(localFound);
        setLoading(false);
        return;
      }

      // Fallback: fetch from API
      try {
        const res = await fetch(`/api/inspeksi/${id}`);
        const data = await res.json();
        if (data.success) {
          setRecord(data.data);
        } else {
          setError('Inspeksi tidak ditemukan.');
        }
      } catch {
        setError('Gagal memuat data inspeksi.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-surface">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !record) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 px-4 bg-surface">
        <XCircle className="w-14 h-14 text-danger" />
        <p className="text-text text-center font-semibold text-sm">{error || 'Data tidak ditemukan'}</p>
        <Button onClick={() => router.push('/?tab=rekap')} variant="primary" size="sm">
          Lihat Data Rekap
        </Button>
      </div>
    );
  }

  const isLayak = record.kesimpulan === 'Layak' || record.overallStatus === 'LAYAK';
  const isReview = record.kesimpulan === 'Perlu Review' || record.overallStatus === 'PERLU REVIEW';

  return (
    <div className="flex flex-col min-h-full pb-20 bg-surface">
      {/* ── Header compact sesuai gaya baru ─────────────────────── */}
      <div className="sticky top-0 z-40 bg-card/90 backdrop-blur-md border-b border-border-light">
        <div className="flex items-center gap-3 px-3.5 h-12">
          <button
            type="button"
            onClick={() => router.push('/?tab=rekap')}
            className="flex items-center justify-center w-8 h-8 rounded-xl bg-surface hover:bg-border-light transition-colors -ml-1 flex-shrink-0 text-text"
            aria-label="Kembali ke Rekap"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-extrabold text-text leading-tight truncate">
              Hasil Inspeksi
            </p>
            <p className="text-[10.5px] text-text-muted truncate font-mono">{record.inspeksiId}</p>
          </div>
          <KesimpulanBadge kesimpulan={record.kesimpulan} size="sm" />
        </div>
      </div>

      {/* ── Hero Status Banner ────────────────────────────────────── */}
      <div
        className={cn(
          'px-4 py-5 flex items-center gap-3.5',
          isLayak
            ? 'bg-gradient-to-r from-success to-emerald-500'
            : isReview
            ? 'bg-gradient-to-r from-amber-500 to-orange-500'
            : 'bg-gradient-to-r from-danger to-rose-600',
        )}
      >
        <div className="w-12 h-12 rounded-2xl bg-white/25 flex items-center justify-center flex-shrink-0">
          {isLayak ? (
            <CheckCircle2 className="w-7 h-7 text-white" />
          ) : isReview ? (
            <AlertTriangle className="w-7 h-7 text-white" />
          ) : (
            <XCircle className="w-7 h-7 text-white" />
          )}
        </div>
        <div>
          <p className="text-white/75 text-[10.5px] font-medium uppercase tracking-wider">
            Kesimpulan Inspeksi
          </p>
          <h2 className="text-white text-xl font-extrabold tracking-tight leading-none mt-0.5">
            {(record.overallStatus || record.kesimpulan).toUpperCase()}
          </h2>
          <p className="text-white/80 text-xs mt-0.5">{record.noApar} · {record.lokasi}</p>
        </div>
      </div>

      <div className="px-3.5 pt-3 space-y-3">
        {/* ── Info APAR ──────────────────────────────────────────── */}
        <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
          <div className="px-3.5 pt-3 pb-2">
            <p className="text-[10px] font-bold text-primary uppercase tracking-wider mb-2.5">
              Data APAR
            </p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {[
                { label: 'No. APAR', value: record.noApar },
                { label: 'Jenis', value: record.jenisApar },
                { label: 'Kapasitas', value: record.kapasitas },
                { label: 'Expired', value: record.expired || '—' },
                { label: 'Lokasi', value: record.lokasi },
                { label: 'Tanggal', value: formatDate(record.tanggalInspeksi) },
                { label: 'Dicatat', value: formatDateTime(record.timestamp) },
              ].map(({ label, value }) => (
                <div key={label} className="min-w-0">
                  <p className="text-[9.5px] text-text-muted leading-none">{label}</p>
                  <p className="text-[11.5px] font-semibold text-text truncate mt-0.5">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Hasil 7 Parameter Pemeriksaan (AI & Final) ───────────── */}
        <div className="bg-card rounded-2xl border border-border shadow-xs">
          <div className="px-3.5 pt-3 pb-3">
            <p className="text-[10px] font-bold text-primary uppercase tracking-wider mb-2.5">
              Hasil 7 Parameter Pemeriksaan
            </p>
            {record.placement_final || record.checksFinal ? (
              <div className="space-y-2.5 divide-y divide-border-light">
                {[
                  { key: 'placement', label: '1. Pemasangan APAR', ai: record.placement_ai, final: record.placement_final || record.checksFinal?.placement },
                  { key: 'visibility', label: '2. Kemudahan Terlihat', ai: record.visibility_ai, final: record.visibility_final || record.checksFinal?.visibility },
                  { key: 'cylinder', label: '3. Kondisi Tabung', ai: record.cylinder_ai, final: record.cylinder_final || record.checksFinal?.cylinder },
                  { key: 'hose_nozzle', label: '4. Selang & Nozzle', ai: record.hose_nozzle_ai, final: record.hose_nozzle_final || record.checksFinal?.hose_nozzle },
                  { key: 'pin_seal', label: '5. Pin & Segel', ai: record.pin_seal_ai, final: record.pin_seal_final || record.checksFinal?.pin_seal },
                  { key: 'pressure_gauge', label: '6. Indikator Tekanan', ai: record.pressure_gauge_ai, final: record.pressure_gauge_final || record.checksFinal?.pressure_gauge },
                  { key: 'label_expired', label: '7. Label & Kadaluarsa', ai: record.label_expired_ai, final: record.label_expired_final || record.checksFinal?.label_expired },
                ].map((item) => {
                  const finalVal = item.final || 'TIDAK DAPAT DIDETEKSI';
                  const aiVal = item.ai || record.checksAi?.[item.key]?.status;

                  return (
                    <div key={item.key} className="pt-2 first:pt-0 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-text block truncate">{item.label}</span>
                        {aiVal && aiVal !== finalVal && (
                          <span className="text-[10px] text-text-muted">
                            AI: {aiVal} → Dikoreksi Staff
                          </span>
                        )}
                      </div>
                      <span
                        className={cn(
                          'text-[10.5px] font-bold px-2 py-0.5 rounded-lg flex-shrink-0',
                          finalVal === 'SESUAI'
                            ? 'bg-success-light text-success'
                            : finalVal === 'TIDAK SESUAI'
                            ? 'bg-danger-light text-danger'
                            : 'bg-amber-100 text-amber-700',
                        )}
                      >
                        {finalVal === 'SESUAI' ? '✓ Sesuai' : finalVal === 'TIDAK SESUAI' ? '✗ Tidak Sesuai' : '? Review'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {CHECKLIST_ITEMS.map((item) => {
                  const answer = record.checklist[item.id];
                  const type = getAnswerType(answer);
                  return (
                    <div key={item.id} className="flex items-center gap-2.5">
                      <StatusDot type={type} className="flex-shrink-0" />
                      <span className="flex-1 text-xs text-text truncate">{item.label}</span>
                      <span
                        className={cn(
                          'text-[11px] font-semibold flex-shrink-0',
                          type === 'ok'
                            ? 'text-success'
                            : type === 'danger'
                            ? 'text-danger'
                            : type === 'warning'
                            ? 'text-warning'
                            : 'text-text-muted',
                        )}
                      >
                        {answer || '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── Catatan Tambahan (if any) ─────────────────────────── */}
        {record.catatan && (
          <div className="bg-surface border border-border-light rounded-2xl p-3.5 space-y-1">
            <p className="text-[10px] font-bold text-text-secondary uppercase tracking-wider">
              Catatan Staff:
            </p>
            <p className="text-xs text-text italic">&ldquo;{record.catatan}&rdquo;</p>
          </div>
        )}

        {/* ── Tindakan Perbaikan (if any) ───────────────────────── */}
        {record.tindakanPerbaikan?.perluPerbaikan && (
          <div className="bg-danger-light border border-danger/20 rounded-2xl p-3.5 space-y-2">
            <p className="text-[10px] font-bold text-danger uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
              Tindakan Perbaikan Diperlukan
            </p>
            <div>
              <p className="text-[9.5px] text-danger/70">Jenis Ketidaksesuaian</p>
              <p className="text-xs font-semibold text-danger mt-0.5">
                {record.tindakanPerbaikan.jenisKetidaksesuaian}
              </p>
            </div>
            {record.tindakanPerbaikan.keterangan && (
              <div>
                <p className="text-[9.5px] text-danger/70">Keterangan</p>
                <p className="text-xs text-danger/90 mt-0.5">{record.tindakanPerbaikan.keterangan}</p>
              </div>
            )}
          </div>
        )}

        {/* ── Foto ─────────────────────────────────────────────── */}
        {record.foto.length > 0 && (
          <div className="bg-card rounded-2xl border border-border shadow-xs px-3.5 py-3">
            <div className="flex items-center gap-2">
              <Camera className="w-3.5 h-3.5 text-primary" />
              <p className="text-xs font-semibold text-text">
                {record.foto.length} foto tersimpan
              </p>
            </div>
            <p className="text-[10.5px] text-text-muted mt-0.5">
              Foto disimpan di Google Drive (aktif saat Google Apps Script terhubung)
            </p>
          </div>
        )}

        {/* ── Action Buttons ────────────────────────────────────── */}
        <div className="space-y-2.5 pt-1 pb-4">
          <Link href="/" className="block">
            <Button variant="primary" size="lg" fullWidth icon={<Camera className="w-4.5 h-4.5" />}>
              Kamera Inspeksi Baru
            </Button>
          </Link>
          <Link href="/?tab=rekap" className="block">
            <Button variant="outline" size="lg" fullWidth icon={<TableProperties className="w-4.5 h-4.5" />}>
              Lihat Data Rekap
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

