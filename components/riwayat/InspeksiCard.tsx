import { MapPin, Calendar, ChevronRight } from 'lucide-react';
import type { InspeksiRecord } from '@/lib/types';
import { KesimpulanBadge } from '@/components/ui/Badge';
import { formatDateShort } from '@/lib/utils';
import { cn } from '@/lib/utils';

interface InspeksiCardProps {
  inspeksi: InspeksiRecord;
  onClick?: () => void;
  className?: string;
}

export function InspeksiCard({ inspeksi, onClick, className }: InspeksiCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'w-full bg-card rounded-2xl p-4 shadow-sm shadow-text/5 text-left',
        'hover:shadow-md hover:shadow-primary/10 active:scale-[0.99]',
        'transition-all duration-150 border border-transparent hover:border-primary/20',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        {/* APAR ID badge */}
        <div
          className={cn(
            'flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center',
            inspeksi.kesimpulan === 'Layak' ? 'bg-success-light' : 'bg-danger-light',
          )}
        >
          <span
            className={cn(
              'text-[10px] font-bold text-center leading-tight',
              inspeksi.kesimpulan === 'Layak' ? 'text-success' : 'text-danger',
            )}
          >
            {inspeksi.noApar.replace('APAR-', 'APAR\n')}
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 justify-between">
            <span className="font-bold text-text text-sm">{inspeksi.noApar}</span>
            <KesimpulanBadge kesimpulan={inspeksi.kesimpulan} size="sm" />
          </div>

          <div className="flex items-center gap-1 mt-1 text-xs text-text-secondary">
            <MapPin className="w-3 h-3 flex-shrink-0" />
            <span className="truncate">{inspeksi.lokasi}</span>
          </div>

          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-xs text-text-muted">
                <Calendar className="w-3 h-3" />
                <span>{formatDateShort(inspeksi.tanggalInspeksi)}</span>
              </div>
              <span className="text-xs text-text-muted">
                {inspeksi.jenisApar} · {inspeksi.kapasitas}
              </span>
            </div>
            <span className="text-xs font-mono text-text-muted truncate max-w-[110px]">
              {inspeksi.inspeksiId}
            </span>
          </div>
        </div>

        <ChevronRight className="flex-shrink-0 w-4 h-4 text-text-muted self-center ml-1" />
      </div>

      {/* Tindakan Perbaikan indicator */}
      {inspeksi.tindakanPerbaikan.perluPerbaikan && (
        <div className="mt-3 pt-3 border-t border-border-light">
          <p className="text-xs text-danger font-medium truncate">
            ⚠️ {inspeksi.tindakanPerbaikan.jenisKetidaksesuaian}
          </p>
        </div>
      )}
    </button>
  );
}
