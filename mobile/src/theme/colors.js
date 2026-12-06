export const lightPalette = {
  mode: 'light',
  // Brand accents matching PWA (purple-600 / indigo-600)
  primary: '#7c3aed',
  primaryDark: '#6d28d9',
  primaryLight: '#6366f1',
  primaryMuted: 'rgba(124, 58, 237, 0.1)',
  primaryBorder: 'rgba(124, 58, 237, 0.25)',

  indigo: '#4f46e5',
  indigoMuted: 'rgba(79, 70, 229, 0.1)',

  secondary: '#9333ea',
  secondaryMuted: 'rgba(147, 51, 234, 0.1)',

  success: '#10b981',
  successLight: 'rgba(16, 185, 129, 0.12)',

  warning: '#f59e0b',
  warningLight: 'rgba(245, 158, 11, 0.14)',

  danger: '#ef4444',
  dangerLight: 'rgba(239, 68, 68, 0.12)',

  info: '#0ea5e9',
  infoLight: 'rgba(14, 165, 233, 0.12)',

  // Light surfaces matching Tailwind slate-50 / white / slate-200
  bg: '#f8fafc',
  surface: '#ffffff',
  surfaceAlt: '#f1f5f9',
  card: '#ffffff',
  cardElevated: '#f8fafc',
  border: '#e2e8f0',
  borderLight: '#cbd5e1',
  text: '#0f172a',
  textSecondary: '#334155',
  textMuted: '#64748b',
  textSubtle: '#94a3b8',
  inputBg: '#f1f5f9',
  backdrop: 'rgba(15, 23, 42, 0.5)',
};

export const darkPalette = {
  mode: 'dark',
  primary: '#8b5cf6',
  primaryDark: '#7c3aed',
  primaryLight: '#a78bfa',
  primaryMuted: 'rgba(139, 92, 246, 0.18)',
  primaryBorder: 'rgba(139, 92, 246, 0.35)',

  indigo: '#818cf8',
  indigoMuted: 'rgba(129, 140, 248, 0.16)',

  secondary: '#a855f7',
  secondaryMuted: 'rgba(168, 85, 247, 0.16)',

  success: '#10b981',
  successLight: 'rgba(16, 185, 129, 0.16)',

  warning: '#f59e0b',
  warningLight: 'rgba(245, 158, 11, 0.16)',

  danger: '#ef4444',
  dangerLight: 'rgba(239, 68, 68, 0.16)',

  info: '#38bdf8',
  infoLight: 'rgba(56, 189, 248, 0.16)',

  // Dark surfaces matching Tailwind zinc-950 / zinc-900 / zinc-800
  bg: '#09090b',
  surface: '#0f0f13',
  surfaceAlt: '#18181b',
  card: '#18181b',
  cardElevated: '#27272a',
  border: '#27272a',
  borderLight: '#3f3f46',
  text: '#f8fafc',
  textSecondary: '#e4e4e7',
  textMuted: '#a1a1aa',
  textSubtle: '#71717a',
  inputBg: '#18181b',
  backdrop: 'rgba(0, 0, 0, 0.7)',
};

// Default static export for backwards compatibility (uses light PWA palette as default)
export const colors = lightPalette;
