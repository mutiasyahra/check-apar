'use client';

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import type { TindakanPerbaikanData } from '@/lib/types';
import { cn } from '@/lib/utils';

interface TindakanPerbaikanProps {
  data: TindakanPerbaikanData;
  onChange: (data: TindakanPerbaikanData) => void;
}

export function TindakanPerbaikan({ data, onChange }: TindakanPerbaikanProps) {
  const [expanded, setExpanded] = useState(data.perluPerbaikan);

  const handleToggle = (perlu: boolean) => {
    setExpanded(perlu);
    onChange({
      perluPerbaikan: perlu,
      jenisKetidaksesuaian: perlu ? data.jenisKetidaksesuaian : undefined,
      keterangan: perlu ? data.keterangan : undefined,
    });
  };

  return (
    <div className="space-y-4">
      {/* Question */}
      <div className="bg-card rounded-2xl p-4 shadow-sm shadow-text/5">
        <p className="text-sm font-semibold text-text mb-3">
          Apakah diperlukan tindakan perbaikan?
        </p>
        <div className="flex gap-3">
          {/* Tidak */}
          <button
            type="button"
            onClick={() => handleToggle(false)}
            className={cn(
              'flex-1 h-12 rounded-xl border-2 flex items-center justify-center gap-2 text-sm font-semibold transition-all duration-150 active:scale-[0.97]',
              !data.perluPerbaikan
                ? 'bg-success text-white border-success shadow-sm shadow-success/30'
                : 'bg-success-light text-success border-success/30 hover:bg-success/20',
            )}
          >
            <CheckCircle2 className="w-4 h-4" />
            Tidak
          </button>
          {/* Ya */}
          <button
            type="button"
            onClick={() => handleToggle(true)}
            className={cn(
              'flex-1 h-12 rounded-xl border-2 flex items-center justify-center gap-2 text-sm font-semibold transition-all duration-150 active:scale-[0.97]',
              data.perluPerbaikan
                ? 'bg-danger text-white border-danger shadow-sm shadow-danger/30'
                : 'bg-danger-light text-danger border-danger/30 hover:bg-danger/20',
            )}
          >
            <AlertTriangle className="w-4 h-4" />
            Ya
          </button>
        </div>
      </div>

      {/* Perbaikan form — only when Ya */}
      {data.perluPerbaikan && (
        <div className="bg-danger-light/50 border border-danger/20 rounded-2xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2 text-danger">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <p className="text-sm font-semibold">Detail Tindakan Perbaikan</p>
          </div>

          {/* Jenis Ketidaksesuaian */}
          <div>
            <label className="text-xs font-medium text-text-secondary uppercase tracking-wide block mb-1.5">
              Jenis Ketidaksesuaian
            </label>
            <input
              type="text"
              value={data.jenisKetidaksesuaian || ''}
              onChange={(e) =>
                onChange({ ...data, jenisKetidaksesuaian: e.target.value })
              }
              placeholder="Contoh: Pressure gauge tidak pada zona hijau"
              className="w-full h-11 px-4 bg-white border border-border rounded-xl text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-danger/30 focus:border-danger"
            />
          </div>

          {/* Keterangan / Tindakan */}
          <div>
            <label className="text-xs font-medium text-text-secondary uppercase tracking-wide block mb-1.5">
              Keterangan / Tindakan Perbaikan
            </label>
            <textarea
              value={data.keterangan || ''}
              onChange={(e) => onChange({ ...data, keterangan: e.target.value })}
              placeholder="Jelaskan tindakan yang perlu dilakukan..."
              rows={3}
              className="w-full px-4 py-3 bg-white border border-border rounded-xl text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-danger/30 focus:border-danger resize-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}
