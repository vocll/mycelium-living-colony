import { useEffect, useState } from 'react';
import {
  SIMULATION_DISCLOSURE,
  describeValidationOutcome,
} from '../../shared/graph-utils';
import type { NetworkChallenge, ValidationResult } from '../../shared/types';
import { Button, Card, StatusBadge } from './ui/Primitives';

type FailureSimulationProps = {
  challenge: NetworkChallenge;
  validationResult: ValidationResult | null;
  testing: boolean;
  delayedLoading: boolean;
  disabled?: boolean;
  onTestNetwork: () => void;
};

const detectReducedMotion = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

/**
 * Triggers authoritative single-edge cut verification and renders either the
 * first cut-failure recovery report or verified network confirmation.
 */
export const FailureSimulation = ({
  challenge,
  validationResult,
  testing,
  delayedLoading,
  disabled = false,
  onTestNetwork,
}: FailureSimulationProps) => {
  const [reducedMotion, setReducedMotion] = useState<boolean>(detectReducedMotion);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const summary =
    validationResult !== null
      ? describeValidationOutcome(challenge, validationResult)
      : null;

  return (
    <Card className="bg-[var(--color-surface)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--color-text)]">
            Single-Edge Cut Check
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            Tests removing every active link one by one on the server.
          </p>
        </div>

        <Button
          variant="primary"
          disabled={disabled || testing}
          onClick={onTestNetwork}
        >
          {delayedLoading ? 'Testing cuts…' : 'Test the Network'}
        </Button>
      </div>

      {summary && validationResult && (
        <div
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
          className={`mt-3 rounded-[var(--radius-md)] border p-3 ${
            validationResult.valid
              ? 'border-[var(--color-success)] bg-[var(--color-surface-raised)] mycelium-win-banner'
              : 'border-[var(--color-error)] bg-[var(--color-surface-raised)]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={
                validationResult.valid ? 'inline-flex mycelium-win-badge' : 'inline-flex'
              }
            >
              <StatusBadge
                tone={validationResult.valid ? 'success' : 'error'}
                label={
                  validationResult.valid
                    ? 'Resilient Network Verified'
                    : 'Cut Vulnerability Found'
                }
              />
            </span>
            <span className="text-xs text-[var(--color-text-muted)]">
              Server Cost: {validationResult.totalCost} / {challenge.individualBudget}
            </span>
          </div>

          <p className="mt-2 text-sm text-[var(--color-text)]">{summary.message}</p>

          {!validationResult.valid && validationResult.failedEdgeId && (
            <div className="mt-2 flex flex-col gap-1 text-xs text-[var(--color-text-muted)]">
              <p>
                <strong>Step 1 (Cut simulated):</strong> Edge{' '}
                <code className="font-mono text-[var(--color-error)]">
                  {validationResult.failedEdgeId}
                </code>
                {validationResult.disconnectedTarget
                  ? ` severed reachability to ${summary.disconnectedTargetLabel ?? validationResult.disconnectedTarget}.`
                  : ' severed critical target connectivity.'}
              </p>
              <p>
                <strong>Step 2 (Recover):</strong> Add an alternate path to{' '}
                {summary.disconnectedTargetLabel ?? 'every target'} within budget{' '}
                {challenge.individualBudget}, then run Test the Network again.
              </p>
            </div>
          )}

          <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
            {SIMULATION_DISCLOSURE}
          </p>
        </div>
      )}
    </Card>
  );
};
