import type { Apar, JenisApar, KapasitasApar, InspeksiRecord, DashboardStats } from './types';

// ── Master APAR ────────────────────────────────────────────────────────────────
// Data simulasi berurutan (APAR-01 s/d APAR-07) untuk mode demo / portofolio
export const MOCK_APAR: Apar[] = [
  { noApar: 'APAR-01', lokasi: 'Pos 1 (Gerbang Utama)', jenisApar: 'Liquid Gas', kapasitas: '2 kg', status: 'Aktif', expired: '10/05/2027' },
  { noApar: 'APAR-02', lokasi: 'Pos 2 (Area Parkir)', jenisApar: 'Liquid Gas', kapasitas: '4.5 kg', status: 'Aktif', expired: '15/08/2027' },
  { noApar: 'APAR-03', lokasi: 'Pos 3 (Lobby)', jenisApar: 'Liquid Gas', kapasitas: '2.5 kg', status: 'Aktif', expired: '20/11/2027' },
  { noApar: 'APAR-04', lokasi: 'Boiler Room', jenisApar: 'Liquid Gas', kapasitas: '23 kg', status: 'Aktif', expired: '01/03/2027' },
  { noApar: 'APAR-05', lokasi: 'Gudang Utama', jenisApar: 'Liquid Gas', kapasitas: '23 kg', status: 'Aktif', expired: '12/01/2026' },
  { noApar: 'APAR-06', lokasi: 'Workshop', jenisApar: 'Liquid Gas', kapasitas: '23 kg', status: 'Aktif', expired: '30/06/2027' },
  { noApar: 'APAR-07', lokasi: 'Ruang Server', jenisApar: 'Liquid Gas', kapasitas: '2 kg', status: 'Aktif', expired: '25/09/2027' },
];

// ── Master Jenis APAR ──────────────────────────────────────────────────────────
export const MOCK_JENIS_APAR: JenisApar[] = [
  { id: 'J001', jenis: 'Liquid Gas', status: 'Aktif' },
];

// ── Master Kapasitas ───────────────────────────────────────────────────────────
export const MOCK_KAPASITAS: KapasitasApar[] = [
  { id: 'K001', kapasitas: 2, satuan: 'Kg', status: 'Aktif' },
  { id: 'K002', kapasitas: 2.5, satuan: 'Kg', status: 'Aktif' },
  { id: 'K003', kapasitas: 4.5, satuan: 'Kg', status: 'Aktif' },
  { id: 'K004', kapasitas: 23, satuan: 'Kg', status: 'Aktif' },
];

// ── Inspeksi Records ───────────────────────────────────────────────────────────
export const MOCK_INSPEKSI: InspeksiRecord[] = [
  {
    inspeksiId: 'INS-20261221-001',
    noApar: 'APAR-01',
    lokasi: 'Pos 1 (Gerbang Utama)',
    jenisApar: 'Liquid Gas',
    kapasitas: '2 kg',
    tanggalInspeksi: '2026-12-21',
    checklist: {
      terpasang: 'Ya',
      kondisiTabung: 'Baik',
      selangNozzle: 'Baik',
      pinSegel: 'Utuh',
      pressureGauge: 'Zona Hijau',
      labelInstruksi: 'Ya',
      expiry: 'Berlaku',
    },
    foto: [
      { slotId: 'full-apar', label: 'Foto Keseluruhan APAR', url: '' },
      { slotId: 'pressure-gauge', label: 'Pressure Gauge', url: '' },
    ],
    tindakanPerbaikan: { perluPerbaikan: false },
    kesimpulan: 'Layak',
    timestamp: '2026-12-21T08:30:00+07:00',
  },
  {
    inspeksiId: 'INS-20261221-002',
    noApar: 'APAR-02',
    lokasi: 'Pos 2 (Area Parkir)',
    jenisApar: 'Liquid Gas',
    kapasitas: '4.5 kg',
    tanggalInspeksi: '2026-12-21',
    checklist: {
      terpasang: 'Ya',
      kondisiTabung: 'Baik',
      selangNozzle: 'Baik',
      pinSegel: 'Utuh',
      pressureGauge: 'Tidak Zona Hijau',
      labelInstruksi: 'Ya',
      expiry: 'Berlaku',
    },
    foto: [{ slotId: 'full-apar', label: 'Foto Keseluruhan APAR', url: '' }],
    tindakanPerbaikan: {
      perluPerbaikan: true,
      jenisKetidaksesuaian: 'Pressure gauge tidak berada pada zona hijau',
      keterangan: 'Perlu dilakukan pemeriksaan dan pengisian ulang APAR.',
    },
    kesimpulan: 'Tidak Layak',
    timestamp: '2026-12-21T09:15:00+07:00',
  },
  {
    inspeksiId: 'INS-20261220-001',
    noApar: 'APAR-03',
    lokasi: 'Pos 3 (Lobby)',
    jenisApar: 'Liquid Gas',
    kapasitas: '2.5 kg',
    tanggalInspeksi: '2026-12-20',
    checklist: {
      terpasang: 'Ya',
      kondisiTabung: 'Baik',
      selangNozzle: 'Baik',
      pinSegel: 'Utuh',
      pressureGauge: 'Zona Hijau',
      labelInstruksi: 'Ya',
      expiry: 'Berlaku',
    },
    foto: [],
    tindakanPerbaikan: { perluPerbaikan: false },
    kesimpulan: 'Layak',
    timestamp: '2026-12-20T14:00:00+07:00',
  },
  {
    inspeksiId: 'INS-20261220-002',
    noApar: 'APAR-05',
    lokasi: 'Gudang Utama',
    jenisApar: 'Liquid Gas',
    kapasitas: '23 kg',
    tanggalInspeksi: '2026-12-20',
    checklist: {
      terpasang: 'Ya',
      kondisiTabung: 'Tidak Baik',
      selangNozzle: 'Baik',
      pinSegel: 'Tidak Utuh',
      pressureGauge: 'Tidak Terbaca',
      labelInstruksi: 'Tidak',
      expiry: 'Tidak Berlaku',
    },
    foto: [],
    tindakanPerbaikan: {
      perluPerbaikan: true,
      jenisKetidaksesuaian: 'Kondisi tabung rusak, pin tidak utuh, label tidak terbaca, kadaluarsa',
      keterangan: 'APAR harus segera diganti atau diperbaiki.',
    },
    kesimpulan: 'Tidak Layak',
    timestamp: '2026-12-20T15:30:00+07:00',
  },
  {
    inspeksiId: 'INS-20261219-001',
    noApar: 'APAR-07',
    lokasi: 'Ruang Server',
    jenisApar: 'Liquid Gas',
    kapasitas: '2 kg',
    tanggalInspeksi: '2026-12-19',
    checklist: {
      terpasang: 'Ya',
      kondisiTabung: 'Baik',
      selangNozzle: 'Baik',
      pinSegel: 'Utuh',
      pressureGauge: 'Zona Hijau',
      labelInstruksi: 'Ya',
      expiry: 'Berlaku',
    },
    foto: [],
    tindakanPerbaikan: { perluPerbaikan: false },
    kesimpulan: 'Layak',
    timestamp: '2026-12-19T10:00:00+07:00',
  },
];

// ── Dashboard Stats ────────────────────────────────────────────────────────────
export const MOCK_DASHBOARD: DashboardStats = {
  totalApar: 7,
  sudahDiinspeksi: 5,
  belumDiinspeksi: 2,
  layak: 3,
  tidakLayak: 2,
  inspeksiBulanIni: 5,
};
