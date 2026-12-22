'use client';

import { cn } from '@/lib/utils';
import type { ChecklistItemDef } from '@/lib/types';

interface ChecklistItemProps {
  item: ChecklistItemDef;
  index: number;
  value: string;
  onChange: (value: string) => void;
}

const optionStyles = {
  ok: {
    selected: 'bg-success text-white border-success shadow-sm shadow-success/30',
    unselected:
      'bg-success-light text-success border-success/30 hover:bg-success/20',
  },
  danger: {
    selected: 'bg-danger text-white border-danger shadow-sm shadow-danger/30',
    unselected: 'bg-danger-light text-danger border-danger/30 hover:bg-danger/20',
  },
  warning: {
    selected: 'bg-warning text-white border-warning shadow-sm shadow-warning/30',
    unselected:
      'bg-warning-light text-warning border-warning/30 hover:bg-warning/20',
  },
};

export function ChecklistItem({ item, index, value, onChange }: ChecklistItemProps) {
  return (
    <div className="bg-card rounded-2xl p-4 shadow-sm shadow-text/5">
      {/* Item header */}
      <div className="flex items-start gap-3 mb-4">
        <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-primary-light flex items-center justify-center">
          <span className="text-xs font-bold text-primary">{String(index).padStart(2, '0')}</span>
        </div>
        <div>
          <p className="text-xs font-semibold text-primary uppercase tracking-wide mb-0.5">
            {item.label}
          </p>
          <p className="text-sm text-text leading-relaxed">{item.description}</p>
        </div>
      </div>

      {/* Options */}
      <div className="flex flex-wrap gap-2">
        {item.options.map((opt) => {
          const isSelected = value === opt.value;
          const styles = optionStyles[opt.type];

          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                'flex-1 min-w-[80px] h-10 rounded-xl border-2 text-sm font-semibold transition-all duration-150 active:scale-[0.97]',
                isSelected ? styles.selected : styles.unselected,
              )}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Selected indicator */}
      {value && (
        <p className="mt-2 text-xs text-text-muted text-right">
          Dipilih: <span className="font-semibold text-text">{value}</span>
        </p>
      )}
    </div>
  );
}
