import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  deleteInspeksi,
  getInspeksiList,
  saveInspeksi,
  updateInspeksi,
} from "@/lib/apps-script";
import { verifyUploadedPhotoProof } from "@/lib/photo-validation";

export async function GET() {
  const result = await getInspeksiList();
  if (!result.success) {
    return NextResponse.json(result, { status: 500 });
  }
  return NextResponse.json(result);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const fullAparPhoto = Array.isArray(body.foto)
      ? body.foto.find((photo: { slotId?: string }) => photo.slotId === "full-apar")
      : undefined;
    const photoUrl =
      body.Foto_URL || body.fotoUrl || fullAparPhoto?.url || body.foto?.[0]?.url;

    // Require AI validation; photo upload proof is optional (Drive may not be authorized yet)
    if (body.isAparValidated !== true) {
      return NextResponse.json(
        {
          success: false,
          error: "Foto APAR tidak tervalidasi. Validasi foto kembali sebelum menyimpan.",
        },
        { status: 400 },
      );
    }

    // If photoUploadProof is present, verify it matches the uploaded photo
    if (body.photoUploadProof && photoUrl) {
      const validationProof = verifyUploadedPhotoProof(
        body.photoUploadProof,
        photoUrl,
      );
      if (!validationProof) {
        return NextResponse.json(
          {
            success: false,
            error: "Bukti validasi foto tidak cocok. Unggah ulang foto.",
          },
          { status: 400 },
        );
      }
    }

    // Basic validation
    const inspectionId =
      body.inspeksiId || body.inspectionId || body.Inspection_ID;
    const noApar = body.noApar || body.No_APAR;
    if (!inspectionId || !noApar) {
      return NextResponse.json(
        { success: false, error: "Inspection_ID dan No_APAR wajib diisi" },
        { status: 400 },
      );
    }

    const result = await saveInspeksi(body);
    if (!result.success) {
      return NextResponse.json(result, { status: 500 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json(
      { success: false, error: "Format request tidak valid" },
      { status: 400 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body.inspeksiId || !body.noApar) {
      return NextResponse.json(
        { success: false, error: "inspeksiId dan noApar wajib diisi" },
        { status: 400 },
      );
    }

    const result = await updateInspeksi(body);
    return NextResponse.json(result, { status: result.success ? 200 : 500 });
  } catch {
    return NextResponse.json(
      { success: false, error: "Format request tidak valid" },
      { status: 400 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const ids = Array.isArray(body.ids) ? body.ids.filter(Boolean) : [];
    if (ids.length === 0) {
      return NextResponse.json(
        { success: false, error: "Pilih minimal satu inspeksi" },
        { status: 400 },
      );
    }

    const result = await deleteInspeksi(ids);
    return NextResponse.json(result, { status: result.success ? 200 : 500 });
  } catch {
    return NextResponse.json(
      { success: false, error: "Format request tidak valid" },
      { status: 400 },
    );
  }
}
