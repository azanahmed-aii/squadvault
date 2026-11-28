import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { ExperienceMode } from '../types/squadvault';

const STORAGE_KEY_MODE = 'squadvault_experience_mode';

interface ExperienceModeContextValue {
  mode: ExperienceMode;
  isBeginner: boolean;
  isAdvanced: boolean;
  setMode: (mode: ExperienceMode) => void;
  toggleMode: () => void;
}

const ExperienceModeContext = createContext<ExperienceModeContextValue | null>(null);

export function ExperienceModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ExperienceMode>(() => {
    if (typeof window === 'undefined') return 'beginner';
    const saved = window.localStorage.getItem(STORAGE_KEY_MODE);
    return saved === 'advanced' ? 'advanced' : 'beginner';
  });

  const setMode = useCallback((next: ExperienceMode) => {
    setModeState(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY_MODE, next);
    }
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'beginner' ? 'advanced' : 'beginner');
  }, [mode, setMode]);

  const value = useMemo<ExperienceModeContextValue>(
    () => ({
      mode,
      isBeginner: mode === 'beginner',
      isAdvanced: mode === 'advanced',
      setMode,
      toggleMode,
    }),
    [mode, setMode, toggleMode]
  );

  return (
    <ExperienceModeContext.Provider value={value}>{children}</ExperienceModeContext.Provider>
  );
}

export function useExperienceMode(): ExperienceModeContextValue {
  const ctx = useContext(ExperienceModeContext);
  if (!ctx) {
    throw new Error('useExperienceMode must be used within an ExperienceModeProvider');
  }
  return ctx;
}
