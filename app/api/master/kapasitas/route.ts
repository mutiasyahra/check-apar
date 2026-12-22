import { NextResponse } from 'next/server';
import { getMasterKapasitas, addKapasitas } from '@/lib/apps-script';

// Normalize kapasitas value: parse numeric part, return { kapasitas, satuan }
function parseKapasitasInput(raw: string): { kapasitas: number; satuan: string } | null {
  const trimmed = raw.trim().toLowerCase();
  // Match patterns: "2 kg", "2.5kg", "23", "4,5 kg"
  const match = trimmed.match(/^([\d]+(?:[.,][\d]+)?)\s*(kg)?$/);
  if (!match) return null;
  const num = parseFloat(match[1].replace(',', '.'));
  if (isNaN(num) || num <= 0) return null;
  return { kapasitas: num, satuan: 'Kg' };
}

export async function GET() {
  const result = await getMasterKapasitas();
  if (!result.success) {
    return NextResponse.json(result, { status: 500 });
  }
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { kapasitasRaw } = body;

    if (!kapasitasRaw?.toString().trim()) {
      return NextResponse.json({ success: false, error: 'Kapasitas wajib diisi' }, { status: 400 });
    }

    const parsed = parseKapasitasInput(kapasitasRaw.toString());
    if (!parsed) {
      return NextResponse.json(
        { success: false, error: 'Format kapasitas tidak valid (contoh: 6 atau 6 kg)' },
        { status: 400 },
      );
    }

    const { kapasitas, satuan } = parsed;

    // Cek duplikat (toleransi floating point)
    const existing = await getMasterKapasitas();
    if (existing.success && existing.data) {
      const duplicate = existing.data.find((k) => Math.abs(k.kapasitas - kapasitas) < 0.001);
      if (duplicate) {
        // Kembalikan data yang sudah ada — bukan error
        return NextResponse.json({ success: true, data: duplicate });
      }
    }

    const result = await addKapasitas(kapasitas, satuan);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ success: false, error: 'Request tidak valid' }, { status: 400 });
  }
}
