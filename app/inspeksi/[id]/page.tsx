'use client';

import { use, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { PageHeader } from '@/components/layout/PageHeader';
import { WizardProgress } from '@/components/inspeksi/WizardProgress';
import { PhotoCapture } from '@/components/inspeksi/PhotoCapture';
import { Checklist } from '@/components/inspeksi/Checklist';
import { TindakanPerbaikan } from '@/components/inspeksi/TindakanPerbaikan';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { KesimpulanBadge, StatusDot } from '@/components/ui/Badge';
import { getInspeksiSession, submitInspeksi, autoKesimpulan } from '@/hooks/useInspeksi';
import { WIZARD_STEPS, TOTAL_WIZARD_STEPS, FOTO_SLOTS, CHECKLIST_ITEMS } from '@/lib/constants';
import { getAnswerType, formatDate } from '@/lib/utils';
import type {
  InspeksiSession,
  FotoInspeksi,
  TindakanPerbaikanData,
} from '@/lib/types';
import {
  MapPin, Flame, Weight, Camera, ChevronLeft, ChevronRight,
  CheckCircle2, AlertCircle, Images, FileText,
} from 'lucide-react';

// ── Step components ────────────────────────────────────────────────────────────

function StepDataApar({ session }: { session: InspeksiSession }) {
  return (
    <div className="px-4 py-5 space-y-4">
      <div className="bg-primary rounded-2xl p-4 text-white">
        <p className="text-white/70 text-xs font-medium uppercase tracking-wide">Inspection ID</p>
        <p className="font-mono font-bold text-lg mt-1">{session.inspeksiId}</p>
      </div>

      <Card>
        <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-4">
          Data APAR
        </p>
        <div className="space-y-3">
          <InfoRow icon={<FileText className="w-4 h-4" />} label="No. APAR" value={session.noApar} />
          <InfoRow icon={<MapPin className="w-4 h-4" />} label="Lokasi" value={session.lokasi} />
          <InfoRow icon={<Flame className="w-4 h-4" />} label="Jenis" value={session.jenisApar} />
          <InfoRow icon={<Weight className="w-4 h-4" />} label="Kapasitas" value={session.kapasitas} />
          <InfoRow icon={<CheckCircle2 className="w-4 h-4" />} label="Tanggal" value={formatDate(session.tanggalInspeksi)} />
        </div>
      </Card>

      <div className="bg-primary-light border border-primary/20 rounded-xl px-4 py-3">
        <p className="text-xs text-primary font-medium">
          Pastikan data di atas sudah benar sebelum melanjutkan ke langkah berikutnya.
        </p>
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-primary flex-shrink-0">{icon}</span>
      <span className="text-text-muted text-sm w-20 flex-shrink-0">{label}</span>
      <span className="text-text font-semibold text-sm">{value}</span>
    </div>
  );
}

function StepFoto({
  fotos,
  onCapture,
  onRemove,
}: {
  fotos: FotoInspeksi[];
  onCapture: (f: FotoInspeksi) => void;
  onRemove: (slotId: string) => void;
}) {
  const captured = fotos.length;
  const required = FOTO_SLOTS.filter((s) => s.required).length;
  const requiredCaptured = fotos.filter((f) => FOTO_SLOTS.find((s) => s.id === f.slotId)?.required).length;

  return (
    <div className="px-4 py-5 space-y-4">
      {/* Progress */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-sm text-text-secondary">
          <Images className="w-4 h-4 text-primary" />
          <span>
            <span className="font-bold text-text">{captured}</span> / {FOTO_SLOTS.length} foto
          </span>
        </div>
        {requiredCaptured < required && (
          <span className="text-xs text-danger font-medium">
            ({required - requiredCaptured} wajib belum diambil)
          </span>
        )}
      </div>

      {/* Photo slots */}
      <div className="space-y-3">
        {FOTO_SLOTS.map((slot) => {
          const captured = fotos.find((f) => f.slotId === slot.id);
          return (
            <Card key={slot.id} padding="md">
              <PhotoCapture
                slot={slot}
                foto={captured}
                onCapture={onCapture}
                onRemove={() => onRemove(slot.id)}
              />
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-text-muted text-center">
        Foto wajib harus diambil sebelum melanjutkan
      </p>
    </div>
  );
}

function StepChecklist({
  answers,
  onChange,
}: {
  answers: Record<string, string>;
  onChange: (id: string, v: string) => void;
}) {
  const answered = Object.keys(answers).length;
  const total = CHECKLIST_ITEMS.length;

  return (
    <div className="px-4 py-5 space-y-4">
      <div className="flex items-center gap-2 text-sm text-text-secondary">
        <CheckCircle2 className="w-4 h-4 text-primary" />
        <span>
          <span className="font-bold text-text">{answered}</span> / {total} dijawab
        </span>
      </div>
      <Checklist answers={answers} onChange={onChange} />
    </div>
  );
}

function StepPerbaikan({
  data,
  onChange,
}: {
  data: TindakanPerbaikanData;
  onChange: (d: TindakanPerbaikanData) => void;
}) {
  return (
    <div className="px-4 py-5">
      <TindakanPerbaikan data={data} onChange={onChange} />
    </div>
  );
}

function StepKesimpulan({
  checklist,
  kesimpulan,
  onKesimpulan,
  tindakan,
}: {
  checklist: Record<string, string>;
  kesimpulan: 'Layak' | 'Tidak Layak';
  onKesimpulan: (k: 'Layak' | 'Tidak Layak') => void;
  tindakan: TindakanPerbaikanData;
}) {
  const autoSuggestion = autoKesimpulan(checklist);

  return (
    <div className="px-4 py-5 space-y-5">
      {/* Checklist summary */}
      <Card>
        <p className="text-xs font-semibold text-text-secondary uppercase tracking-wide mb-3">
          Ringkasan Checklist
        </p>
        <div className="space-y-2.5">
          {CHECKLIST_ITEMS.map((item) => {
            const answer = checklist[item.id];
            const type = getAnswerType(answer);
            return (
              <div key={item.id} className="flex items-center gap-3">
                <StatusDot type={type} className="flex-shrink-0" />
                <span className="flex-1 text-xs text-text truncate">{item.label}</span>
                <span className="text-xs font-medium text-text-secondary">{answer || '—'}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Perbaikan summary */}
      {tindakan.perluPerbaikan && (
        <div className="bg-danger-light border border-danger/20 rounded-2xl p-4">
          <p className="text-xs font-semibold text-danger uppercase tracking-wide mb-1">
            Tindakan Perbaikan
          </p>
          <p className="text-sm text-text font-medium">{tindakan.jenisKetidaksesuaian}</p>
          {tindakan.keterangan && (
            <p className="text-xs text-text-secondary mt-1">{tindakan.keterangan}</p>
          )}
        </div>
      )}

      {/* Auto suggestion */}
      <div className="bg-surface border border-border rounded-2xl p-4">
        <p className="text-xs text-text-muted mb-1">Saran sistem</p>
        <div className="flex items-center gap-2">
          <KesimpulanBadge kesimpulan={autoSuggestion} size="md" />
          <p className="text-xs text-text-muted">
            berdasarkan hasil checklist
          </p>
        </div>
      </div>

      {/* Kesimpulan picker */}
      <div>
        <p className="text-sm font-semibold text-text mb-3">
          Konfirmasi Kesimpulan Akhir
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onKesimpulan('Layak')}
            className={`h-16 rounded-2xl border-2 flex items-center justify-center text-sm font-bold transition-all duration-150 active:scale-[0.97] ${
              kesimpulan === 'Layak'
                ? 'bg-success text-white border-success shadow-md shadow-success/30'
                : 'bg-success-light text-success border-success/30 hover:bg-success/20'
            }`}
          >
            ✅ Layak
          </button>
          <button
            type="button"
            onClick={() => onKesimpulan('Tidak Layak')}
            className={`h-16 rounded-2xl border-2 flex items-center justify-center text-sm font-bold transition-all duration-150 active:scale-[0.97] ${
              kesimpulan === 'Tidak Layak'
                ? 'bg-danger text-white border-danger shadow-md shadow-danger/30'
                : 'bg-danger-light text-danger border-danger/30 hover:bg-danger/20'
            }`}
          >
            ❌ Tidak Layak
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function InspeksiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [session, setSession] = useState<InspeksiSession | null>(null);
  const [step, setStep] = useState(1);
  const [fotos, setFotos] = useState<FotoInspeksi[]>([]);
  const [checklist, setChecklist] = useState<Record<string, string>>({});
  const [tindakan, setTindakan] = useState<TindakanPerbaikanData>({ perluPerbaikan: false });
  const [kesimpulan, setKesimpulan] = useState<'Layak' | 'Tidak Layak'>('Layak');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // Load session from localStorage
  useEffect(() => {
    const s = getInspeksiSession(id);
    if (!s) {
      router.replace('/inspeksi');
      return;
    }
    setSession(s);
    setKesimpulan(autoKesimpulan({}));
  }, [id, router]);

  // Update kesimpulan when checklist changes
  useEffect(() => {
    setKesimpulan(autoKesimpulan(checklist));
  }, [checklist]);

  const handleCapture = useCallback((foto: FotoInspeksi) => {
    setFotos((prev) => {
      const filtered = prev.filter((f) => f.slotId !== foto.slotId);
      return [...filtered, foto];
    });
  }, []);

  const handleRemove = useCallback((slotId: string) => {
    setFotos((prev) => prev.filter((f) => f.slotId !== slotId));
  }, []);

  const handleChecklistChange = useCallback((itemId: string, value: string) => {
    setChecklist((prev) => ({ ...prev, [itemId]: value }));
  }, []);

  // Validation per step
  const canProceed = (): boolean => {
    if (step === 2) {
      // Check required photos
      const requiredSlots = FOTO_SLOTS.filter((s) => s.required).map((s) => s.id);
      return requiredSlots.every((slotId) => fotos.some((f) => f.slotId === slotId));
    }
    if (step === 3) {
      return Object.keys(checklist).length === CHECKLIST_ITEMS.length;
    }
    return true;
  };

  const handleNext = () => {
    if (step < TOTAL_WIZARD_STEPS) setStep((s) => s + 1);
  };

  const handleBack = () => {
    if (step > 1) setStep((s) => s - 1);
  };

  const handleSubmit = async () => {
    if (!session) return;
    setIsSubmitting(true);
    setSubmitError('');

    const result = await submitInspeksi({
      session,
      fotos,
      checklist,
      tindakanPerbaikan: tindakan,
      kesimpulan,
    });

    if (result.success) {
      router.push(`/inspeksi/${id}/hasil`);
    } else {
      setSubmitError(result.error || 'Gagal menyimpan inspeksi. Coba lagi.');
      setIsSubmitting(false);
    }
  };

  if (!session) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isFinalStep = step === TOTAL_WIZARD_STEPS;

  return (
    <div className="flex flex-col min-h-full pb-4">
      <PageHeader
        title={`Inspeksi ${session.noApar}`}
        subtitle={session.lokasi}
        showBack={step === 1}
        backHref="/inspeksi"
      />

      <WizardProgress
        currentStep={step}
        totalSteps={TOTAL_WIZARD_STEPS}
        steps={WIZARD_STEPS as unknown as { id: number; label: string; shortLabel: string }[]}
      />

      {/* Step content */}
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        {step === 1 && <StepDataApar session={session} />}
        {step === 2 && <StepFoto fotos={fotos} onCapture={handleCapture} onRemove={handleRemove} />}
        {step === 3 && <StepChecklist answers={checklist} onChange={handleChecklistChange} />}
        {step === 4 && <StepPerbaikan data={tindakan} onChange={setTindakan} />}
        {step === 5 && (
          <StepKesimpulan
            checklist={checklist}
            kesimpulan={kesimpulan}
            onKesimpulan={setKesimpulan}
            tindakan={tindakan}
          />
        )}
      </div>

      {/* Navigation */}
      <div className="px-4 py-4 bg-card/80 backdrop-blur-sm border-t border-border-light space-y-3">
        {submitError && (
          <div className="flex items-center gap-2 bg-danger-light text-danger text-sm rounded-xl px-3 py-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {!canProceed() && step === 2 && (
          <p className="text-xs text-danger text-center">
            Ambil semua foto yang wajib (🔴) terlebih dahulu
          </p>
        )}
        {!canProceed() && step === 3 && (
          <p className="text-xs text-warning text-center">
            Jawab semua {CHECKLIST_ITEMS.length} item checklist
          </p>
        )}

        <div className="flex gap-3">
          {step > 1 && (
            <Button
              variant="outline"
              size="lg"
              onClick={handleBack}
              icon={<ChevronLeft className="w-5 h-5" />}
              className="flex-1"
            >
              Kembali
            </Button>
          )}

          {isFinalStep ? (
            <Button
              size="lg"
              loading={isSubmitting}
              onClick={handleSubmit}
              className="flex-1"
              icon={<CheckCircle2 className="w-5 h-5" />}
            >
              Simpan Inspeksi
            </Button>
          ) : (
            <Button
              size="lg"
              onClick={handleNext}
              disabled={!canProceed()}
              fullWidth={step === 1}
              className="flex-1"
              icon={<ChevronRight className="w-5 h-5" />}
              iconPosition="right"
            >
              Lanjutkan
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
