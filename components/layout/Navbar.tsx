'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Camera, TableProperties } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/', label: 'Kamera', icon: Camera },
  { href: '/?tab=rekap', label: 'Data Rekap', icon: TableProperties },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 mx-auto max-w-md">
      <div className="bg-card/95 backdrop-blur-md border-t border-border shadow-lg safe-bottom">
        <div className="flex items-center justify-around px-6 pt-2 pb-2">
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive =
              href === '/' ? pathname === '/' : pathname.startsWith(href);

            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex flex-col items-center gap-1 px-6 py-1.5 rounded-xl transition-all duration-150 min-w-[80px]',
                  isActive
                    ? 'text-primary'
                    : 'text-text-muted hover:text-text-secondary',
                )}
              >
                <div
                  className={cn(
                    'flex items-center justify-center w-12 h-7 rounded-lg transition-all duration-150',
                    isActive ? 'bg-primary-light' : 'bg-transparent',
                  )}
                >
                  <Icon
                    className={cn(
                      'w-5 h-5 transition-all duration-150',
                      isActive ? 'stroke-[2.5]' : 'stroke-[1.5]',
                    )}
                  />
                </div>
                <span
                  className={cn(
                    'text-[11px] font-medium leading-none transition-all duration-150',
                    isActive ? 'text-primary font-semibold' : 'text-text-muted',
                  )}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
