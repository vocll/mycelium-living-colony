// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuidePage } from './GuidePage';

const mockRequestExpandedMode = vi.fn();
const mockExitExpandedMode = vi.fn();
const mockNavigateTo = vi.fn();
const mockShowToast = vi.fn();

vi.mock('@devvit/web/client', () => ({
  requestExpandedMode: (...args: unknown[]) => mockRequestExpandedMode(...args),
  exitExpandedMode: (...args: unknown[]) => mockExitExpandedMode(...args),
  navigateTo: (...args: unknown[]) => mockNavigateTo(...args),
  showToast: (...args: unknown[]) => mockShowToast(...args),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('GuidePage (in-game Field Manual)', () => {
  it('renders semantic landmarks, all game reference sections, and tables cleanly', () => {
    render(<GuidePage />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Complete Game Guide'
    );
    expect(screen.getByRole('navigation', { name: 'Guide sections' })).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();

    expect(screen.getByText('Weekly Subreddit Colony Explained')).toBeTruthy();
    expect(screen.getByText(/Weekly Stress-Test Report/)).toBeTruthy();
    expect(screen.getByText('Daily Leaderboard & Tie-Breakers')).toBeTruthy();
    expect(screen.getByText('For Developers & Technical Judges')).toBeTruthy();
  });

  it('wires Back to Game, Exit to Feed, GitHub Docs navigateTo, and theme switching', () => {
    render(<GuidePage />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Back to Game' })[0]!);
    expect(mockRequestExpandedMode).toHaveBeenCalledWith(expect.any(MouseEvent), 'game');

    fireEvent.click(screen.getByRole('button', { name: 'Exit to Feed' }));
    expect(mockExitExpandedMode).toHaveBeenCalledWith(expect.any(MouseEvent));

    fireEvent.click(screen.getByRole('button', { name: 'GitHub Docs' }));
    expect(mockNavigateTo).toHaveBeenCalledWith(
      'https://github.com/vocll/mycelium-living-colony/blob/main/docs/HOW_TO_PLAY.md'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open DEVELOPER_GUIDE.md' }));
    expect(mockNavigateTo).toHaveBeenCalledWith(
      'https://github.com/vocll/mycelium-living-colony/blob/main/docs/DEVELOPER_GUIDE.md'
    );

    const themeBtn = screen.getByRole('button', { name: /Switch to (light|dark) theme/i });
    fireEvent.click(themeBtn);
    expect(
      document.querySelector('meta[name="color-scheme"]')?.getAttribute('content')
    ).toBeDefined();
  });

  it('handles exitExpandedMode error gracefully via showToast when outside Reddit expanded overlay', () => {
    mockExitExpandedMode.mockImplementationOnce(() => {
      throw new Error('web view is already inlined');
    });
    render(<GuidePage />);

    fireEvent.click(screen.getByRole('button', { name: 'Exit to Feed' }));
    expect(mockShowToast).toHaveBeenCalledTimes(1);
  });
});
