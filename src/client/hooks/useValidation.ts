import { useRef, useState } from 'react';
import { describeValidationOutcome } from '../../shared/graph-utils';
import type { ValidationResult } from '../../shared/types';
import { ApiError, validateNetwork } from '../services/api';
import { useGameStore } from './useGameStore';

export type ValidationHookState = {
  testing: boolean;
  delayedLoading: boolean;
  validationResult: ValidationResult | null;
  runValidation: () => Promise<ValidationResult | null>;
};

/**
 * Triggers authoritative server single-edge failure testing with duplicate
 * request protection and delayed (>200ms) loading indicator suppression.
 */
export const useValidation = (): ValidationHookState => {
  const { store, dispatch } = useGameStore();
  const { challenge, selectedEdgeIds, validationResult } = store.present;
  const [testing, setTesting] = useState(false);
  const [delayedLoading, setDelayedLoading] = useState(false);
  const inFlightRef = useRef(false);

  const runValidation = async (): Promise<ValidationResult | null> => {
    if (!challenge || inFlightRef.current) {
      return null;
    }

    inFlightRef.current = true;
    setTesting(true);
    dispatch({ type: 'CLEAR_ERROR' });

    const delayTimer = window.setTimeout(() => {
      setDelayedLoading(true);
    }, 200);

    try {
      const response = await validateNetwork(challenge.id, selectedEdgeIds);
      dispatch({ type: 'SET_VALIDATION', result: response.result });
      const summary = describeValidationOutcome(challenge, response.result);
      dispatch({ type: 'ANNOUNCE', message: summary.message });
      return response.result;
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : 'Network check failed. Your selections were preserved — please retry.';
      dispatch({ type: 'SET_ERROR', message });
      return null;
    } finally {
      window.clearTimeout(delayTimer);
      inFlightRef.current = false;
      setTesting(false);
      setDelayedLoading(false);
    }
  };

  return {
    testing,
    delayedLoading,
    validationResult,
    runValidation,
  };
};
