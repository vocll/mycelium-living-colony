// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../hooks/ToastProvider';
import { useToast } from '../../hooks/useToast';
import { CloseIcon } from './Icons';
import {
  FormField,
  IconButton,
  MetricCard,
  NotFoundState,
} from './Primitives';
import {
  formatCount,
  formatRankBadge,
  formatSubmittedUtcTime,
  formatVulnerabilityMetric,
} from './formatters';

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

const ToastTrigger = () => {
  const { pushToast } = useToast();
  return (
    <button
      type="button"
      onClick={() => pushToast('success', 'Saved solution cleanly.')}
    >
      Trigger Toast
    </button>
  );
};

describe('Design System primitives, formatters & Toast lifecycle (DS-04 to DS-12)', () => {
  it('formats metrics honestly without real-world percentage claims', () => {
    expect(formatVulnerabilityMetric(2)).toBe('V = 2');
    expect(formatVulnerabilityMetric(null)).toBe('—');
    expect(formatVulnerabilityMetric(0)).not.toContain('%');
    expect(formatRankBadge(1)).toBe('#1');
    expect(formatRankBadge(null)).toBe('Unranked');
    expect(formatCount(1250)).toBe('1,250');
    expect(formatSubmittedUtcTime(Date.parse('2026-12-05T12:34:00.000Z'))).toBe(
      '12:34 UTC'
    );
  });

  it('renders IconButton, MetricCard, FormField, and NotFoundState accessibly', () => {
    const onBack = vi.fn();
    render(
      <div>
        <IconButton label="Close panel" icon={<CloseIcon size={14} />} />
        <dl>
          <MetricCard
            label="Colony Vulnerability"
            value={formatVulnerabilityMetric(2)}
            description="Single-edge failure score"
            tone="accent"
          />
        </dl>
        <FormField
          htmlFor="demo-field"
          label="Connection Edge"
          hint="Select one eligible link"
          error="Please pick an edge"
        >
          <input id="demo-field" aria-describedby="demo-field-hint demo-field-error" />
        </FormField>
        <NotFoundState onAction={onBack} />
      </div>
    );

    expect(screen.getByRole('button', { name: 'Close panel' })).toBeTruthy();
    expect(screen.getByText('V = 2')).toBeTruthy();
    expect(screen.getByLabelText('Connection Edge')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Please pick an edge');

    fireEvent.click(screen.getByRole('button', { name: 'Return to Daily Challenge' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('manages Toast creation, manual dismissal, and auto-dismiss cleanup', () => {
    vi.useFakeTimers();

    render(
      <ToastProvider autoDismissMs={3000}>
        <ToastTrigger />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Toast' }));
    expect(screen.getByText('Saved solution cleanly.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
    expect(screen.queryByText('Saved solution cleanly.')).toBeNull();

    // Auto-dismiss timer test
    fireEvent.click(screen.getByRole('button', { name: 'Trigger Toast' }));
    expect(screen.getByText('Saved solution cleanly.')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(3100);
    });
    expect(screen.queryByText('Saved solution cleanly.')).toBeNull();
  });
});
