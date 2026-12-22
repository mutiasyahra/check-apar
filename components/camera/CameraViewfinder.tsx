"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from "react";
import {
  Camera,
  RefreshCw,
  Upload,
  CheckCircle2,
  Zap,
  ZapOff,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface CameraViewfinderRef {
  capturePhoto: () => void;
  toggleTorch: () => void;
  flipCamera: () => void;
  openGallery: () => void;
  hasCamera: boolean | null;
  isTorchOn: boolean;
  torchSupported: boolean;
}

interface CameraViewfinderProps {
  onCapturePhoto: (base64: string) => void;
  capturedPhoto?: string | null;
  onBarcodeDetected?: (code: string) => void;
}

export const CameraViewfinder = forwardRef<
  CameraViewfinderRef,
  CameraViewfinderProps
>(function CameraViewfinder(
  { onCapturePhoto, capturedPhoto, onBarcodeDetected },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);

  const [hasCamera, setHasCamera] = useState<boolean | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment",
  );
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isShutterFlashing, setIsShutterFlashing] = useState(false);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);

  // Start camera stream
  const startCamera = useCallback(async () => {
    const requestId = ++cameraRequestRef.current;
    setIsLoading(true);
    setCameraError(null);

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setHasCamera(false);
        setCameraError(
          window.isSecureContext
            ? "Kamera tidak didukung di peramban ini. Coba unggah foto dari galeri."
            : "Akses kamera memerlukan HTTPS. Buka aplikasi melalui alamat HTTPS, atau localhost saat pengembangan.",
        );
        return;
      }

      const newStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (requestId !== cameraRequestRef.current) {
        newStream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = newStream;
      setStream(newStream);
      setHasCamera(true);

      if (videoRef.current) {
        videoRef.current.srcObject = newStream;
        videoRef.current.play().catch(() => {});
      }

      // Check torch capability
      const track = newStream.getVideoTracks()[0];
      const capabilities = (track.getCapabilities?.() || {}) as Record<
        string,
        unknown
      >;
      if ("torch" in capabilities) {
        setTorchSupported(true);
      } else {
        setTorchSupported(false);
      }
    } catch (error) {
      if (requestId !== cameraRequestRef.current) return;

      const errorName = error instanceof Error ? error.name : "";
      setHasCamera(false);
      if (errorName === "NotAllowedError" || errorName === "SecurityError") {
        setCameraError(
          "Izin kamera ditolak. Aktifkan izin kamera untuk situs ini di pengaturan browser, lalu coba lagi.",
        );
      } else if (errorName === "NotFoundError") {
        setCameraError("Kamera tidak ditemukan di perangkat ini.");
      } else if (errorName === "NotReadableError" || errorName === "AbortError") {
        setCameraError(
          "Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut, lalu coba lagi.",
        );
      } else {
        setCameraError(
          "Kamera tidak dapat dibuka. Periksa izin kamera browser atau unggah foto dari galeri.",
        );
      }
    } finally {
      if (requestId === cameraRequestRef.current) {
        setIsLoading(false);
      }
    }
  }, [facingMode]);

  useEffect(() => {
    if (!capturedPhoto) {
      void startCamera();
    }
    return () => {
      cameraRequestRef.current += 1;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [capturedPhoto, startCamera]);

  // Synchronize stream with video element whenever stream changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      video.play().catch(() => {});
    } else {
      video.srcObject = null;
    }
  }, [stream]);

  // Barcode / QR Code detector loop
  useEffect(() => {
    if (!hasCamera || capturedPhoto || !onBarcodeDetected) return;

    let intervalId: NodeJS.Timeout;
    if (typeof window !== "undefined" && "BarcodeDetector" in window) {
      try {
        const BarcodeClass = (
          window as unknown as {
            BarcodeDetector: new (opts: { formats: string[] }) => {
              detect: (
                el: HTMLVideoElement,
              ) => Promise<{ rawValue?: string }[]>;
            };
          }
        ).BarcodeDetector;

        const detector = new BarcodeClass({
          formats: ["qr_code", "code_128", "code_39", "ean_13"],
        });

        intervalId = setInterval(async () => {
          if (videoRef.current && videoRef.current.readyState === 4) {
            try {
              const barcodes = await detector.detect(videoRef.current);
              if (barcodes.length > 0) {
                const val = barcodes[0].rawValue?.trim();
                if (val && val !== detectedCode) {
                  setDetectedCode(val);
                  onBarcodeDetected(val);
                }
              }
            } catch {
              // Ignore detection glitches
            }
          }
        }, 600);
      } catch {
        // Fallback
      }
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [hasCamera, capturedPhoto, onBarcodeDetected, detectedCode]);

  // Toggle Flashlight/Torch
  const toggleTorch = async () => {
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    try {
      const nextState = !torchOn;
      // @ts-expect-error torch is experimental MediaTrackConstraints
      await track.applyConstraints({ advanced: [{ torch: nextState }] });
      setTorchOn(nextState);
    } catch {
      setTorchOn(false);
    }
  };

  // Flip Camera front/back
  const flipCamera = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  // Capture frame to canvas & invoke callback
  const capturePhoto = useCallback(() => {
    if (!hasCamera) {
      fileInputRef.current?.click();
      return;
    }

    if (!videoRef.current || !canvasRef.current) return;

    setIsShutterFlashing(true);
    setTimeout(() => setIsShutterFlashing(false), 200);

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      onCapturePhoto(dataUrl);
    }
  }, [hasCamera, onCapturePhoto]);

  // Handle File Upload from device
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      onCapturePhoto(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Expose imperative methods to parent
  useImperativeHandle(ref, () => ({
    capturePhoto,
    toggleTorch,
    flipCamera,
    openGallery: () => fileInputRef.current?.click(),
    hasCamera,
    isTorchOn: torchOn,
    torchSupported,
  }));

  return (
    <div className="relative w-full h-full bg-[#121E1D] overflow-hidden">
      {/* Hidden Canvas */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Hidden File Input for Gallery / Album Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileUpload}
      />

      {/* Shutter White Flash effect */}
      <div
        className={cn(
          "absolute inset-0 bg-white z-30 pointer-events-none transition-opacity duration-150",
          isShutterFlashing ? "opacity-90" : "opacity-0",
        )}
      />

      {/* Live Camera Video Stream - Permanently mounted to eliminate race conditions and black screen */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        onLoadedMetadata={() => setIsLoading(false)}
        className={cn(
          "absolute inset-0 w-full h-full object-cover z-0 transition-opacity duration-300",
          hasCamera && !capturedPhoto ? "opacity-100" : "opacity-0 pointer-events-none",
        )}
      />

      {/* Captured Photo Preview */}
      {capturedPhoto && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 backdrop-blur-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={capturedPhoto}
            alt="Foto APAR Terambil"
            className="w-full h-full object-cover"
          />

          {/* Photo Status Indicator */}
          <div className="absolute top-3 right-3 z-20">
            <span className="flex items-center gap-1.5 bg-success text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg border border-white/20">
              <CheckCircle2 className="w-3.5 h-3.5" /> Foto Terambil
            </span>
          </div>
        </div>
      )}

      {/* Fallback / Loading Overlay when Camera stream is not ready */}
      {!capturedPhoto && (!hasCamera || (isLoading && !stream)) && (
        <div className="absolute inset-0 z-0 flex flex-col items-center justify-center p-6 text-center text-white/90 bg-gradient-to-b from-[#243E3D] to-[#121E1D]">
          <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center mb-3 text-white/70 border border-white/10">
            {isLoading ? (
              <RefreshCw className="w-7 h-7 animate-spin text-primary" />
            ) : (
              <Camera className="w-7 h-7" />
            )}
          </div>
          <p className="text-sm font-bold mb-1">
            {isLoading ? "Menghubungkan ke kamera..." : "Kamera belum tersedia"}
          </p>
          <p className="text-xs text-white/70 max-w-[240px] mb-4">
            {isLoading
              ? "Menyiapkan tampilan kamera..."
              : cameraError || "Coba lagi atau unggah foto dari galeri."}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {!isLoading && (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="bg-primary hover:bg-primary-dark text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-2 shadow-lg shadow-primary/30 transition-all active:scale-95"
              >
                <RefreshCw className="w-4 h-4" /> Coba Lagi
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-2 border border-white/20 transition-all active:scale-95"
            >
              <Upload className="w-4 h-4" /> Buka Galeri
            </button>
          </div>
        </div>
      )}

      {/* Viewfinder Reticle & Laser Guide (Centered in spacious camera area, ending comfortably above bottom dock) */}
      {!capturedPhoto && (
        <div className="absolute top-16 bottom-24 left-0 right-0 z-10 pointer-events-none flex flex-col items-center justify-center p-4">
          <div className="relative w-4/5 max-w-[260px] max-h-[260px] aspect-square border-2 border-dashed border-white/35 rounded-3xl flex items-center justify-center overflow-hidden">
            {/* Corner brackets */}
            <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-primary rounded-tl-xl shadow-xs" />
            <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-primary rounded-tr-xl shadow-xs" />
            <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-primary rounded-bl-xl shadow-xs" />
            <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-primary rounded-br-xl shadow-xs" />

            {/* Target Guidance Badge at TOP of reticle */}
            <div className="absolute top-3 flex flex-col items-center">
              <span className="text-[9px] tracking-wider font-extrabold text-white/90 uppercase bg-black/60 backdrop-blur-xs px-2.5 py-0.5 rounded-full border border-white/15 shadow-md">
                Arahkan ke Tabung APAR
              </span>
            </div>

            {/* Animated Laser Scanning Line */}
            <div className="w-full h-0.5 bg-primary/90 shadow-[0_0_10px_#4ECDC4] animate-pulse" />
          </div>
        </div>
      )}

      {/* Floating Side Tools (Senter, Flip, Upload) - Compact Right Edge */}
      {!capturedPhoto && (
        <div className="absolute right-3 top-3 z-30 flex flex-col gap-2">
          {/* Flashlight / Senter */}
          {torchSupported && (
            <button
              type="button"
              onClick={toggleTorch}
              className={cn(
                "w-9 h-9 rounded-xl flex items-center justify-center backdrop-blur-md shadow-xl transition-all active:scale-90",
                torchOn
                  ? "bg-warning text-black ring-2 ring-warning/60 shadow-warning/50"
                  : "bg-black/60 hover:bg-black/80 text-white border border-white/20",
              )}
              aria-label="Senter"
              title={torchOn ? "Matikan Senter" : "Nyalakan Senter"}
            >
              {torchOn ? (
                <Zap className="w-4 h-4 fill-current" />
              ) : (
                <ZapOff className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Flip Camera */}
          {hasCamera && (
            <button
              type="button"
              onClick={flipCamera}
              className="w-9 h-9 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md flex items-center justify-center text-white border border-white/20 shadow-xl transition-all active:scale-90"
              aria-label="Balik Kamera"
              title="Ganti Kamera Depan / Belakang"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}

          {/* Upload from Gallery / Files */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-9 h-9 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md flex items-center justify-center text-white border border-white/20 shadow-xl transition-all active:scale-90"
            aria-label="Upload Foto"
            title="Unggah Foto dari Galeri"
          >
            <Upload className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
});
