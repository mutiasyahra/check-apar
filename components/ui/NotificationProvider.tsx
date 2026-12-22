"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

type NotificationTone = "success" | "error" | "warning" | "info";

interface NotificationAction {
  label: string;
  onClick: () => void;
}

interface NotificationItem {
  id: number;
  message: string;
  tone: NotificationTone;
  action?: NotificationAction;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
}

interface Confirmation extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

interface NotificationContextValue {
  notify: (
    message: string,
    tone?: NotificationTone,
    action?: NotificationAction,
  ) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const NotificationContext = createContext<NotificationContextValue | null>(
  null,
);

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      "useNotification harus digunakan di dalam NotificationProvider.",
    );
  }
  return context;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const nextId = useRef(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const dismiss = useCallback((id: number) => {
    setNotifications((items) => items.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (
      message: string,
      tone: NotificationTone = "info",
      action?: NotificationAction,
    ) => {
      const id = ++nextId.current;
      setNotifications((items) => [
        ...items.slice(-2),
        { id, message, tone, action },
      ]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss],
  );

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setConfirmation({
          ...options,
          confirmLabel: options.confirmLabel || "Lanjutkan",
          cancelLabel: options.cancelLabel || "Batal",
          resolve,
        });
      }),
    [],
  );

  const finishConfirmation = (confirmed: boolean) => {
    confirmation?.resolve(confirmed);
    setConfirmation(null);
  };

  return (
    <NotificationContext.Provider value={{ notify, confirm }}>
      {children}
      <div className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[100] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2">
        {notifications.map((notification) => {
          const Icon =
            notification.tone === "success"
              ? CheckCircle2
              : notification.tone === "error" || notification.tone === "warning"
                ? AlertTriangle
                : Info;
          const toneClasses =
            notification.tone === "success"
              ? "border-success/30 text-success"
              : notification.tone === "error"
                ? "border-danger/30 text-danger"
                : notification.tone === "warning"
                  ? "border-warning/40 text-amber-800"
                  : "border-primary/30 text-primary-dark";
          const iconClasses =
            notification.tone === "success"
              ? "bg-success/15 text-success"
              : notification.tone === "error"
                ? "bg-danger/15 text-danger"
                : notification.tone === "warning"
                  ? "bg-warning/20 text-amber-800"
                  : "bg-primary/15 text-primary-dark";

          return (
            <div
              key={notification.id}
              role={notification.tone === "error" ? "alert" : "status"}
              className={cn(
                "pointer-events-auto flex items-start gap-2 rounded-xl border bg-card p-3 shadow-xl animate-in slide-in-from-top-2 duration-200",
                toneClasses,
              )}
            >
              <span
                className={cn(
                  "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                  iconClasses,
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <p className="min-w-0 flex-1 break-words text-xs font-medium leading-relaxed text-text">
                {notification.message}
              </p>
              {notification.action && (
                <button
                  type="button"
                  onClick={() => {
                    notification.action?.onClick();
                    dismiss(notification.id);
                  }}
                  className="min-h-8 shrink-0 rounded-lg px-2 text-[11px] font-bold text-primary hover:bg-primary-light"
                >
                  {notification.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(notification.id)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-text-muted hover:bg-surface hover:text-text"
                aria-label="Tutup notifikasi"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      {confirmation && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="notification-confirm-title"
            aria-describedby="notification-confirm-message"
            className="w-full max-w-sm rounded-2xl border border-border bg-card p-4 shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                  confirmation.tone === "danger"
                    ? "bg-danger-light text-danger"
                    : "bg-primary-light text-primary",
                )}
              >
                {confirmation.tone === "danger" ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <Info className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0 pt-0.5">
                <h2
                  id="notification-confirm-title"
                  className="text-sm font-bold text-text"
                >
                  {confirmation.title}
                </h2>
                <p
                  id="notification-confirm-message"
                  className="mt-1 text-xs leading-relaxed text-text-secondary"
                >
                  {confirmation.message}
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => finishConfirmation(false)}
              >
                {confirmation.cancelLabel}
              </Button>
              <Button
                variant={confirmation.tone === "danger" ? "danger" : "primary"}
                size="sm"
                onClick={() => finishConfirmation(true)}
              >
                {confirmation.confirmLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </NotificationContext.Provider>
  );
}
