import { useEffect, useState } from 'react';
import { AuthView } from './components/AuthView';
import { Workspace } from './components/Workspace';
import { AuthProvider, useAuth } from './context/AuthContext';

const THEME_KEY = 'cognify_theme';

function AppShell() {
  const { user, isLoading } = useAuth();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = () =>
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  if (isLoading) {
    return (
      <div
        style={{
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          fontSize: '0.95rem',
        }}
      >
        Restoring your journal session...
      </div>
    );
  }

  if (!user) {
    return <AuthView theme={theme} onToggleTheme={toggleTheme} />;
  }

  return <Workspace theme={theme} onToggleTheme={toggleTheme} />;
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
