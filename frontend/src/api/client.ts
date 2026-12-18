import type {
  ApiMode,
  AssistantRequestDto,
  AssistantResponseDto,
  ErrorResponse,
  JournalEntryRequestDto,
  JournalEntryResponseDto,
  LoginRequestDto,
  LoginResponseDto,
  UserRequestDto,
  UserResponseDto,
} from '../types/api';
import { mockApi } from './mockApi';

const TOKEN_KEY = 'cognify_jwt_token';
const MODE_KEY = 'cognify_api_mode';
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export class ApiError extends Error {
  status: number;
  isNetworkError: boolean;

  constructor(message: string, status: number, isNetworkError = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getApiMode(): ApiMode {
  const mode = localStorage.getItem(MODE_KEY);
  return mode === 'demo' ? 'demo' : 'live';
}

export function setApiMode(mode: ApiMode): void {
  localStorage.setItem(MODE_KEY, mode);
}

async function liveRequest<T>(
  path: string,
  options: RequestInit = {},
  requiresAuth = true
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = getStoredToken();
  if (requiresAuth && token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the Spring Boot backend at http://localhost:8080. Start the backend server or switch to Demo Mode.',
      0,
      true
    );
  }

  if (!response.ok) {
    if ((response.status === 401 || response.status === 403) && requiresAuth) {
      unauthorizedHandler?.();
    }

    let message = response.statusText || `Request failed (${response.status})`;
    const text = await response.text().catch(() => '');

    if (text) {
      try {
        const parsed = JSON.parse(text) as Partial<ErrorResponse>;
        if (parsed.message) {
          message = parsed.message;
        }
      } catch {
        // Vite proxy returns plain text or HTML on ECONNREFUSED 500/502/504
        if (response.status >= 500 && text.includes('ECONNREFUSED')) {
          throw new ApiError(
            'Spring Boot backend is not running on port 8080. Start the backend or switch to Demo Mode.',
            response.status,
            true
          );
        }
      }
    } else if (response.status === 502 || response.status === 504) {
      throw new ApiError(
        'Spring Boot backend is unreachable on port 8080. Start the backend or switch to Demo Mode.',
        response.status,
        true
      );
    }

    throw new ApiError(message, response.status);
  }

  const contentLength = response.headers.get('content-length');
  if (response.status === 204 || contentLength === '0') {
    return undefined as T;
  }

  const rawText = await response.text();
  if (!rawText) {
    return undefined as T;
  }
  return JSON.parse(rawText) as T;
}

function wrapMockError(err: unknown): never {
  if (err && typeof err === 'object' && 'message' in err && 'status' in err) {
    const e = err as { message: string; status: number };
    throw new ApiError(e.message, e.status);
  }
  throw new ApiError('Unexpected demo error', 500);
}

export const api = {
  async login(payload: LoginRequestDto): Promise<LoginResponseDto> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.login(payload);
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<LoginResponseDto>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
  },

  async register(payload: UserRequestDto): Promise<UserResponseDto> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.register(payload);
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<UserResponseDto>(
      '/api/users/register',
      { method: 'POST', body: JSON.stringify(payload) },
      false
    );
  },

  async getCurrentUser(): Promise<UserResponseDto> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.getCurrentUser(getStoredToken());
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<UserResponseDto>('/api/users/me');
  },

  async updateProfile(payload: UserRequestDto): Promise<UserResponseDto> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.updateProfile(getStoredToken(), payload);
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<UserResponseDto>('/api/users/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteAccount(): Promise<void> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.deleteAccount(getStoredToken());
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<void>('/api/users/me', { method: 'DELETE' });
  },

  async getMyJournals(): Promise<JournalEntryResponseDto[]> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.getMyJournals(getStoredToken());
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<JournalEntryResponseDto[]>('/api/users/me/journals');
  },

  async getJournalById(id: number): Promise<JournalEntryResponseDto> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.getJournalById(getStoredToken(), id);
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<JournalEntryResponseDto>(`/api/journals/${id}`);
  },

  async createJournal(payload: JournalEntryRequestDto): Promise<JournalEntryResponseDto> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.createJournal(getStoredToken(), payload);
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<JournalEntryResponseDto>('/api/journals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateJournal(
    id: number,
    payload: JournalEntryRequestDto
  ): Promise<JournalEntryResponseDto> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.updateJournal(getStoredToken(), id, payload);
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<JournalEntryResponseDto>(`/api/journals/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteJournal(id: number): Promise<void> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.deleteJournal(getStoredToken(), id);
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<void>(`/api/journals/${id}`, { method: 'DELETE' });
  },

  async queryAssistant(payload: AssistantRequestDto): Promise<AssistantResponseDto> {
    if (getApiMode() === 'demo') {
      try {
        return await mockApi.queryAssistant(getStoredToken(), payload);
      } catch (e) {
        wrapMockError(e);
      }
    }
    return liveRequest<AssistantResponseDto>('/api/assistant/query', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
