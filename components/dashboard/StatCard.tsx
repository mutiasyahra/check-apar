import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: LucideIcon;
  color?: 'teal' | 'green' | 'red' | 'orange' | 'gray';
  className?: string;
}

const colorMap = {
  teal: {
    bg: 'bg-primary-light',
    icon: 'text-primary',
    value: 'text-primary',
    iconBg: 'bg-primary',
  },
  green: {
    bg: 'bg-success-light',
    icon: 'text-success',
    value: 'text-success',
    iconBg: 'bg-success',
  },
  red: {
    bg: 'bg-danger-light',
    icon: 'text-danger',
    value: 'text-danger',
    iconBg: 'bg-danger',
  },
  orange: {
    bg: 'bg-warning-light',
    icon: 'text-warning',
    value: 'text-warning',
    iconBg: 'bg-warning',
  },
  gray: {
    bg: 'bg-surface',
    icon: 'text-text-secondary',
    value: 'text-text',
    iconBg: 'bg-border',
  },
};

export function StatCard({ title, value, subtitle, icon: Icon, color = 'teal', className }: StatCardProps) {
  const colors = colorMap[color];

  return (
    <div
      className={cn(
        'bg-card rounded-2xl p-4 shadow-sm shadow-text/5 flex items-center gap-3',
        className,
      )}
    >
      <div
        className={cn(
          'flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center',
          colors.iconBg,
        )}
      >
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-text-muted text-xs font-medium leading-tight">{title}</p>
        <p className={cn('text-2xl font-bold leading-tight mt-0.5', colors.value)}>
          {value}
        </p>
        {subtitle && (
          <p className="text-text-muted text-xs mt-0.5">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
