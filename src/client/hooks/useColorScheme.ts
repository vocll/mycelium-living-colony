import { useEffect, useSyncExternalStore } from 'react';
import {
  type ColorSchemeOverride,
  getResolvedColorScheme,
  initColorScheme,
  subscribeColorScheme,
  toggleColorScheme,
} from '../services/theme';

const getServerSnapshot = (): ColorSchemeOverride => 'dark';

export const useColorScheme = () => {
  const colorScheme = useSyncExternalStore(
    subscribeColorScheme,
    getResolvedColorScheme,
    getServerSnapshot
  );

  useEffect(() => {
    initColorScheme();
  }, []);

  return {
    colorScheme,
    toggleTheme: toggleColorScheme,
  };
};
