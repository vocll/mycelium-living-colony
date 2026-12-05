import { type FormEvent, useId, useRef, useState } from 'react';
import type { NetworkEdge, NetworkNode } from '../../shared/types';
import { Button, EmptyState, StatusBadge } from './ui/Primitives';

type ContributionFormProps = {
  eligibleEdges: NetworkEdge[];
  nodes: NetworkNode[];
  supportCounts: Record<string, number>;
  hasVerifiedSolve: boolean;
  hasContributedThisWeek: boolean;
  contributing: boolean;
  contributionError: string | null;
  pendingRetryEdgeId: string | null;
  onSubmitContribution: (edgeId: string) => void;
};

/**
 * Accessible weekly reinforcement proposal form obeying WCAG form validation rules:
 * never flags errors prematurely before interaction, validates on submit,
 * and moves focus to the inline error banner when selection is missing.
 */
export const ContributionForm = ({
  eligibleEdges,
  nodes,
  supportCounts,
  hasVerifiedSolve,
  hasContributedThisWeek,
  contributing,
  contributionError,
  pendingRetryEdgeId,
  onSubmitContribution,
}: ContributionFormProps) => {
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const headingId = useId();
  const errorId = useId();
  const errorRef = useRef<HTMLParagraphElement | null>(null);

  const labelForNode = (nodeId: string): string => {
    return nodes.find((node) => node.id === nodeId)?.label ?? nodeId;
  };

  if (eligibleEdges.length === 0) {
    return (
      <EmptyState
        title="No eligible weekly reinforcements"
        description="This week’s universe has no open candidate links to reinforce."
      />
    );
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedEdgeId) {
      setValidationError(
        'Select one eligible reinforcement link before proposing it to the colony.'
      );
      window.setTimeout(() => errorRef.current?.focus(), 0);
      return;
    }
    setValidationError(null);
    onSubmitContribution(selectedEdgeId);
  };

  const disabledForState = hasContributedThisWeek || !hasVerifiedSolve;

  return (
    <form
      aria-labelledby={headingId}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id={headingId} className="text-sm font-semibold text-[var(--color-text)]">
          Propose Weekly Reinforcement
        </h4>
        {hasContributedThisWeek ? (
          <StatusBadge tone="success" label="Weekly vote recorded" />
        ) : hasVerifiedSolve ? (
          <StatusBadge tone="info" label="1 vote unlocked" />
        ) : (
          <StatusBadge tone="warning" label="Verify daily puzzle first" />
        )}
      </div>

      {!hasVerifiedSolve && !hasContributedThisWeek && (
        <p className="text-xs text-[var(--color-text-muted)]">
          Verify and submit today’s daily puzzle above to unlock your one-per-week colony vote.
        </p>
      )}

      <fieldset disabled={disabledForState || contributing} className="m-0 border-0 p-0">
        <legend className="text-xs font-medium text-[var(--color-text-muted)] mb-2">
          Choose one eligible link ({eligibleEdges.length} available)
        </legend>

        <div className="flex flex-col gap-2">
          {eligibleEdges.map((edge) => {
            const radioId = `contrib-${edge.id}`;
            const votes = supportCounts[edge.id] ?? 0;
            const checked = selectedEdgeId === edge.id;
            return (
              <label
                key={edge.id}
                htmlFor={radioId}
                className={`flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--radius-md)] border px-3 py-2 text-sm cursor-pointer transition-colors ${
                  checked
                    ? 'border-[var(--color-primary)] bg-[var(--color-surface)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <input
                    id={radioId}
                    type="radio"
                    name="communityEdge"
                    value={edge.id}
                    checked={checked}
                    aria-invalid={validationError !== null ? 'true' : undefined}
                    aria-describedby={validationError !== null ? errorId : undefined}
                    onChange={() => {
                      setSelectedEdgeId(edge.id);
                      if (validationError !== null) {
                        setValidationError(null);
                      }
                    }}
                  />
                  <span>
                    <strong className="text-[var(--color-text)]">
                      {labelForNode(edge.from)} ↔ {labelForNode(edge.to)}
                    </strong>{' '}
                    <span className="text-xs text-[var(--color-text-muted)]">
                      ({edge.id}, cost {edge.cost})
                    </span>
                  </span>
                </span>
                <span className="text-xs font-medium text-[var(--color-secondary)]">
                  {votes} {votes === 1 ? 'vote' : 'votes'}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {validationError && (
        <p
          id={errorId}
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="text-xs font-medium text-[var(--color-error)]"
        >
          [!] {validationError}
        </p>
      )}

      {contributionError && (
        <p role="alert" className="text-xs font-medium text-[var(--color-error)]">
          [!] {contributionError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          variant="primary"
          disabled={disabledForState || contributing}
        >
          {contributing
            ? 'Proposing reinforcement…'
            : pendingRetryEdgeId !== null && pendingRetryEdgeId === selectedEdgeId
              ? 'Retry Proposal (Same ID)'
              : 'Contribute Weekly Vote'}
        </Button>
      </div>
    </form>
  );
};
