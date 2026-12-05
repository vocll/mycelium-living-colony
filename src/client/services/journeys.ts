/**
 * Bounded Devvit Journeys catalog (Stage 6 EN-04).
 * Accepts ONLY the five documented product milestones and zero raw userIds or
 * render-loop spam. Uses an explicit dispatcher hook so no external analytics or
 * invented SDK call signatures are shipped when telemetry permissions are off.
 */
export type JourneyEventName =
  | 'tutorial_start'
  | 'first_move'
  | 'valid_solve'
  | 'contribution'
  | 'stress_report_view';

export type JourneyDispatcher = (event: JourneyEventName) => void;

const ALLOWED_JOURNEY_EVENTS = new Set<JourneyEventName>([
  'tutorial_start',
  'first_move',
  'valid_solve',
  'contribution',
  'stress_report_view',
]);

export type JourneyTracker = {
  trackOnce: (event: JourneyEventName) => boolean;
  getRecordedEvents: () => JourneyEventName[];
};

const defaultNoopDispatcher: JourneyDispatcher = () => undefined;

export const createJourneyTracker = (
  dispatch: JourneyDispatcher = defaultNoopDispatcher
): JourneyTracker => {
  const recorded = new Set<JourneyEventName>();

  return {
    trackOnce: (event: JourneyEventName): boolean => {
      if (!ALLOWED_JOURNEY_EVENTS.has(event) || recorded.has(event)) {
        return false;
      }
      recorded.add(event);
      try {
        dispatch(event);
      } catch {
        // Telemetry failures must never disrupt gameplay.
      }
      return true;
    },
    getRecordedEvents: (): JourneyEventName[] => [...recorded],
  };
};
