'use client';

import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, X, MapPin } from 'lucide-react';
import type { Apar } from '@/lib/types';
import { cn } from '@/lib/utils';

interface AparSelectorProps {
  aparList: Apar[];
  selectedNoApar: string;
  onSelect: (apar: Apar) => void;
  loading?: boolean;
}

export function AparSelector({ aparList, selectedNoApar, onSelect, loading }: AparSelectorProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = aparList.find((a) => a.noApar === selectedNoApar);

  const filtered = aparList.filter(
    (a) =>
      a.noApar.toLowerCase().includes(query.toLowerCase()) ||
      a.lokasi.toLowerCase().includes(query.toLowerCase()),
  );

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleOpen = () => {
    setIsOpen(true);
    setQuery('');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleSelect = (apar: Apar) => {
    onSelect(apar);
    setIsOpen(false);
    setQuery('');
  };

  const handleClear = () => {
    onSelect({ noApar: '', lokasi: '', jenisApar: '', kapasitas: '', status: 'Aktif' });
    setIsOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative">
      <label className="text-sm font-medium text-text block mb-1.5">
        No. APAR <span className="text-danger">*</span>
      </label>

      {/* Trigger button */}
      {!isOpen ? (
        <button
          type="button"
          onClick={handleOpen}
          className={cn(
            'w-full h-12 flex items-center gap-3 px-4 rounded-xl border text-left transition-all duration-150',
            'bg-white hover:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary',
            selected ? 'border-primary text-text' : 'border-border text-text-muted',
          )}
        >
          {loading ? (
            <span className="inline-block w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          ) : (
            <Search className="w-4 h-4 text-text-muted flex-shrink-0" />
          )}
          <span className="flex-1 text-sm truncate">
            {selected ? (
              <span className="font-semibold text-text">{selected.noApar}</span>
            ) : (
              'Cari atau pilih No. APAR...'
            )}
          </span>
          {selected ? (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); handleClear(); }}
              className="flex-shrink-0 p-0.5 rounded-md hover:bg-surface text-text-muted"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <ChevronDown className="w-4 h-4 text-text-muted flex-shrink-0" />
          )}
        </button>
      ) : (
        /* Search input when open */
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik No. APAR atau lokasi..."
            className={cn(
              'w-full h-12 pl-10 pr-4 rounded-xl border border-primary text-sm text-text',
              'bg-white ring-2 ring-primary/20 focus:outline-none',
            )}
          />
        </div>
      )}

      {/* Dropdown list */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-card rounded-2xl shadow-xl border border-border overflow-hidden max-h-72 overflow-y-auto scrollbar-hide">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-text-secondary text-sm">
              APAR tidak ditemukan
            </div>
          ) : (
            <ul>
              {filtered.map((apar) => (
                <li key={apar.noApar}>
                  <button
                    type="button"
                    onClick={() => handleSelect(apar)}
                    className={cn(
                      'w-full flex items-start gap-3 px-4 py-3 hover:bg-primary-50 transition-colors text-left',
                      'border-b border-border-light last:border-0',
                      apar.noApar === selectedNoApar && 'bg-primary-light',
                    )}
                  >
                    <div
                      className={cn(
                        'flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold mt-0.5',
                        apar.noApar === selectedNoApar
                          ? 'bg-primary text-white'
                          : 'bg-primary-light text-primary',
                      )}
                    >
                      {apar.noApar.replace('APAR-', '')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm text-text">{apar.noApar}</div>
                      <div className="flex items-center gap-1 text-xs text-text-secondary mt-0.5">
                        <MapPin className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{apar.lokasi}</span>
                      </div>
                      <div className="text-xs text-text-muted mt-0.5">
                        {apar.jenisApar} · {apar.kapasitas}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
