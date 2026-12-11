import { createContext, ReactNode, useContext } from 'react';
import type { SavedProgressState } from '../hooks/useSavedProgress';

const SettingsContext = createContext<SavedProgressState | null>(null);

export function SettingsProvider({
  value,
  children,
}: {
  value: SavedProgressState;
  children: ReactNode;
}) {
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SavedProgressState {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return ctx;
}
