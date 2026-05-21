import { useEffect, useState, useCallback } from 'react';
import { applyTheme, persistTheme, readStoredTheme, type Theme } from '@/lib/theme';

export function useTheme(): [Theme, (next: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => readStoredTheme());

  // Applique le thème au mount et à chaque changement.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const updateTheme = useCallback((next: Theme) => {
    persistTheme(next);
    setTheme(next);
  }, []);

  return [theme, updateTheme];
}
