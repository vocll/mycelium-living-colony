import { Card, SkeletonBlock, SkeletonLine } from './ui/Primitives';

type LoadingStateProps = {
  compact?: boolean;
};

/**
 * Shape-matched skeleton loader for daily puzzle, board frame, and expanded panels.
 */
export const LoadingState = ({ compact = false }: LoadingStateProps) => {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="visually-hidden">Loading MYCELIUM colony challenge</span>
      <Card>
        <div className="flex flex-col gap-3">
          <SkeletonLine className="h-4 w-36" />
          <SkeletonLine className="h-7 w-72 max-w-full" />
          <SkeletonLine className="h-4 w-56 max-w-full" />
        </div>
      </Card>

      <div className="mycelium-shell-grid" data-view={compact ? 'inline' : 'expanded'}>
        <Card>
          <div className="flex flex-col gap-3">
            <div className="flex justify-between gap-2">
              <SkeletonLine className="h-5 w-40" />
              <SkeletonLine className="h-5 w-24" />
            </div>
            <SkeletonBlock className="h-64 w-full" />
            <div className="flex gap-2">
              <SkeletonBlock className="h-11 w-24" />
              <SkeletonBlock className="h-11 w-24" />
              <SkeletonBlock className="h-11 w-36" />
            </div>
          </div>
        </Card>

        {!compact && (
          <div className="flex flex-col gap-4">
            <Card>
              <div className="flex flex-col gap-2">
                <SkeletonLine className="h-5 w-44" />
                <SkeletonBlock className="h-32 w-full" />
              </div>
            </Card>
            <Card>
              <div className="flex flex-col gap-2">
                <SkeletonLine className="h-5 w-36" />
                <SkeletonBlock className="h-28 w-full" />
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};
