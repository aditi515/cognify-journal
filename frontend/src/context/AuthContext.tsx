import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  ApiError,
  getApiMode,
  getStoredToken,
  setApiMode,
  setStoredToken,
  setUnauthorizedHandler,
} from '../api/client';
import type { ApiMode, UserRequestDto, UserResponseDto } from '../types/api';

interface AuthContextValue {
  user: UserResponseDto | null;
  token: string | null;
  mode: ApiMode;
  isLoading: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  enterDemoMode: () => Promise<void>;
  switchMode: (mode: ApiMode) => void;
  updateProfile: (payload: UserRequestDto) => Promise<{ requiresRelogin: boolean }>;
  deleteAccount: () => Promise<void>;
  logout: (notice?: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserResponseDto | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [mode, setModeState] = useState<ApiMode>(() => getApiMode());
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const logout = useCallback((notice?: string) => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    if (notice) {
      setSessionNotice(notice);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout('Your session expired or is no longer valid. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    let cancelled = false;

    async function hydrateUser() {
      const activeToken = getStoredToken();
      if (!activeToken) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        const currentUser = await api.getCurrentUser();
        if (!cancelled) {
          setUser(currentUser);
        }
      } catch (err) {
        if (!cancelled) {
          if (err instanceof ApiError && err.isNetworkError) {
            // Keep token if backend is temporarily offline, but clear user so auth screen shows mode options
            setUser(null);
            setSessionNotice(err.message);
          } else {
            setStoredToken(null);
            setToken(null);
            setUser(null);
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void hydrateUser();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const login = useCallback(async (email: string, password: string) => {
    setSessionNotice(null);
    const { token: jwt } = await api.login({ email: email.trim(), password });
    setStoredToken(jwt);
    setToken(jwt);
    const currentUser = await api.getCurrentUser();
    setUser(currentUser);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    setSessionNotice(null);
    await api.register({ name: name.trim(), email: email.trim(), password });
    const { token: jwt } = await api.login({ email: email.trim(), password });
    setStoredToken(jwt);
    setToken(jwt);
    const currentUser = await api.getCurrentUser();
    setUser(currentUser);
  }, []);

  const switchMode = useCallback((nextMode: ApiMode) => {
    setApiMode(nextMode);
    setModeState(nextMode);
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setSessionNotice(null);
  }, []);

  const enterDemoMode = useCallback(async () => {
    setApiMode('demo');
    setModeState('demo');
    setSessionNotice(null);
    const { token: jwt } = await api.login({
      email: 'jane@example.com',
      password: 'password123',
    });
    setStoredToken(jwt);
    setToken(jwt);
    const currentUser = await api.getCurrentUser();
    setUser(currentUser);
  }, []);

  const updateProfile = useCallback(
    async (payload: UserRequestDto): Promise<{ requiresRelogin: boolean }> => {
      const previousEmail = user?.email;
      const updated = await api.updateProfile(payload);
      const emailChanged =
        Boolean(previousEmail) &&
        previousEmail!.toLowerCase() !== updated.email.toLowerCase();

      if (emailChanged) {
        if (getApiMode() === 'demo') {
          // Re-issue demo token for new email seamlessly
          const { token: refreshed } = await api.login({
            email: updated.email,
            password: 'password123',
          }).catch(() => ({ token: getStoredToken() ?? '' }));
          if (refreshed) {
            setStoredToken(refreshed);
            setToken(refreshed);
          }
          setUser(updated);
          return { requiresRelogin: false };
        }
        // Live backend JWT subject is email; changing email invalidates subsequent JWT lookups
        logout('Email updated. Please sign in again with your new email address.');
        return { requiresRelogin: true };
      }

      setUser(updated);
      return { requiresRelogin: false };
    },
    [logout, user?.email]
  );

  const deleteAccount = useCallback(async () => {
    await api.deleteAccount();
    logout('Your account has been permanently deleted.');
  }, [logout]);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        mode,
        isLoading,
        sessionNotice,
        clearSessionNotice,
        login,
        register,
        enterDemoMode,
        switchMode,
        updateProfile,
        deleteAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
