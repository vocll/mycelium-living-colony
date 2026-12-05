// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getResolvedColorScheme,
  initColorScheme,
  readStoredColorScheme,
  toggleColorScheme,
} from './theme';

describe('theme service (light/dark color-scheme toggle)', () => {
  let systemDark = true;

  beforeEach(() => {
    systemDark = true;
    localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark" />';
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('dark') ? systemDark : !systemDark,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('defaults to system preference without storing an override and toggles cleanly', () => {
    initColorScheme();
    const meta = document.querySelector('meta[name="color-scheme"]');
    expect(meta?.getAttribute('content')).toBe('light dark');
    expect(readStoredColorScheme()).toBeNull();
    expect(getResolvedColorScheme()).toBe('dark');

    // System is dark -> toggle switches to light override and persists literal 'light'
    const first = toggleColorScheme();
    expect(first).toBe('light');
    expect(readStoredColorScheme()).toBe('light');
    expect(meta?.getAttribute('content')).toBe('light');

    // System changes to light while explicit override is stored -> explicit override is NOT removed
    systemDark = false;
    expect(readStoredColorScheme()).toBe('light');

    // Toggle back to dark (now differs from light system preference -> stores 'dark')
    const second = toggleColorScheme();
    expect(second).toBe('dark');
    expect(readStoredColorScheme()).toBe('dark');
    expect(meta?.getAttribute('content')).toBe('dark');

    // Toggle back to system preference (light matches systemDark=false -> clears storage to 'light dark')
    const third = toggleColorScheme();
    expect(third).toBe('light');
    expect(readStoredColorScheme()).toBeNull();
    expect(meta?.getAttribute('content')).toBe('light dark');
  });

  it('keeps working in memory when localStorage throws', () => {
    const getSpy = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('Blocked');
      });
    const setSpy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('Blocked');
      });

    initColorScheme();
    expect(getResolvedColorScheme()).toBe('dark');
    expect(toggleColorScheme()).toBe('light');
    expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')).toBe(
      'light'
    );

    getSpy.mockRestore();
    setSpy.mockRestore();
  });
});
