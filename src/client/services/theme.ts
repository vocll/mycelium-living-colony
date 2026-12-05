export type ColorSchemeOverride = 'light' | 'dark';
export type ColorSchemePreference = ColorSchemeOverride | 'light dark';

const STORAGE_KEY = 'mycelium-color-scheme';
const META_SELECTOR = 'meta[name="color-scheme"]';
const DARK_QUERY = '(prefers-color-scheme: dark)';

let inMemoryOverride: ColorSchemeOverride | null = null;
const listeners = new Set<() => void>();
let globalListenersAttached = false;

const notifyListeners = () => {
  for (const listener of listeners) {
    listener();
  }
};

export const getSystemColorScheme = (): ColorSchemeOverride => {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function'
  ) {
    return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
  }
  return 'dark';
};

export const readStoredColorScheme = (): ColorSchemeOverride | null => {
  if (typeof window === 'undefined') {
    return inMemoryOverride;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') {
      inMemoryOverride = raw;
      return raw;
    }
    inMemoryOverride = null;
    return null;
  } catch {
    return inMemoryOverride;
  }
};

const writeStoredColorScheme = (value: ColorSchemeOverride | null): void => {
  inMemoryOverride = value;
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (value === null) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, value);
    }
  } catch {
    // Sandboxed iframes may forbid localStorage writes; in-memory override still applies.
  }
};

export const applyMetaColorScheme = (
  preference: ColorSchemePreference
): void => {
  if (typeof document === 'undefined') {
    return;
  }
  const meta = document.querySelector(META_SELECTOR);
  if (meta) {
    meta.setAttribute('content', preference);
  } else if (document.head) {
    const created = document.createElement('meta');
    created.setAttribute('name', 'color-scheme');
    created.setAttribute('content', preference);
    document.head.appendChild(created);
  }
};

/**
 * Resolves the currently active visual scheme (explicit override if present,
 * otherwise the current system/browser embedding scheme).
 */
export const getResolvedColorScheme = (): ColorSchemeOverride => {
  return readStoredColorScheme() ?? getSystemColorScheme();
};

const attachGlobalListeners = (): void => {
  if (globalListenersAttached || typeof window === 'undefined') {
    return;
  }
  globalListenersAttached = true;

  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia(DARK_QUERY);
    const onMediaChange = () => {
      // Never delete an explicit user override on system changes; only update subscribers.
      notifyListeners();
    };
    media.addEventListener('change', onMediaChange);
  }

  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) {
      return;
    }
    const next =
      event.newValue === 'light' || event.newValue === 'dark'
        ? event.newValue
        : null;
    inMemoryOverride = next;
    applyMetaColorScheme(next ?? 'light dark');
    notifyListeners();
  });
};

/**
 * Synchronizes <meta name="color-scheme"> before first React render and attaches
 * cross-tab storage & system preference change listeners.
 */
export const initColorScheme = (): void => {
  const stored = readStoredColorScheme();
  applyMetaColorScheme(stored ?? 'light dark');
  attachGlobalListeners();
};

/**
 * Two-state theme toggle (Modern Web Guidance `dark-mode-toggle`):
 * switches to the opposite of what is currently rendered; removes the stored
 * override when returning to system preference so future OS changes resume.
 */
export const toggleColorScheme = (): ColorSchemeOverride => {
  attachGlobalListeners();
  const current = getResolvedColorScheme();
  const target: ColorSchemeOverride = current === 'dark' ? 'light' : 'dark';
  const system = getSystemColorScheme();

  if (target === system) {
    writeStoredColorScheme(null);
    applyMetaColorScheme('light dark');
  } else {
    writeStoredColorScheme(target);
    applyMetaColorScheme(target);
  }

  notifyListeners();
  return target;
};

export const subscribeColorScheme = (listener: () => void): (() => void) => {
  attachGlobalListeners();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
