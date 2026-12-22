import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_MS = 10 * 60 * 1000;

interface PhotoValidationClaims {
  type: "apar-photo-validation";
  imageHash: string;
  confidence: number;
  expiresAt: number;
}

interface UploadedPhotoClaims {
  type: "apar-photo-upload";
  fileId: string;
  confidence: number;
  expiresAt: number;
}

function getSigningSecret(): string {
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!secret) throw new Error("APPS_SCRIPT_SECRET belum dikonfigurasi.");
  return secret;
}

function sign(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

function verify<T extends { expiresAt: number }>(token: unknown): T | null {
  if (typeof token !== "string") return null;
  const [encoded, signature, extra] = token.split(".");
  if (!encoded || !signature || extra) return null;

  const expected = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }

  try {
    const claims = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as T;
    return claims.expiresAt > Date.now() ? claims : null;
  } catch {
    return null;
  }
}

function hashImage(image: string): string {
  const base64 = image.startsWith("data:")
    ? image.slice(image.indexOf(",") + 1)
    : image;
  return createHash("sha256").update(base64, "base64").digest("hex");
}

export function issuePhotoValidationToken(
  image: string,
  confidence: number,
): string {
  const claims: PhotoValidationClaims = {
    type: "apar-photo-validation",
    imageHash: hashImage(image),
    confidence,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  };
  return sign(claims);
}

export function verifyPhotoValidationToken(
  token: unknown,
  image: string,
): PhotoValidationClaims | null {
  return inspectPhotoValidationToken(token, image).claims;
}

export function inspectPhotoValidationToken(token: unknown, image: string) {
  const diagnostics = {
    tokenPresent: typeof token === "string" && token.length > 0,
    tokenLength: typeof token === "string" ? token.length : 0,
    signingSecretConfigured: Boolean(process.env.APPS_SCRIPT_SECRET),
    signatureMatches: false,
    expiryValid: null as boolean | null,
    imageHashMatches: null as boolean | null,
    typeMatches: null as boolean | null,
  };

  if (!diagnostics.tokenPresent || !diagnostics.signingSecretConfigured) {
    return { claims: null, diagnostics };
  }

  const [encoded, signature, extra] = (token as string).split(".");
  if (!encoded || !signature || extra) return { claims: null, diagnostics };

  const expected = createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest();
  let actual: Buffer;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return { claims: null, diagnostics };
  }
  diagnostics.signatureMatches =
    actual.length === expected.length && timingSafeEqual(actual, expected);
  if (!diagnostics.signatureMatches) return { claims: null, diagnostics };

  try {
    const payload: unknown = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    );
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return { claims: null, diagnostics };
    }

    const claims = payload as PhotoValidationClaims;
    diagnostics.expiryValid =
      typeof claims.expiresAt === "number" && claims.expiresAt > Date.now();
    diagnostics.imageHashMatches =
      typeof image === "string" && claims.imageHash === hashImage(image);
    diagnostics.typeMatches = claims.type === "apar-photo-validation";

    return {
      claims:
        diagnostics.expiryValid &&
        diagnostics.imageHashMatches &&
        diagnostics.typeMatches
          ? claims
          : null,
      diagnostics,
    };
  } catch {
    return { claims: null, diagnostics };
  }
}

export function issueUploadedPhotoProof(
  fileId: string,
  confidence: number,
): string {
  return sign({
    type: "apar-photo-upload",
    fileId,
    confidence,
    expiresAt: Date.now() + TOKEN_TTL_MS,
  } satisfies UploadedPhotoClaims);
}

export function getDriveFileId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (
      ![
        "drive.google.com",
        "www.drive.google.com",
        "drive.usercontent.google.com",
        "lh3.googleusercontent.com",
      ].includes(url.hostname)
    ) {
      return null;
    }
    return (
      url.searchParams.get("id") ||
      url.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ||
      url.pathname.match(/\/d\/([^/=]+)/)?.[1] ||
      null
    );
  } catch {
    return null;
  }
}

export function verifyUploadedPhotoProof(
  token: unknown,
  photoUrl: unknown,
): UploadedPhotoClaims | null {
  const claims = verify<UploadedPhotoClaims>(token);
  const fileId = getDriveFileId(photoUrl);
  if (
    !claims ||
    claims.type !== "apar-photo-upload" ||
    claims.fileId !== fileId
  ) {
    return null;
  }
  return claims;
}
