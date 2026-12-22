'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  backHref?: string;
  onBack?: () => void;
  action?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  showBack = false,
  backHref,
  onBack,
  action,
  className,
}: PageHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (backHref) {
      router.push(backHref);
    } else {
      router.back();
    }
  };

  return (
    <div
      className={cn(
        'sticky top-0 z-40 bg-card/90 backdrop-blur-md border-b border-border-light',
        className,
      )}
    >
      <div className="flex items-center gap-3 px-4 h-14">

        {showBack && (
          <button
            onClick={handleBack}
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-surface hover:bg-border-light transition-colors -ml-1 flex-shrink-0"
            aria-label="Kembali"
          >
            <ArrowLeft className="w-5 h-5 text-text" />
          </button>
        )}
        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-text text-base leading-tight truncate">{title}</h1>
          {subtitle && (
            <p className="text-xs text-text-secondary truncate mt-0.5">{subtitle}</p>
          )}
        </div>
        {action && <div className="flex-shrink-0">{action}</div>}
      </div>
    </div>
  );
}
