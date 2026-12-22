'use client';

import { useState, useRef, useEffect } from 'react';
import { X, Plus, Flame, MapPin, Weight, Calendar, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Apar, JenisApar, KapasitasApar } from '@/lib/types';

interface AddAparModalProps {
  isOpen: boolean;
  onClose: () => void;
  jenisList: JenisApar[];
  kapasitasList: KapasitasApar[];
  /** Called when user saves. Returns error string or null on success */
  onSave: (data: Omit<Apar, 'status'>) => Promise<{ success: boolean; error?: string }>;
  /** Called when user types a new jenis to add to master */
  onAddJenis: (jenis: string) => Promise<{ success: boolean; data?: JenisApar; error?: string }>;
  /** Called when user types a new kapasitas to add to master */
  onAddKapasitas: (raw: string) => Promise<{ success: boolean; data?: KapasitasApar; error?: string }>;
}

export function AddAparModal({
  isOpen,
  onClose,
  jenisList,
  kapasitasList,
  onSave,
  onAddJenis,
  onAddKapasitas,
}: AddAparModalProps) {
  const [noApar, setNoApar] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [jenisApar, setJenisApar] = useState('');
  const [kapasitas, setKapasitas] = useState('');
  const [expired, setExpired] = useState('');

  // "ketik lain" states
  const [isKetikJenis, setIsKetikJenis] = useState(false);
  const [jenisCustom, setJenisCustom] = useState('');
  const [isKetikKapasitas, setIsKetikKapasitas] = useState(false);
  const [kapasitasCustom, setKapasitasCustom] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const noAparRef = useRef<HTMLInputElement>(null);

  // Reset state when modal opens
  useEffect(() => {
    if (isOpen) {
      setNoApar('');
      setLokasi('');
      setJenisApar(jenisList[0]?.jenis || '');
      setKapasitas('');
      setExpired('');
      setIsKetikJenis(false);
      setJenisCustom('');
      setIsKetikKapasitas(false);
      setKapasitasCustom('');
      setError(null);
      setSuccess(false);
      setTimeout(() => noAparRef.current?.focus(), 100);
    }
  }, [isOpen, jenisList]);

  const handleJenisChange = (val: string) => {
    if (val === '__ketik__') {
      setIsKetikJenis(true);
      setJenisApar('');
      setJenisCustom('');
    } else {
      setIsKetikJenis(false);
      setJenisApar(val);
    }
  };

  const handleKapasitasChange = (val: string) => {
    if (val === '__ketik__') {
      setIsKetikKapasitas(true);
      setKapasitas('');
      setKapasitasCustom('');
    } else {
      setIsKetikKapasitas(false);
      setKapasitas(val);
    }
  };

  const handleSave = async () => {
    setError(null);

    // Resolve jenis final
    const finalJenis = isKetikJenis ? jenisCustom.trim() : jenisApar;
    // Resolve kapasitas final
    const finalKapasitas = isKetikKapasitas ? kapasitasCustom.trim() : kapasitas;

    // Validasi
    if (!noApar.trim()) return setError('No APAR wajib diisi');
    if (!lokasi.trim()) return setError('Lokasi wajib diisi');
    if (!finalJenis) return setError('Jenis APAR wajib diisi');
    if (!finalKapasitas) return setError('Kapasitas wajib diisi');

    setSaving(true);
    try {
      // Jika jenis baru, tambahkan ke master terlebih dahulu
      let resolvedJenis = finalJenis;
      if (isKetikJenis && jenisCustom.trim()) {
        const jenisRes = await onAddJenis(jenisCustom.trim());
        if (!jenisRes.success) {
          setError(jenisRes.error || 'Gagal menambahkan jenis APAR baru');
          setSaving(false);
          return;
        }
        resolvedJenis = jenisRes.data?.jenis || jenisCustom.trim();
      }

      // Jika kapasitas baru, tambahkan ke master terlebih dahulu
      let resolvedKapasitas = finalKapasitas;
      if (isKetikKapasitas && kapasitasCustom.trim()) {
        const kapRes = await onAddKapasitas(kapasitasCustom.trim());
        if (!kapRes.success) {
          setError(kapRes.error || 'Format kapasitas tidak valid (contoh: 6 atau 6 kg)');
          setSaving(false);
          return;
        }
        resolvedKapasitas = `${kapRes.data?.kapasitas} ${kapRes.data?.satuan}`;
      }

      // Simpan APAR
      const result = await onSave({
        noApar: noApar.trim().toUpperCase(),
        lokasi: lokasi.trim(),
        jenisApar: resolvedJenis,
        kapasitas: resolvedKapasitas,
        expired: expired.trim(),
      });

      if (!result.success) {
        setError(result.error || 'Gagal menyimpan APAR');
        setSaving(false);
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        onClose();
        setSuccess(false);
      }, 1000);
    } catch {
      setError('Terjadi kesalahan. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-sm bg-card rounded-t-3xl sm:rounded-3xl shadow-2xl border border-border overflow-hidden animate-in slide-in-from-bottom-4 duration-150">
        {/* Header */}
        <div className="p-3.5 bg-surface border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-xl bg-primary-light flex items-center justify-center">
              <Plus className="w-3.5 h-3.5 text-primary" />
            </div>
            <span className="text-xs font-black text-text uppercase tracking-wider">
              Tambah APAR Baru
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-card hover:bg-border-light flex items-center justify-center text-text-muted hover:text-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <div className="p-3.5 space-y-3 max-h-[75vh] overflow-y-auto">
          {/* No APAR */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
              No APAR <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <Flame className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-primary" />
              <input
                ref={noAparRef}
                type="text"
                value={noApar}
                onChange={(e) => setNoApar(e.target.value.toUpperCase())}
                placeholder="Contoh: APAR-83"
                className="w-full h-9 pl-8 pr-3 text-xs bg-surface border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-text placeholder:text-text-muted"
              />
            </div>
          </div>

          {/* Lokasi */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
              Lokasi <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-primary" />
              <input
                type="text"
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                placeholder="Contoh: Boiler Room"
                className="w-full h-9 pl-8 pr-3 text-xs bg-surface border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-text placeholder:text-text-muted"
              />
            </div>
          </div>

          {/* Jenis APAR */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider">
              Jenis APAR <span className="text-danger">*</span>
            </label>
            {isKetikJenis ? (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={jenisCustom}
                  onChange={(e) => setJenisCustom(e.target.value)}
                  placeholder="Ketik jenis APAR baru..."
                  autoFocus
                  className="w-full h-9 px-3 text-xs bg-surface border border-primary/50 rounded-xl focus:outline-none focus:ring-1 focus:ring-primary text-text placeholder:text-text-muted"
                />
                <button
                  type="button"
                  onClick={() => { setIsKetikJenis(false); setJenisApar(jenisList[0]?.jenis || ''); }}
                  className="text-[10.5px] text-text-muted hover:text-text"
                >
                  ← Kembali ke daftar
                </button>
              </div>
            ) : (
              <select
                value={jenisApar}
                onChange={(e) => handleJenisChange(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-surface border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary text-text"
              >
                {jenisList.map((j) => (
                  <option key={j.id} value={j.jenis}>{j.jenis}</option>
                ))}
                <option value="__ketik__">+ Ketik jenis lain</option>
              </select>
            )}
          </div>

          {/* Kapasitas */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1">
              <Weight className="w-3 h-3" />
              Kapasitas <span className="text-danger">*</span>
            </label>
            {isKetikKapasitas ? (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={kapasitasCustom}
                  onChange={(e) => setKapasitasCustom(e.target.value)}
                  placeholder="Contoh: 6 atau 6 kg"
                  autoFocus
                  className="w-full h-9 px-3 text-xs bg-surface border border-primary/50 rounded-xl focus:outline-none focus:ring-1 focus:ring-primary text-text placeholder:text-text-muted"
                />
                <button
                  type="button"
                  onClick={() => { setIsKetikKapasitas(false); setKapasitas(''); }}
                  className="text-[10.5px] text-text-muted hover:text-text"
                >
                  ← Kembali ke daftar
                </button>
              </div>
            ) : (
              <select
                value={kapasitas}
                onChange={(e) => handleKapasitasChange(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-surface border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary text-text"
              >
                <option value="">-- Pilih kapasitas --</option>
                {kapasitasList.map((k) => (
                  <option key={k.id} value={`${k.kapasitas} ${k.satuan}`}>
                    {k.kapasitas} {k.satuan}
                  </option>
                ))}
                <option value="__ketik__">+ Ketik kapasitas lain</option>
              </select>
            )}
          </div>

          {/* Expired (opsional) */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-text-secondary uppercase tracking-wider flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              Expired <span className="text-text-muted font-normal">(opsional)</span>
            </label>
            <input
              type="text"
              value={expired}
              onChange={(e) => setExpired(e.target.value)}
              placeholder="Contoh: 10/05/2027"
              className="w-full h-9 px-3 text-xs bg-surface border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary text-text placeholder:text-text-muted"
            />
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 bg-danger-light/60 border border-danger/30 rounded-xl p-2.5">
              <AlertCircle className="w-3.5 h-3.5 text-danger flex-shrink-0 mt-0.5" />
              <p className="text-[11px] text-danger font-medium">{error}</p>
            </div>
          )}

          {/* Save button */}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || success}
            className={cn(
              'w-full h-10 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all',
              success
                ? 'bg-success text-white'
                : 'bg-primary hover:bg-primary-dark text-white active:scale-95',
              (saving || success) && 'opacity-80 cursor-not-allowed',
            )}
          >
            {success ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                APAR Tersimpan!
              </>
            ) : saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                Simpan APAR Baru
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
