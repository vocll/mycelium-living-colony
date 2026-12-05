import { type ReactNode, useMemo, useReducer } from 'react';
import { GameContext } from './GameContext';
import {
  type GameStore,
  gameReducer,
  initialGameStore,
} from './game-store-types';

type GameProviderProps = {
  children: ReactNode;
  initialStore?: GameStore;
};

/**
 * Provides global authoritative MYCELIUM puzzle/colony state and dispatch
 * across inline and expanded views.
 */
export const GameProvider = ({
  children,
  initialStore = initialGameStore,
}: GameProviderProps) => {
  const [store, dispatch] = useReducer(gameReducer, initialStore);
  const value = useMemo(() => ({ store, dispatch }), [store]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};
