import { NextResponse } from 'next/server';
import { getMasterApar, addApar, updateApar } from '@/lib/apps-script';
import type { Apar } from '@/lib/types';

export async function GET() {
  const result = await getMasterApar();
  if (!result.success) {
    return NextResponse.json(result, { status: 500 });
  }
  return NextResponse.json(result);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, ...data } = body;

    if (action === 'add') {
      // Validasi
      if (!data.noApar?.trim()) {
        return NextResponse.json({ success: false, error: 'No APAR wajib diisi' }, { status: 400 });
      }
      if (!data.lokasi?.trim()) {
        return NextResponse.json({ success: false, error: 'Lokasi wajib diisi' }, { status: 400 });
      }
      if (!data.jenisApar?.trim()) {
        return NextResponse.json({ success: false, error: 'Jenis APAR wajib diisi' }, { status: 400 });
      }
      if (!data.kapasitas?.trim()) {
        return NextResponse.json({ success: false, error: 'Kapasitas wajib diisi' }, { status: 400 });
      }

      // Cek duplikat No APAR
      const existing = await getMasterApar();
      if (existing.success && existing.data) {
        const duplicate = existing.data.find(
          (a) => a.noApar.toLowerCase().trim() === data.noApar.toLowerCase().trim(),
        );
        if (duplicate) {
          return NextResponse.json(
            { success: false, error: `No APAR "${data.noApar}" sudah terdaftar` },
            { status: 409 },
          );
        }
      }

      const aparData: Omit<Apar, 'status'> & { status?: 'Aktif' | 'Tidak Aktif' } = {
        noApar: data.noApar.trim(),
        lokasi: data.lokasi.trim(),
        jenisApar: data.jenisApar.trim(),
        kapasitas: data.kapasitas.trim(),
        expired: data.expired?.trim() || '',
        status: 'Aktif',
      };

      const result = await addApar(aparData);
      return NextResponse.json(result);
    }

    if (action === 'update') {
      if (!data.noApar?.trim()) {
        return NextResponse.json({ success: false, error: 'No APAR wajib diisi' }, { status: 400 });
      }
      const result = await updateApar(data);
      return NextResponse.json(result);
    }

    return NextResponse.json({ success: false, error: 'Action tidak dikenali' }, { status: 400 });
  } catch {
    return NextResponse.json({ success: false, error: 'Request tidak valid' }, { status: 400 });
  }
}
