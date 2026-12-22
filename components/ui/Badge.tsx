import { cn } from '@/lib/utils';
import type { Kesimpulan } from '@/lib/types';

type BadgeVariant = 'layak' | 'tidak-layak' | 'warning' | 'info' | 'neutral';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  layak: 'bg-success-light text-success border border-success/20',
  'tidak-layak': 'bg-danger-light text-danger border border-danger/20',
  warning: 'bg-warning-light text-warning border border-warning/20',
  info: 'bg-primary-light text-primary border border-primary/20',
  neutral: 'bg-border-light text-text-secondary border border-border',
};

const sizeClasses = {
  sm: 'px-2 py-0.5 text-[11px] font-semibold rounded-md',
  md: 'px-2.5 py-1 text-xs font-semibold rounded-lg',
  lg: 'px-3.5 py-1.5 text-sm font-semibold rounded-xl',
};

export function Badge({ variant = 'neutral', size = 'md', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 font-medium whitespace-nowrap flex-shrink-0',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
    >
      {children}
    </span>
  );
}

// ── Kesimpulan Badge ───────────────────────────────────────────────────────────
interface KesimpulanBadgeProps {
  kesimpulan: Kesimpulan;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function KesimpulanBadge({ kesimpulan, size = 'md', className }: KesimpulanBadgeProps) {
  const isLayak = kesimpulan === 'Layak';
  const isReview = kesimpulan === 'Perlu Review';

  return (
    <Badge
      variant={isLayak ? 'layak' : isReview ? 'warning' : 'tidak-layak'}
      size={size}
      className={className}
    >
      <span
        className={cn(
          'w-1.5 h-1.5 rounded-full',
          isLayak ? 'bg-success' : isReview ? 'bg-warning' : 'bg-danger',
        )}
      />
      {kesimpulan}
    </Badge>
  );
}

// ── Status Dot ─────────────────────────────────────────────────────────────────
interface StatusDotProps {
  type: 'ok' | 'warning' | 'danger' | 'empty';
  className?: string;
}

export function StatusDot({ type, className }: StatusDotProps) {
  const colorMap = {
    ok: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    empty: 'bg-text-muted',
  };
  return (
    <span className={cn('inline-block w-2.5 h-2.5 rounded-full', colorMap[type], className)} />
  );
}
