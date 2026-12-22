'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, FireExtinguisher, MapPin, Flame, Weight, Camera } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import type { Apar } from '@/lib/types';
import { cn } from '@/lib/utils';

export default function AparPage() {
  const [aparList, setAparList] = useState<Apar[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/master/apar')
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setAparList(data.data);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return aparList.filter(
      (a) =>
        !q ||
        a.noApar.toLowerCase().includes(q) ||
        a.lokasi.toLowerCase().includes(q) ||
        a.jenisApar.toLowerCase().includes(q),
    );
  }, [aparList, search]);

  // Group by jenis
  const grouped = useMemo(() => {
    const map = new Map<string, Apar[]>();
    filtered.forEach((a) => {
      const list = map.get(a.jenisApar) || [];
      list.push(a);
      map.set(a.jenisApar, list);
    });
    return map;
  }, [filtered]);

  return (
    <div className="flex flex-col min-h-full pb-10">
      <PageHeader
        title="Master APAR"
        subtitle={`${aparList.length} unit terdaftar`}
        showBack
        backHref="/"
        action={
          <Link
            href="/"
            className="w-9 h-9 rounded-xl bg-primary-light text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-colors"
            aria-label="Kamera"
          >
            <Camera className="w-5 h-5" />
          </Link>
        }
      />

      {/* Search */}
      <div className="px-4 py-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari No. APAR atau lokasi..."
            className="w-full h-11 pl-10 pr-4 bg-card border border-border rounded-xl text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary"
          />
        </div>
      </div>

      {/* Summary */}
      <div className="px-4 pb-3 flex gap-2 overflow-x-auto scrollbar-hide">
        {['Liquid', 'Gas', 'Bebas / Lainnya'].map((jenis) => {
          const count = aparList.filter((a) => a.jenisApar === jenis).length;
          return (
            <div
              key={jenis}
              className="flex-shrink-0 flex items-center gap-1.5 bg-card border border-border px-3 py-1.5 rounded-full"
            >
              <Flame className="w-3 h-3 text-primary" />
              <span className="text-xs font-medium text-text">{jenis}</span>
              <span className="text-xs bg-primary-light text-primary px-1.5 rounded-full font-bold">
                {count}
              </span>
            </div>
          );
        })}
      </div>

      {/* List */}
      <div className="flex-1 px-4 space-y-5">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 bg-card rounded-2xl animate-pulse shadow-sm" />
          ))
        ) : filtered.length === 0 ? (
          <div className="bg-card rounded-2xl p-10 text-center shadow-sm">
            <FireExtinguisher className="w-10 h-10 text-text-muted mx-auto mb-3" />
            <p className="text-text-secondary text-sm">Tidak ada APAR ditemukan</p>
          </div>
        ) : (
          Array.from(grouped.entries()).map(([jenis, items]) => (
            <div key={jenis}>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-1 h-5 bg-primary rounded-full" />
                <p className="text-sm font-bold text-text">{jenis}</p>
                <span className="text-xs bg-primary-light text-primary px-2 py-0.5 rounded-full font-semibold">
                  {items.length}
                </span>
              </div>
              <div className="space-y-2">
                {items.map((apar) => (
                  <div
                    key={apar.noApar}
                    className="bg-card rounded-2xl px-4 py-3.5 shadow-sm shadow-text/5 flex items-center gap-3"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-primary-light flex items-center justify-center flex-shrink-0">
                      <span className="text-[11px] font-bold text-primary text-center leading-tight">
                        {apar.noApar.replace('APAR-', '')}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-text">{apar.noApar}</span>
                        <Badge variant={apar.status === 'Aktif' ? 'info' : 'neutral'} size="sm">
                          {apar.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-text-secondary mt-0.5">
                        <MapPin className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{apar.lokasi}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        <div className="flex items-center gap-1 text-xs text-text-muted">
                          <Flame className="w-3 h-3" />
                          <span>{apar.jenisApar}</span>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-text-muted">
                          <Weight className="w-3 h-3" />
                          <span>{apar.kapasitas}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
