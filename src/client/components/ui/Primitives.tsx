import type { ButtonHTMLAttributes, ReactNode } from 'react';
import {
  AlertCutIcon,
  InfoCircleIcon,
  ShieldCheckIcon,
} from './Icons';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
  children: ReactNode;
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-primary)] text-[var(--color-bg)] border border-[var(--color-primary)] font-semibold hover:bg-[var(--color-primary-hover)] active:opacity-90',
  secondary:
    'bg-[var(--color-surface-raised)] text-[var(--color-text)] border border-[var(--color-border)] font-medium hover:border-[var(--color-secondary)] active:opacity-90',
  ghost:
    'bg-transparent text-[var(--color-text-muted)] border border-transparent hover:text-[var(--color-text)] hover:border-[var(--color-border)]',
  danger:
    'bg-[var(--color-surface-raised)] text-[var(--color-error)] border border-[var(--color-error)] font-medium hover:opacity-95',
};

export const Button = ({
  variant = 'secondary',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}: ButtonProps) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading ? 'true' : undefined}
      className={`mycelium-touch-control inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] text-sm cursor-pointer transition-colors ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'children'> & {
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
};

export const IconButton = ({
  label,
  icon,
  variant = 'ghost',
  type = 'button',
  className = '',
  ...rest
}: IconButtonProps) => {
  return (
    <button
      type={type}
      aria-label={label}
      className={`mycelium-touch-control inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-[var(--radius-md)] cursor-pointer transition-colors ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {icon}
    </button>
  );
};

type CardProps = {
  id?: string;
  raised?: boolean;
  children: ReactNode;
  className?: string;
};

export const Card = ({
  id,
  raised = false,
  children,
  className = '',
}: CardProps) => {
  const surfaceStyle = raised ? 'mycelium-panel-raised p-3.5' : 'mycelium-card p-4 sm:p-5';
  return (
    <div id={id} className={`${surfaceStyle} ${className}`}>
      {children}
    </div>
  );
};

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

type StatusBadgeProps = {
  tone: StatusTone;
  label: string;
};

const toneStyles: Record<StatusTone, { classes: string }> = {
  success: {
    classes:
      'border-[var(--color-success)] text-[var(--color-success)] bg-[var(--color-surface-raised)]',
  },
  warning: {
    classes:
      'border-[var(--color-warning)] text-[var(--color-warning)] bg-[var(--color-surface-raised)]',
  },
  error: {
    classes:
      'border-[var(--color-error)] text-[var(--color-error)] bg-[var(--color-surface-raised)]',
  },
  info: {
    classes:
      'border-[var(--color-secondary)] text-[var(--color-secondary)] bg-[var(--color-surface-raised)]',
  },
  neutral: {
    classes:
      'border-[var(--color-border)] text-[var(--color-text-muted)] bg-[var(--color-surface-raised)]',
  },
};

export const StatusBadge = ({ tone, label }: StatusBadgeProps) => {
  const style = toneStyles[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-xs font-medium ${style.classes}`}
    >
      {tone === 'success' && <ShieldCheckIcon size={13} />}
      {(tone === 'error' || tone === 'warning') && <AlertCutIcon size={13} />}
      {tone === 'info' && <InfoCircleIcon size={13} />}
      {tone === 'neutral' && (
        <span aria-hidden="true" className="font-mono">
          ·
        </span>
      )}
      <span>{label}</span>
    </span>
  );
};

type SkeletonProps = {
  className?: string;
};

export const SkeletonLine = ({ className = 'h-4 w-40' }: SkeletonProps) => (
  <div className={`mycelium-skeleton ${className}`} aria-hidden="true" />
);

export const SkeletonBlock = ({ className = 'h-32 w-full' }: SkeletonProps) => (
  <div className={`mycelium-skeleton ${className}`} aria-hidden="true" />
);

type EmptyStateProps = {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
};

export const EmptyState = ({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) => {
  return (
    <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4 text-left">
      <div className="flex items-start gap-2.5">
        {icon !== undefined && (
          <span aria-hidden="true" className="text-[var(--color-text-muted)] mt-0.5">
            {icon}
          </span>
        )}
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{description}</p>
          {action !== undefined && <div className="mt-3">{action}</div>}
        </div>
      </div>
    </div>
  );
};

type ErrorPanelProps = {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
};

export const ErrorPanel = ({
  title = 'Unable to complete action',
  message,
  onRetry,
  retryLabel = 'Try again',
}: ErrorPanelProps) => {
  return (
    <Card className="border-[var(--color-error)]">
      <div role="alert" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--color-text)] flex items-center gap-2">
            <AlertCutIcon size={18} className="text-[var(--color-error)]" />
            <span>{title}</span>
          </h2>
          <StatusBadge tone="error" label="Action needed" />
        </div>
        <p className="text-sm text-[var(--color-text-muted)]">{message}</p>
        {onRetry && (
          <div>
            <Button variant="secondary" onClick={onRetry}>
              {retryLabel}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
};

type MetricCardProps = {
  label: string;
  value: string;
  description?: string;
  tone?: 'primary' | 'secondary' | 'accent' | 'neutral';
};

const metricValueColor: Record<NonNullable<MetricCardProps['tone']>, string> = {
  primary: 'text-[var(--color-primary)]',
  secondary: 'text-[var(--color-secondary)]',
  accent: 'text-[var(--color-accent)]',
  neutral: 'text-[var(--color-text)]',
};

export const MetricCard = ({
  label,
  value,
  description,
  tone = 'neutral',
}: MetricCardProps) => {
  return (
    <div className="mycelium-panel-raised px-3 py-2.5">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-text-muted)]">
        {label}
      </dt>
      <dd className={`mt-0.5 text-base font-bold ${metricValueColor[tone]}`}>
        {value}
      </dd>
      {description !== undefined && (
        <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
          {description}
        </p>
      )}
    </div>
  );
};

type FormFieldProps = {
  htmlFor: string;
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
};

export const FormField = ({
  htmlFor,
  label,
  hint,
  error = null,
  children,
}: FormFieldProps) => {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="text-xs font-semibold text-[var(--color-text)]"
      >
        {label}
      </label>
      {hint !== undefined && (
        <p id={`${htmlFor}-hint`} className="text-xs text-[var(--color-text-muted)]">
          {hint}
        </p>
      )}
      {children}
      {error !== null && (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="text-xs font-medium text-[var(--color-error)]"
        >
          {error}
        </p>
      )}
    </div>
  );
};

type NotFoundStateProps = {
  title?: string;
  message?: string;
  onAction?: () => void;
  actionLabel?: string;
};

export const NotFoundState = ({
  title = 'Section not found',
  message = 'Return to today’s MYCELIUM network challenge or explore the weekly colony.',
  onAction,
  actionLabel = 'Return to Daily Challenge',
}: NotFoundStateProps) => {
  return (
    <Card>
      <EmptyState
        title={title}
        description={message}
        icon={<InfoCircleIcon size={18} />}
        action={
          onAction ? (
            <Button variant="primary" onClick={onAction}>
              {actionLabel}
            </Button>
          ) : undefined
        }
      />
    </Card>
  );
};
