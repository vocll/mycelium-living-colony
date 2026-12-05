import { useContext } from 'react';
import { ToastContext, type ToastContextValue } from './ToastContext';

const noopToastContext: ToastContextValue = {
  toasts: [],
  pushToast: () => undefined,
  dismissToast: () => undefined,
};

/**
 * Consumes ToastProvider when mounted (or safely no-ops in isolated component tests).
 */
export const useToast = (): ToastContextValue => {
  return useContext(ToastContext) ?? noopToastContext;
};
