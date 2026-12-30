/**
 * Guarded browser storage helpers for outrajas.tech.
 *
 * Ensures private/incognito modes, strict browser policies (SecurityError),
 * or full storage quotas (QuotaExceededError) never break rendering or toggles.
 */
export function safeStorageGet(storage, key, fallback = null) {
  if (!storage || typeof storage.getItem !== "function") return fallback;
  try {
    const val = storage.getItem(key);
    return val === null || val === undefined ? fallback : val;
  } catch {
    return fallback;
  }
}

export function safeStorageSet(storage, key, value) {
  if (!storage || typeof storage.setItem !== "function") return false;
  try {
    storage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

export function getLocal(key, fallback = null) {
  try {
    return safeStorageGet(window.localStorage, key, fallback);
  } catch {
    return fallback;
  }
}

export function setLocal(key, value) {
  try {
    return safeStorageSet(window.localStorage, key, value);
  } catch {
    return false;
  }
}

export function getSession(key, fallback = null) {
  try {
    return safeStorageGet(window.sessionStorage, key, fallback);
  } catch {
    return fallback;
  }
}

export function setSession(key, value) {
  try {
    return safeStorageSet(window.sessionStorage, key, value);
  } catch {
    return false;
  }
}
