import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightPalette, darkPalette } from '../theme/colors';

const THEME_STORAGE_KEY = 'seyal_theme';
const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  // Default to 'light' just like the Seyal Web/PWA client
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (saved === 'dark' || saved === 'light') {
          setTheme(saved);
        }
      })
      .catch(() => {});
  }, []);

  const switchTheme = (next) => {
    const valid = next === 'dark' ? 'dark' : 'light';
    setTheme(valid);
    AsyncStorage.setItem(THEME_STORAGE_KEY, valid).catch(() => {});
  };

  const toggleTheme = () => {
    switchTheme(theme === 'light' ? 'dark' : 'light');
  };

  const isDark = theme === 'dark';
  const palette = isDark ? darkPalette : lightPalette;

  return (
    <ThemeContext.Provider value={{ theme, isDark, switchTheme, toggleTheme, palette }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: 'light',
      isDark: false,
      switchTheme: () => {},
      toggleTheme: () => {},
      palette: lightPalette,
    };
  }
  return ctx;
}
