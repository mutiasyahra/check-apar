import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const fileId = request.nextUrl.searchParams.get("id") || "";
  if (!/^[a-zA-Z0-9_-]+$/.test(fileId)) {
    return NextResponse.json({ error: "ID foto tidak valid" }, { status: 400 });
  }

  try {
    const upstream = await fetch(
      `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`,
      { cache: "no-store", redirect: "follow" },
    );
    const contentType = upstream.headers.get("content-type") || "";
    if (!upstream.ok || !contentType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Foto tidak dapat diambil dari Google Drive" },
        { status: 502 },
      );
    }

    return new NextResponse(upstream.body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal mengambil foto dari Google Drive" },
      { status: 502 },
    );
  }
}
