import { useContext } from 'react';
import { GameContext, type GameContextValue } from './GameContext';

export {
  type GameAction,
  type GameState,
  type GameStore,
  type LoadStatus,
  gameReducer,
  initialGameState,
  initialGameStore,
} from './game-store-types';

/**
 * Accesses the shared GameProvider state and dispatch; must be called inside <GameProvider>.
 */
export const useGameStore = (): GameContextValue => {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGameStore must be used within a GameProvider');
  }
  return ctx;
};
