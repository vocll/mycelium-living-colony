import { createContext } from 'react';
import type { StatusTone } from '../components/ui/Primitives';

export type ToastItem = {
  id: string;
  tone: StatusTone;
  message: string;
};

export type ToastContextValue = {
  toasts: ToastItem[];
  pushToast: (tone: StatusTone, message: string) => void;
  dismissToast: (id: string) => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);
