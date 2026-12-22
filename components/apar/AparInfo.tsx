'use client';

import { useState } from 'react';
import { MapPin, Flame, Weight, Pencil, Check, X } from 'lucide-react';
import type { JenisApar, KapasitasApar } from '@/lib/types';
import { cn } from '@/lib/utils';

interface AparInfoProps {
  lokasi: string;
  jenisApar: string;
  kapasitas: string;
  jenisList: JenisApar[];
  kapasitasList: KapasitasApar[];
  onLokasiChange: (v: string) => void;
  onJenisChange: (v: string) => void;
  onKapasitasChange: (v: string) => void;
}

interface EditableFieldProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  onSave: (v: string) => void;
  renderEditor: (value: string, onChange: (v: string) => void) => React.ReactNode;
}

function EditableField({ label, value, icon, onSave, renderEditor }: EditableFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  const handleEdit = () => {
    setDraft(value);
    setEditing(true);
  };
  const handleSave = () => {
    onSave(draft);
    setEditing(false);
  };
  const handleCancel = () => {
    setDraft(value);
    setEditing(false);
  };

  return (
    <div className="flex items-start gap-3">
      <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-primary-light flex items-center justify-center text-primary mt-0.5">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-text-muted font-medium uppercase tracking-wide mb-0.5">
          {label}
        </p>
        {editing ? (
          <div className="flex items-center gap-2">
            <div className="flex-1">{renderEditor(draft, setDraft)}</div>
            <button
              onClick={handleSave}
              className="flex-shrink-0 w-8 h-8 rounded-lg bg-success flex items-center justify-center text-white hover:bg-green-600 transition-colors"
            >
              <Check className="w-4 h-4" />
            </button>
            <button
              onClick={handleCancel}
              className="flex-shrink-0 w-8 h-8 rounded-lg bg-surface border border-border flex items-center justify-center text-text-muted hover:bg-border-light transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-text truncate">{value || '—'}</span>
            <button
              onClick={handleEdit}
              className="flex-shrink-0 flex items-center gap-1 text-xs text-primary hover:text-primary-dark transition-colors px-2 py-0.5 rounded-lg hover:bg-primary-light"
            >
              <Pencil className="w-3 h-3" />
              Edit
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function AparInfo({
  lokasi,
  jenisApar,
  kapasitas,
  jenisList,
  kapasitasList,
  onLokasiChange,
  onJenisChange,
  onKapasitasChange,
}: AparInfoProps) {
  return (
    <div className="space-y-4">
      {/* Lokasi */}
      <EditableField
        label="Lokasi"
        value={lokasi}
        icon={<MapPin className="w-4 h-4" />}
        onSave={onLokasiChange}
        renderEditor={(val, onChange) => (
          <input
            type="text"
            value={val}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white text-text"
            autoFocus
          />
        )}
      />

      {/* Jenis APAR */}
      <EditableField
        label="Jenis APAR"
        value={jenisApar}
        icon={<Flame className="w-4 h-4" />}
        onSave={onJenisChange}
        renderEditor={(val, onChange) => (
          <select
            value={val}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white text-text appearance-none"
            autoFocus
          >
            {jenisList.map((j) => (
              <option key={j.id} value={j.jenis}>
                {j.jenis}
              </option>
            ))}
          </select>
        )}
      />

      {/* Kapasitas */}
      <EditableField
        label="Kapasitas"
        value={kapasitas}
        icon={<Weight className="w-4 h-4" />}
        onSave={onKapasitasChange}
        renderEditor={(val, onChange) => (
          <select
            value={val}
            onChange={(e) => onChange(e.target.value)}
            className="w-full h-9 px-3 text-sm border border-primary rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white text-text appearance-none"
            autoFocus
          >
            {kapasitasList.map((k) => (
              <option key={k.id} value={`${k.kapasitas} ${k.satuan}`}>
                {k.kapasitas} {k.satuan}
              </option>
            ))}
          </select>
        )}
      />
    </div>
  );
}
