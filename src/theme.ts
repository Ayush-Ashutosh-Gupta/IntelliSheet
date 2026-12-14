import React from 'react';

export type Theme = 'dark' | 'light';

export const ThemeContext = React.createContext<{
  theme: Theme;
  toggleTheme: () => void;
}>({
  theme: 'dark',
  toggleTheme: () => {},
});

export const useTheme = () => React.useContext(ThemeContext);
