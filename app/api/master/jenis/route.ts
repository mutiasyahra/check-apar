import { NextResponse } from 'next/server';
import { getMasterJenis, addJenis } from '@/lib/apps-script';

export async function GET() {
  const result = await getMasterJenis();
  if (!result.success) {
    return NextResponse.json(result, { status: 500 });
  }
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { jenis } = body;

    if (!jenis?.trim()) {
      return NextResponse.json({ success: false, error: 'Jenis APAR wajib diisi' }, { status: 400 });
    }

    const jenisNormalized = jenis.trim();

    // Cek duplikat (case-insensitive)
    const existing = await getMasterJenis();
    if (existing.success && existing.data) {
      const duplicate = existing.data.find(
        (j) => j.jenis.toLowerCase() === jenisNormalized.toLowerCase(),
      );
      if (duplicate) {
        // Bukan error — kembalikan yang sudah ada
        return NextResponse.json({ success: true, data: duplicate });
      }
    }

    const result = await addJenis(jenisNormalized);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ success: false, error: 'Request tidak valid' }, { status: 400 });
  }
}
