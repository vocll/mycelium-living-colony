import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const parseHexRgb = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
};

const channelLuminance = (c: number): number => {
  const srgb = c / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
};

const relativeLuminance = (hex: string): number => {
  const [r, g, b] = parseHexRgb(hex);
  return (
    0.2126 * channelLuminance(r) +
    0.7152 * channelLuminance(g) +
    0.0722 * channelLuminance(b)
  );
};

const contrastRatio = (hexA: string, hexB: string): number => {
  const la = relativeLuminance(hexA);
  const lb = relativeLuminance(hexB);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
};

const extractCssTokens = (css: string): Record<string, string> => {
  const tokens: Record<string, string> = {};
  const regex = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g;
  let match: RegExpExecArray | null = regex.exec(css);
  while (match !== null) {
    const name = match[1];
    const value = match[2];
    if (name && value) {
      tokens[name] = value;
    }
    match = regex.exec(css);
  }
  return tokens;
};

describe('Design system WCAG contrast, reduced-motion, assets & HTML compliance (Stage 5)', () => {
  const repoRoot = resolve(process.cwd());

  it('DS-11.1 passes WCAG AA text (>=4.5:1) and UI/graph indicator (>=3.0:1) contrast on light and dark tokens', () => {
    const colorsCss = readFileSync(
      resolve(repoRoot, 'src/client/styles/colors.css'),
      'utf8'
    );
    const tokens = extractCssTokens(colorsCss);

    for (const scheme of ['light', 'dark'] as const) {
      const surfaces = [
        tokens[`--color-bg-${scheme}`],
        tokens[`--color-surface-${scheme}`],
        tokens[`--color-surface-raised-${scheme}`],
      ];
      for (const surface of surfaces) {
        expect(surface, `${scheme} surface`).toBeDefined();
        if (!surface) continue;

        expect(
          contrastRatio(tokens[`--color-text-${scheme}`] ?? '#000000', surface)
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(
            tokens[`--color-text-muted-${scheme}`] ?? '#000000',
            surface
          )
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(
            tokens[`--color-primary-${scheme}`] ?? '#000000',
            surface
          )
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(
            tokens[`--color-secondary-${scheme}`] ?? '#000000',
            surface
          )
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(
            tokens[`--color-accent-${scheme}`] ?? '#000000',
            surface
          )
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(
            tokens[`--color-error-${scheme}`] ?? '#000000',
            surface
          )
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(
            tokens[`--color-border-${scheme}`] ?? '#000000',
            surface
          )
        ).toBeGreaterThanOrEqual(3.0);
        expect(
          contrastRatio(
            tokens[`--edge-available-${scheme}`] ?? '#000000',
            surface
          )
        ).toBeGreaterThanOrEqual(3.0);
        expect(
          contrastRatio(
            tokens[`--color-focus-${scheme}`] ?? '#000000',
            surface
          )
        ).toBeGreaterThanOrEqual(3.0);
      }

      // Primary button foreground/background contrast >= 4.5:1
      expect(
        contrastRatio(
          tokens[`--color-bg-${scheme}`] ?? '#ffffff',
          tokens[`--color-primary-${scheme}`] ?? '#000000'
        )
      ).toBeGreaterThanOrEqual(4.5);
    }

    expect(colorsCss).toContain('color-scheme: light dark');
    expect(colorsCss).toContain('light-dark(');
    expect(colorsCss).toContain('@media (forced-colors: active)');
  });

  it('DS-09 & DS-12.3 keeps original favicon, clean asset register, removed Snoo, and design docs', () => {
    expect(existsSync(resolve(repoRoot, 'public/snoo.png'))).toBe(false);
    expect(existsSync(resolve(repoRoot, 'public/favicon.svg'))).toBe(true);
    expect(existsSync(resolve(repoRoot, 'public/assets/README.md'))).toBe(true);
    expect(existsSync(resolve(repoRoot, 'src/client/styles/README.md'))).toBe(
      true
    );

    const splashHtml = readFileSync(
      resolve(repoRoot, 'src/client/splash.html'),
      'utf8'
    );
    const gameHtml = readFileSync(
      resolve(repoRoot, 'src/client/game.html'),
      'utf8'
    );
    const guideHtml = readFileSync(
      resolve(repoRoot, 'src/client/guide.html'),
      'utf8'
    );
    for (const html of [splashHtml, gameHtml, guideHtml]) {
      expect(html).toContain('<meta name="color-scheme" content="light dark" />');
      expect(html).toContain('href="/favicon.svg"');
      expect(html).not.toContain('user-scalable=no');
    }
  });

  it('DS-11.4 gates motion opt-in cleanly inside prefers-reduced-motion: no-preference', () => {
    const themeCss = readFileSync(
      resolve(repoRoot, 'src/client/styles/theme.css'),
      'utf8'
    );
    expect(themeCss).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(themeCss).not.toContain('0.01ms');
  });
});
