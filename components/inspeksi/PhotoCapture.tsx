"use client";

import { useRef, useState } from "react";
import { Camera, Trash2, ImagePlus, CheckCircle2 } from "lucide-react";
import type { FotoSlot, FotoInspeksi } from "@/lib/types";
import { useNotification } from "@/components/ui/NotificationProvider";
import { cn, fileToBase64 } from "@/lib/utils";

interface PhotoCaptureProps {
  slot: FotoSlot;
  foto?: FotoInspeksi;
  onCapture: (foto: FotoInspeksi) => void;
  onRemove: () => void;
}

export function PhotoCapture({
  slot,
  foto,
  onCapture,
  onRemove,
}: PhotoCaptureProps) {
  const { notify } = useNotification();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate: only images, max 5MB
    if (!file.type.startsWith("image/")) {
      notify("Hanya file gambar yang diizinkan.", "warning");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("Ukuran foto maksimal 5MB.", "warning");
      return;
    }

    setIsLoading(true);
    try {
      const preview = await fileToBase64(file);
      onCapture({ slotId: slot.id, label: slot.label, preview, file });
    } catch {
      notify("Gagal memproses foto. Coba lagi.", "error");
    } finally {
      setIsLoading(false);
      // Reset input so same file can be re-selected
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="flex items-center gap-3">
      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Photo preview or placeholder */}
      <div
        className={cn(
          "relative flex-shrink-0 w-20 h-20 rounded-2xl overflow-hidden border-2 transition-all duration-200",
          foto
            ? "border-primary shadow-md shadow-primary/20"
            : "border-dashed border-border bg-surface",
        )}
      >
        {foto ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={foto.preview}
              alt={slot.label}
              className="w-full h-full object-cover"
            />
            {/* Success checkmark overlay */}
            <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-success flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-white fill-success" />
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isLoading}
            className="w-full h-full flex flex-col items-center justify-center gap-1 text-text-muted hover:text-primary hover:bg-primary-50 transition-colors"
          >
            {isLoading ? (
              <span className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Camera className="w-6 h-6" />
                <span className="text-[9px] font-medium">Ambil</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Info & actions */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-1.5">
          <p className="text-sm font-medium text-text leading-tight flex-1 min-w-0">
            {slot.label}
          </p>
          {slot.required && (
            <span className="flex-shrink-0 text-[9px] font-semibold text-danger bg-danger-light px-1.5 py-0.5 rounded-md uppercase tracking-wide">
              Wajib
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isLoading}
            className="flex items-center gap-1.5 text-xs font-medium text-primary bg-primary-light hover:bg-primary/20 px-3 py-1.5 rounded-lg transition-colors"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            {foto ? "Ganti" : "Ambil Foto"}
          </button>
          {foto && (
            <button
              type="button"
              onClick={onRemove}
              className="flex items-center gap-1.5 text-xs font-medium text-danger bg-danger-light hover:bg-danger/20 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
