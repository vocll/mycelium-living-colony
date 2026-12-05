import { type Dispatch, createContext } from 'react';
import type { GameAction, GameStore } from './game-store-types';

export type GameContextValue = {
  store: GameStore;
  dispatch: Dispatch<GameAction>;
};

export const GameContext = createContext<GameContextValue | null>(null);
