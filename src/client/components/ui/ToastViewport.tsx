import type { ToastItem } from '../../hooks/ToastContext';
import { CloseIcon } from './Icons';
import { IconButton, StatusBadge } from './Primitives';

type ToastViewportProps = {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
};

export const ToastViewport = ({ toasts, onDismiss }: ToastViewportProps) => {
  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-label="Notifications"
      className="mycelium-toast-viewport"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="mycelium-toast mycelium-panel-raised flex items-center justify-between gap-3 p-3"
        >
          <div className="flex flex-col gap-1">
            <StatusBadge
              tone={toast.tone}
              label={toast.tone === 'success' ? 'Saved' : toast.tone === 'error' ? 'Notice' : 'Update'}
            />
            <p className="text-xs font-medium text-[var(--color-text)]">
              {toast.message}
            </p>
          </div>
          <IconButton
            label="Dismiss notification"
            icon={<CloseIcon size={14} />}
            onClick={() => onDismiss(toast.id)}
          />
        </div>
      ))}
    </div>
  );
};
