import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { uploadPhoto } from "@/lib/apps-script";
import {
  inspectPhotoValidationToken,
  issueUploadedPhotoProof,
} from "@/lib/photo-validation";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB in base64 (~6.7MB raw)
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      base64,
      fileName,
      mimeType,
      noApar,
      inspeksiId,
      photoValidationToken,
      requiresAparValidation,
    } = body;

    // Validate required fields
    if (!base64 || !fileName || !noApar || !inspeksiId) {
      return NextResponse.json(
        { success: false, error: "Field wajib tidak lengkap" },
        { status: 400 },
      );
    }

    // Validate MIME type
    const mime = mimeType || "image/jpeg";
    if (!ALLOWED_MIME_TYPES.includes(mime)) {
      return NextResponse.json(
        {
          success: false,
          error: "Tipe file tidak diizinkan. Hanya gambar (JPG, PNG, WebP).",
        },
        { status: 400 },
      );
    }

    const validation = inspectPhotoValidationToken(
      photoValidationToken,
      base64,
    );
    const validationClaims = validation.claims;
    if (requiresAparValidation && !validationClaims) {
      console.warn("[PhotoValidation] Upload rejected", {
        ...validation.diagnostics,
        requiresAparValidation: true,
      });
      return NextResponse.json(
        {
          success: false,
          error: "Foto APAR belum tervalidasi atau token foto tidak cocok.",
        },
        { status: 400 },
      );
    }

    // Validate size (base64 string length)
    const base64Data = base64.includes(",") ? base64.split(",")[1] : base64;
    const estimatedBytes = (base64Data.length * 3) / 4;
    if (estimatedBytes > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "Ukuran file melebihi batas 5MB." },
        { status: 400 },
      );
    }

    const result = await uploadPhoto({
      base64,
      fileName,
      mimeType: mime,
      noApar,
      inspeksiId,
    });
    if (!result.success) {
      return NextResponse.json(result, { status: 500 });
    }
    if (validationClaims && result.data?.fileId) {
      return NextResponse.json({
        ...result,
        data: {
          ...result.data,
          photoUploadProof: issueUploadedPhotoProof(
            result.data.fileId,
            validationClaims.confidence,
          ),
        },
      });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { success: false, error: "Format request tidak valid" },
      { status: 400 },
    );
  }
}
