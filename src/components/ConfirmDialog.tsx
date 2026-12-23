import { useEffect } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";

export interface ConfirmRequest {
  title: string;
  message: string;
  detail?: string;
  confirmLabel?: string;
  onConfirm: () => void;
}

export default function ConfirmDialog({
  request,
  onClose,
}: {
  request: ConfirmRequest | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [request, onClose]);

  if (!request) return null;

  const confirm = () => {
    const action = request.onConfirm;
    onClose();
    action();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
    >
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 animate-slide-up">
        <div className="flex items-start gap-3">
          <span className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </span>

          <div className="min-w-0 flex-1">
            <h2 id="confirm-title" className="text-base font-extrabold text-slate-900">
              {request.title}
            </h2>
            <p className="text-sm text-slate-500 mt-1">{request.message}</p>
            {request.detail && (
              <p className="mt-2 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs font-mono text-slate-600 break-words">
                {request.detail}
              </p>
            )}
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:bg-slate-100 flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-[11px] text-slate-400">This action cannot be undone.</p>

        <div className="flex gap-2 mt-5">
          <button
            onClick={onClose}
            className="flex-1 h-10 rounded-lg border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>

          <button
            onClick={confirm}
            autoFocus
            className="flex-1 h-10 rounded-lg bg-red-600 text-white text-sm font-bold hover:bg-red-700 flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            {request.confirmLabel || "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
