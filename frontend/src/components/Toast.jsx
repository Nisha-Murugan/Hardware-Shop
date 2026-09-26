import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FiCheckCircle, FiAlertCircle, FiInfo, FiX } from 'react-icons/fi';

const ToastContext = createContext(null);

// Global bus so any file can call toast.success/error/info without a hook.
// ToastProvider subscribes to it on mount.
const listeners = new Set();
function emit(message, type = 'info', duration) {
  if (!message) return;
  if (listeners.size === 0) {
    // No provider mounted (should not happen after App wiring) — avoid silent loss.
    try { alert(message); } catch { /* noop */ }
    return;
  }
  listeners.forEach((fn) => fn(message, type, duration));
}

export const toast = {
  show: (message, type) => emit(message, type || 'info'),
  success: (message, duration) => emit(message, 'success', duration),
  error: (message, duration) => emit(message, 'error', duration),
  info: (message, duration) => emit(message, 'info', duration),
};

let toastId = 0;

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) return toast;
  return ctx;
}

const TYPE_STYLES = {
  success: {
    wrap: 'border-green-200 bg-green-50',
    icon: 'text-green-600',
    text: 'text-green-800',
    close: 'text-green-400 hover:text-green-600',
    Icon: FiCheckCircle,
  },
  error: {
    wrap: 'border-red-200 bg-red-50',
    icon: 'text-red-500',
    text: 'text-red-700',
    close: 'text-red-400 hover:text-red-600',
    Icon: FiAlertCircle,
  },
  info: {
    wrap: 'border-amber-200 bg-amber-50',
    icon: 'text-amber-600',
    text: 'text-amber-800',
    close: 'text-amber-400 hover:text-amber-600',
    Icon: FiInfo,
  },
};

function ToastItem({ toast, onClose }) {
  const style = TYPE_STYLES[toast.type] || TYPE_STYLES.info;
  const { Icon } = style;
  return (
    <div
      className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-sm animate-slide-fade-in ${style.wrap}`}
      role="alert"
    >
      <Icon className={`mt-0.5 text-lg shrink-0 ${style.icon}`} />
      <p className={`flex-1 text-sm font-medium ${style.text}`}>{toast.message}</p>
      <button
        className={`cursor-pointer transition-colors ${style.close}`}
        onClick={() => onClose(toast.id)}
        aria-label="Dismiss"
      >
        <FiX />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (timers.current[id]) {
      clearTimeout(timers.current[id]);
      delete timers.current[id];
    }
  }, []);

  const push = useCallback(
    (message, type = 'info', duration = 3500) => {
      if (!message) return;
      const id = ++toastId;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      timers.current[id] = setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      show: (message, type) => push(message, type || 'info'),
      success: (message, duration) => push(message, 'success', duration),
      error: (message, duration) => push(message, 'error', duration),
      info: (message, duration) => push(message, 'info', duration),
    }),
    [push]
  );

  useEffect(() => {
    listeners.add(push);
    return () => { listeners.delete(push); };
  }, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Global toaster — top-right, above modals */}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-full max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onClose={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export default ToastProvider;
