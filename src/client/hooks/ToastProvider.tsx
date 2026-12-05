import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { StatusTone } from '../components/ui/Primitives';
import { ToastViewport } from '../components/ui/ToastViewport';
import { ToastContext, type ToastItem } from './ToastContext';

type ToastProviderProps = {
  children: ReactNode;
  autoDismissMs?: number;
};

/**
 * Manages transient non-blocking notifications cleanly while cleaning up
 * auto-dismiss timers on close or unmount.
 */
export const ToastProvider = ({
  children,
  autoDismissMs = 4500,
}: ToastProviderProps) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const seqRef = useRef(0);

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (tone: StatusTone, message: string) => {
      seqRef.current += 1;
      const id = `toast-${seqRef.current}`;
      setToasts((prev) => [...prev.slice(-2), { id, tone, message }]);

      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, autoDismissMs);
      timersRef.current.set(id, timer);
    },
    [autoDismissMs]
  );

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      for (const timer of activeTimers.values()) {
        window.clearTimeout(timer);
      }
      activeTimers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ toasts, pushToast, dismissToast }),
    [toasts, pushToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
};
