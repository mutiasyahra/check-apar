import { NextResponse } from 'next/server';
import { getInspeksiById } from '@/lib/apps-script';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!id) {
    return NextResponse.json({ success: false, error: 'ID tidak valid' }, { status: 400 });
  }

  const result = await getInspeksiById(id);
  if (!result.success) {
    return NextResponse.json(result, { status: 404 });
  }
  return NextResponse.json(result);
}
