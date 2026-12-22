import { NextResponse } from 'next/server';
import { getMasterApar, getMasterJenis, getMasterKapasitas } from '@/lib/apps-script';

export const dynamic = 'force-dynamic';

export async function GET() {
  const url = process.env.APPS_SCRIPT_URL || '';
  const secret = process.env.APPS_SCRIPT_SECRET || '';

  // Sanitized domain only (no query parameters, no keys)
  let domain = 'NOT_SET';
  try {
    if (url) {
      const parsed = new URL(url);
      domain = `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
    }
  } catch {
    domain = 'INVALID_URL';
  }

  const envCheck = {
    hasAppsScriptUrl: Boolean(url && url.trim().length > 0),
    hasAppsScriptSecret: Boolean(secret && secret.trim().length > 0),
    urlEndpoint: domain,
    useMock: process.env.NEXT_PUBLIC_USE_MOCK === 'true' && (!url || url.trim() === ''),
  };

  // Test call to getMasterApar
  const startTime = Date.now();
  let aparResult: any = null;
  let jenisResult: any = null;
  let kapasitasResult: any = null;
  let callError: string | null = null;

  try {
    const [apar, jenis, kapasitas] = await Promise.all([
      getMasterApar(),
      getMasterJenis(),
      getMasterKapasitas(),
    ]);
    aparResult = apar;
    jenisResult = jenis;
    kapasitasResult = kapasitas;
  } catch (err) {
    callError = err instanceof Error ? err.message : String(err);
  }
  const durationMs = Date.now() - startTime;

  return NextResponse.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    durationMs,
    env: envCheck,
    appsScriptCall: {
      success: aparResult?.success ?? false,
      error: aparResult?.error || callError || null,
      summary: {
        totalApar: Array.isArray(aparResult?.data) ? aparResult.data.length : 0,
        totalJenis: Array.isArray(jenisResult?.data) ? jenisResult.data.length : 0,
        totalKapasitas: Array.isArray(kapasitasResult?.data) ? kapasitasResult.data.length : 0,
      },
      sampleFirstApar: Array.isArray(aparResult?.data) && aparResult.data.length > 0
        ? aparResult.data[0]
        : null,
      sampleFirstJenis: Array.isArray(jenisResult?.data) && jenisResult.data.length > 0
        ? jenisResult.data[0]
        : null,
      sampleFirstKapasitas: Array.isArray(kapasitasResult?.data) && kapasitasResult.data.length > 0
        ? kapasitasResult.data[0]
        : null,
    },
  });
}
