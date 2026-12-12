const AUTH_TOKEN_STORAGE_KEY = 'styleora_auth_token_v1';

declare global {
  var __styleoraClientAuthToken: string | undefined;
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  if (globalThis.__styleoraClientAuthToken) {
    return globalThis.__styleoraClientAuthToken;
  }
  try {
    const ls = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (ls) {
      globalThis.__styleoraClientAuthToken = ls;
      return ls;
    }
  } catch {
    // ignore storage errors in restricted iframes
  }
  try {
    const ss = window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (ss) {
      globalThis.__styleoraClientAuthToken = ss;
      return ss;
    }
  } catch {
    // ignore sessionStorage errors
  }
  return null;
}

export function setAuthToken(token: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  globalThis.__styleoraClientAuthToken = token || undefined;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  try {
    if (token) {
      window.sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore sessionStorage errors
  }
}

export function clearAuthToken(): void {
  setAuthToken(null);
}

export function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  explicitToken?: string | null
): Promise<Response> {
  const token = explicitToken ?? getAuthToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(input, {
    ...init,
    headers,
    credentials: init.credentials ?? 'include',
  });
}
