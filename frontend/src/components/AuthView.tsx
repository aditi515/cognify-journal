import React, { useState } from 'react';
import {
  BookOpen,
  Cpu,
  Lock,
  Moon,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface AuthViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function AuthView({ theme, onToggleTheme }: AuthViewProps) {
  const {
    mode,
    switchMode,
    login,
    register,
    enterDemoMode,
    sessionNotice,
    clearSessionNotice,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showDemoHint, setShowDemoHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): string | null => {
    if (tab === 'register') {
      const trimmedName = name.trim();
      if (trimmedName.length < 2 || trimmedName.length > 100) {
        return 'Name must be between 2 and 100 characters.';
      }
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    if (!password || (tab === 'register' && password.length < 8)) {
      return tab === 'register'
        ? 'Password must be at least 8 characters.'
        : 'Password is required.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setShowDemoHint(false);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.isNetworkError) {
          setShowDemoHint(true);
        }
      } else {
        setError('Authentication failed. Please check your credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoStart = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await enterDemoMode();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo mode.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <aside className="auth-hero">
        <div className="brand-mark">
          <span className="brand-logo">
            <BookOpen size={17} />
          </span>
          <span>Cognify Journal</span>
        </div>

        <div className="auth-hero-copy">
          <h1>Objective patterns from your own writing.</h1>
          <p>
            Write private journal entries, automatically index them into semantic
            vector chunks with PostgreSQL pgvector, and query factual trends
            through a local RAG assistant.
          </p>

          <div className="auth-pillars">
            <div className="auth-pillar">
              <Lock size={18} className="auth-pillar-icon" />
              <div>
                <strong>Stateless JWT Isolation</strong>
                <span>
                  Every entry and vector similarity search is strictly scoped to
                  your authenticated user ID.
                </span>
              </div>
            </div>
            <div className="auth-pillar">
              <Cpu size={18} className="auth-pillar-icon" />
              <div>
                <strong>Asynchronous Vector Ingestion</strong>
                <span>
                  Entries split into 500-character overlapping chunks and embed
                  via Ollama <code>nomic-embed-text</code>.
                </span>
              </div>
            </div>
            <div className="auth-pillar">
              <Sparkles size={18} className="auth-pillar-icon" />
              <div>
                <strong>Strictly Analytical RAG</strong>
                <span>
                  Powered by local <code>llama3</code> to surface factual
                  patterns without unsolicited advice or therapy.
                </span>
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Spring Boot 3.5 · PostgreSQL pgvector · Ollama RAG
        </div>
      </aside>

      <main className="auth-panel">
        <div className="auth-top-bar">
          <button
            type="button"
            className={`mode-pill ${mode}`}
            onClick={() => switchMode(mode === 'live' ? 'demo' : 'live')}
            title="Switch between Live Spring Boot API and Offline Demo Mode"
          >
            <span className="mode-dot" />
            {mode === 'live' ? 'Live API (:8080)' : 'Demo Mode (Local)'}
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>

        <div className="auth-card">
          <h2>{tab === 'login' ? 'Welcome back' : 'Create your journal'}</h2>
          <p className="auth-subtitle">
            {mode === 'demo'
              ? 'Running in local Demo Mode. Try jane@example.com / password123 or register any user.'
              : 'Sign in to connect with your Cognify Journal backend.'}
          </p>

          {sessionNotice && (
            <div className="banner banner-info" style={{ marginBottom: 16 }}>
              <span>{sessionNotice}</span>
              <button
                type="button"
                className="btn-icon"
                onClick={clearSessionNotice}
                aria-label="Dismiss notice"
                style={{ padding: 2 }}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {error && (
            <div className="banner banner-error" style={{ marginBottom: 16 }}>
              <div>
                <div>{error}</div>
                {showDemoHint && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ marginTop: 10, padding: '6px 10px', fontSize: '0.8rem' }}
                    onClick={handleDemoStart}
                  >
                    Switch to Demo Mode & Explore UI
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              className={`auth-tab ${tab === 'login' ? 'active' : ''}`}
              onClick={() => {
                setTab('login');
                setError(null);
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              className={`auth-tab ${tab === 'register' ? 'active' : ''}`}
              onClick={() => {
                setTab('register');
                setError(null);
              }}
            >
              Register
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {tab === 'register' && (
              <div>
                <label className="field-label" htmlFor="auth-name">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  className="input"
                  type="text"
                  placeholder="Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="auth-email">
                Email Address
              </label>
              <input
                id="auth-email"
                className="input"
                type="email"
                placeholder="jane@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <label className="field-label" htmlFor="auth-password">
                Password {tab === 'register' && <span style={{ color: 'var(--text-muted)' }}>(min 8 chars)</span>}
              </label>
              <input
                id="auth-password"
                className="input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: '100%', padding: '10px 16px', marginTop: 4 }}
            >
              {submitting
                ? 'Please wait...'
                : tab === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          <div className="auth-divider">or</div>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleDemoStart}
            disabled={submitting}
            style={{ width: '100%' }}
          >
            <Sparkles size={15} />
            Try Interactive Demo (Pre-seeded Entries)
          </button>
        </div>
      </main>
    </div>
  );
}
