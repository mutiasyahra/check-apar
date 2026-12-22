import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { DANGER_ANSWERS, WARNING_ANSWERS } from "./constants";

// ── Tailwind class merging ──────────────────────────────────────────────────────
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function normalizeDriveImageUrl(value?: string | null): string {
  if (!value) return "";

  try {
    const url = new URL(value);
    if (
      url.hostname !== "drive.google.com" &&
      url.hostname !== "www.drive.google.com"
    ) {
      return value;
    }

    const fileId =
      url.searchParams.get("id") ||
      url.pathname.match(/\/file\/d\/([^/]+)/)?.[1];
    if (!fileId) return value;

    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w1200`;
  } catch {
    return value;
  }
}

export function getDriveImageProxyUrl(value?: string | null): string {
  if (!value) return "";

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
      return value;
    }

    const fileId =
      url.searchParams.get("id") ||
      url.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ||
      url.pathname.match(/\/d\/([^/=]+)/)?.[1];
    return fileId ? `/api/photo?id=${encodeURIComponent(fileId)}` : value;
  } catch {
    return value;
  }
}

// ── Date helpers ───────────────────────────────────────────────────────────────
export function getTodayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getExpiryCheckStatus(
  expiredValue?: string,
  inspectionDate = getTodayString(),
): "SESUAI" | "TIDAK SESUAI" | "TIDAK DAPAT DIDETEKSI" {
  const parseDate = (value: string) => {
    const dayFirst = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const yearFirst = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const year = Number(dayFirst?.[3] || yearFirst?.[1]);
    const month = Number(dayFirst?.[2] || yearFirst?.[2]);
    const day = Number(dayFirst?.[1] || yearFirst?.[3]);
    if (!year || !month || !day) return null;
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
      ? date
      : null;
  };

  const expiry = expiredValue?.trim();
  if (!expiry) return "TIDAK DAPAT DIDETEKSI";
  const expiryDate = parseDate(expiry);
  const inspectedOn = parseDate(inspectionDate);
  if (!expiryDate || !inspectedOn) return "TIDAK DAPAT DIDETEKSI";
  return expiryDate < inspectedOn ? "TIDAK SESUAI" : "SESUAI";
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "-";
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return String(dateStr);
    return date.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return String(dateStr);
  }
}

export function formatDateShort(dateStr?: string | null): string {
  if (!dateStr) return "-";
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return String(dateStr);
    return date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(dateStr);
  }
}

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "-";
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return String(dateStr);
    return date.toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(dateStr);
  }
}

// ── Inspection ID generator ────────────────────────────────────────────────────
export function generateInspeksiId(dateStr: string, sequence: number): string {
  const date = dateStr.replace(/-/g, "");
  const seq = String(sequence).padStart(3, "0");
  return `INS-${date}-${seq}`;
}

// ── Checklist logic ────────────────────────────────────────────────────────────
export function autoKesimpulan(
  checklist: Record<string, string>,
): "Layak" | "Tidak Layak" {
  const values = Object.values(checklist);
  if (values.length === 0) return "Layak";
  const hasDanger = values.some((v) => DANGER_ANSWERS.includes(v));
  return hasDanger ? "Tidak Layak" : "Layak";
}

export function getChecklistSummary(checklist: Record<string, string>) {
  const values = Object.values(checklist);
  return {
    total: values.length,
    ok: values.filter(
      (v) => !DANGER_ANSWERS.includes(v) && !WARNING_ANSWERS.includes(v),
    ).length,
    danger: values.filter((v) => DANGER_ANSWERS.includes(v)).length,
    warning: values.filter((v) => WARNING_ANSWERS.includes(v)).length,
  };
}

export function getAnswerType(
  answer: string,
): "ok" | "warning" | "danger" | "empty" {
  if (!answer) return "empty";
  if (DANGER_ANSWERS.includes(answer)) return "danger";
  if (WARNING_ANSWERS.includes(answer)) return "warning";
  return "ok";
}

// ── File helpers ───────────────────────────────────────────────────────────────
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Storage helpers (client-side only) ─────────────────────────────────────────
export function getFromStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function setToStorage(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

// ── 7-Checklist AI & Staff Review Logic ────────────────────────────────────────
import type { CheckStatus, OverallStatus, Kesimpulan } from "./types";

export function calculateOverallStatus7(
  checks: Record<string, CheckStatus>,
): OverallStatus {
  const vals = Object.values(checks);
  if (vals.length === 0) return "PERLU REVIEW";
  if (vals.some((v) => v === "TIDAK SESUAI")) {
    return "TIDAK LAYAK";
  }
  if (vals.some((v) => v === "TIDAK DAPAT DIDETEKSI")) {
    return "PERLU REVIEW";
  }
  return "LAYAK";
}

export function overallStatusToKesimpulan(status: OverallStatus): Kesimpulan {
  if (status === "LAYAK") return "Layak";
  if (status === "TIDAK LAYAK") return "Tidak Layak";
  return "Perlu Review";
}
