import { ErrorPanel } from './ui/Primitives';

type ErrorStateProps = {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
};

/**
 * Delegates error presentation to shared ErrorPanel primitive.
 */
export const ErrorState = ({
  title = 'Unable to sync with colony server',
  message,
  onRetry,
  retryLabel = 'Try again',
}: ErrorStateProps) => {
  return (
    <ErrorPanel
      title={title}
      message={message}
      {...(onRetry !== undefined ? { onRetry } : {})}
      retryLabel={retryLabel}
    />
  );
};
