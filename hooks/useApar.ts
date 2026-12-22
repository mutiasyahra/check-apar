'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Apar, JenisApar, KapasitasApar } from '@/lib/types';
import { MOCK_APAR, MOCK_JENIS_APAR, MOCK_KAPASITAS } from '@/lib/mock-data';

interface MasterData {
  aparList: Apar[];
  jenisList: JenisApar[];
  kapasitasList: KapasitasApar[];
  loading: boolean;
  error: string | null;
}

interface UseAparReturn extends MasterData {
  findApar: (noApar: string) => Apar | undefined;
  refetch: () => void;
  /** Tambah APAR baru — validasi duplikat dilakukan di server */
  addApar: (data: Omit<Apar, 'status'>) => Promise<{ success: boolean; error?: string }>;
  /** Update data APAR yang sudah ada */
  updateApar: (data: Partial<Apar> & { noApar: string }) => Promise<{ success: boolean; error?: string }>;
  /** Tambah jenis APAR baru. Jika sudah ada, kembalikan yang existing. */
  addJenis: (jenis: string) => Promise<{ success: boolean; data?: JenisApar; error?: string }>;
  /** Tambah kapasitas baru. Jika sudah ada, kembalikan yang existing. */
  addKapasitas: (kapasitasRaw: string) => Promise<{ success: boolean; data?: KapasitasApar; error?: string }>;
}

export function useApar(): UseAparReturn {
  const [state, setState] = useState<MasterData>({
    aparList: [],
    jenisList: [],
    kapasitasList: [],
    loading: true,
    error: null,
  });

  const fetchData = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const [aparRes, jenisRes, kapasitasRes] = await Promise.all([
        fetch('/api/master/apar').then(async (r) => {
          const json = await r.json().catch(() => null);
          if (!r.ok) return { success: false, error: json?.error || `HTTP ${r.status}` };
          return json;
        }).catch((err) => ({ success: false, error: String(err) })),

        fetch('/api/master/jenis').then(async (r) => {
          const json = await r.json().catch(() => null);
          if (!r.ok) return { success: false, error: json?.error || `HTTP ${r.status}` };
          return json;
        }).catch((err) => ({ success: false, error: String(err) })),

        fetch('/api/master/kapasitas').then(async (r) => {
          const json = await r.json().catch(() => null);
          if (!r.ok) return { success: false, error: json?.error || `HTTP ${r.status}` };
          return json;
        }).catch((err) => ({ success: false, error: String(err) })),
      ]);

      const hasError = !aparRes?.success || !jenisRes?.success || !kapasitasRes?.success;
      const errorMessage =
        aparRes?.error || jenisRes?.error || kapasitasRes?.error || 'Gagal memuat master data';

      setState({
        aparList: aparRes?.success && Array.isArray(aparRes.data) ? aparRes.data : [],
        jenisList: jenisRes?.success && Array.isArray(jenisRes.data) ? jenisRes.data : [],
        kapasitasList: kapasitasRes?.success && Array.isArray(kapasitasRes.data) ? kapasitasRes.data : [],
        loading: false,
        error: hasError ? errorMessage : null,
      });
    } catch (err) {
      setState({
        aparList: [],
        jenisList: [],
        kapasitasList: [],
        loading: false,
        error: err instanceof Error ? err.message : 'Koneksi gagal',
      });
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const findApar = useCallback(
    (noApar: string) => state.aparList.find((a) => a.noApar === noApar),
    [state.aparList],
  );

  // ── Mutations ──────────────────────────────────────────────────────────────

  const addApar = useCallback(async (data: Omit<Apar, 'status'>): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/master/apar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add', ...data }),
      }).then((r) => r.json());

      if (res.success) {
        // Optimistic update: tambah ke local state
        setState((prev) => ({
          ...prev,
          aparList: [
            ...prev.aparList,
            { ...data, status: 'Aktif' as const },
          ].sort((a, b) => a.noApar.localeCompare(b.noApar, undefined, { numeric: true })),
        }));
      }
      return res;
    } catch {
      return { success: false, error: 'Gagal menambahkan APAR' };
    }
  }, []);

  const updateApar = useCallback(async (data: Partial<Apar> & { noApar: string }): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/master/apar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update', ...data }),
      }).then((r) => r.json());

      if (res.success) {
        // Update local state
        setState((prev) => ({
          ...prev,
          aparList: prev.aparList.map((a) =>
            a.noApar === data.noApar ? { ...a, ...data } : a,
          ),
        }));
      }
      return res;
    } catch {
      return { success: false, error: 'Gagal mengupdate APAR' };
    }
  }, []);

  const addJenis = useCallback(async (jenis: string): Promise<{ success: boolean; data?: JenisApar; error?: string }> => {
    try {
      const res = await fetch('/api/master/jenis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jenis }),
      }).then((r) => r.json());

      if (res.success && res.data) {
        // Add to local state if not already present
        setState((prev) => {
          const exists = prev.jenisList.some(
            (j) => j.jenis.toLowerCase() === res.data.jenis.toLowerCase(),
          );
          if (exists) return prev;
          return { ...prev, jenisList: [...prev.jenisList, res.data] };
        });
      }
      return res;
    } catch {
      return { success: false, error: 'Gagal menambahkan jenis APAR' };
    }
  }, []);

  const addKapasitas = useCallback(async (kapasitasRaw: string): Promise<{ success: boolean; data?: KapasitasApar; error?: string }> => {
    try {
      const res = await fetch('/api/master/kapasitas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kapasitasRaw }),
      }).then((r) => r.json());

      if (res.success && res.data) {
        // Add to local state if not already present, sorted by kapasitas value
        setState((prev) => {
          const exists = prev.kapasitasList.some(
            (k) => Math.abs(k.kapasitas - res.data.kapasitas) < 0.001,
          );
          if (exists) return prev;
          const updated = [...prev.kapasitasList, res.data].sort((a, b) => a.kapasitas - b.kapasitas);
          return { ...prev, kapasitasList: updated };
        });
      }
      return res;
    } catch {
      return { success: false, error: 'Gagal menambahkan kapasitas' };
    }
  }, []);

  return {
    ...state,
    findApar,
    refetch: fetchData,
    addApar,
    updateApar,
    addJenis,
    addKapasitas,
  };
}
