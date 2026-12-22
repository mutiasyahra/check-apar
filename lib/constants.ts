import type { ChecklistItemDef, FotoSlot } from './types';

// ── Checklist Items ────────────────────────────────────────────────────────────
export const CHECKLIST_ITEMS: ChecklistItemDef[] = [
  {
    id: 'terpasang',
    label: 'Pemasangan',
    description:
      'APAR terpasang pada tempat yang telah ditentukan dan mudah terlihat.',
    options: [
      { value: 'Ya', label: 'Ya', type: 'ok' },
      { value: 'Tidak', label: 'Tidak', type: 'danger' },
    ],
  },
  {
    id: 'kondisiTabung',
    label: 'Kondisi Tabung',
    description:
      'Tabung APAR, selang, pin pengaman dan segel dalam kondisi baik.',
    options: [
      { value: 'Baik', label: 'Baik', type: 'ok' },
      { value: 'Tidak Baik', label: 'Tidak Baik', type: 'danger' },
    ],
  },
  {
    id: 'selangNozzle',
    label: 'Selang / Nozzle',
    description: 'Selang / nozzle dalam kondisi baik.',
    options: [
      { value: 'Baik', label: 'Baik', type: 'ok' },
      { value: 'Tidak Baik', label: 'Tidak Baik', type: 'danger' },
    ],
  },
  {
    id: 'pinSegel',
    label: 'Pin & Segel',
    description: 'Pin pengaman dan segel masih utuh.',
    options: [
      { value: 'Utuh', label: 'Utuh', type: 'ok' },
      { value: 'Tidak Utuh', label: 'Tidak Utuh', type: 'danger' },
    ],
  },
  {
    id: 'pressureGauge',
    label: 'Pressure Gauge',
    description: 'Tekanan APAR berada pada zona hijau.',
    options: [
      { value: 'Zona Hijau', label: 'Zona Hijau', type: 'ok' },
      { value: 'Tidak Zona Hijau', label: 'Tidak Zona Hijau', type: 'danger' },
      { value: 'Tidak Terbaca', label: 'Tidak Terbaca', type: 'warning' },
    ],
  },
  {
    id: 'labelInstruksi',
    label: 'Label & Tanggal',
    description:
      'Label instruksi dan tanggal kadaluarsa masih berlaku serta terbaca jelas.',
    options: [
      { value: 'Ya', label: 'Ya', type: 'ok' },
      { value: 'Tidak', label: 'Tidak', type: 'danger' },
    ],
  },
  {
    id: 'expiry',
    label: 'Kadaluarsa / Refill',
    description: 'Tanggal kadaluarsa / refill masih berlaku.',
    options: [
      { value: 'Berlaku', label: 'Berlaku', type: 'ok' },
      { value: 'Tidak Berlaku', label: 'Tidak Berlaku', type: 'danger' },
      { value: 'Tidak Terbaca', label: 'Tidak Terbaca', type: 'warning' },
    ],
  },
];

// ── Foto Slots ─────────────────────────────────────────────────────────────────
export const FOTO_SLOTS: FotoSlot[] = [
  { id: 'full-apar', label: 'Foto Keseluruhan APAR', icon: 'Camera', required: true },
  { id: 'pressure-gauge', label: 'Pressure Gauge', icon: 'Gauge', required: true },
  { id: 'pin-segel', label: 'Pin & Segel', icon: 'Shield', required: true },
  { id: 'hose-nozzle', label: 'Selang / Nozzle', icon: 'Plug', required: false },
  { id: 'label-expiry', label: 'Label & Tanggal Kadaluarsa', icon: 'Tag', required: true },
];

// ── Answer Classification ──────────────────────────────────────────────────────
export const DANGER_ANSWERS = [
  'Tidak',
  'Tidak Baik',
  'Tidak Utuh',
  'Tidak Zona Hijau',
  'Tidak Berlaku',
];

export const WARNING_ANSWERS = ['Tidak Terbaca'];

// ── Wizard Steps ───────────────────────────────────────────────────────────────
export const WIZARD_STEPS = [
  { id: 1, label: 'Data APAR', shortLabel: '01' },
  { id: 2, label: 'Foto', shortLabel: '02' },
  { id: 3, label: 'Checklist', shortLabel: '03' },
  { id: 4, label: 'Perbaikan', shortLabel: '04' },
  { id: 5, label: 'Hasil', shortLabel: '05' },
] as const;

export const TOTAL_WIZARD_STEPS = WIZARD_STEPS.length;

// ── LocalStorage Keys ──────────────────────────────────────────────────────────
export const SESSION_STORAGE_KEY = 'apar_inspeksi_sessions';
export const INSPEKSI_STORAGE_KEY = 'apar_inspeksi_records';
