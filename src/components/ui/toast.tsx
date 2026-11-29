"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AlertCircle, CheckCircle2, Info, X, XCircle } from "lucide-react";

type Toast = { id: number; title: string; message?: string; type: "success" | "error" | "info" | "warning" };

const ToastCtx = createContext<{
  toast: (t: Omit<Toast, "id">) => void;
} | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto animate-fade-in rounded-xl border bg-white p-3 shadow-lg",
              t.type === "success" && "border-emerald-200",
              t.type === "error" && "border-red-200",
              t.type === "warning" && "border-amber-200",
              t.type === "info" && "border-navy-200",
            )}
          >
            <div className="flex items-start gap-2">
              {t.type === "success" && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
              {t.type === "error" && <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />}
              {t.type === "warning" && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />}
              {t.type === "info" && <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-600" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                {t.message && <p className="mt-0.5 break-words text-xs text-slate-600">{t.message}</p>}
              </div>
              <button
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast harus dipakai di dalam ToastProvider");
  return ctx.toast;
}
