'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function RiwayatPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/?tab=rekap');
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-surface">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
