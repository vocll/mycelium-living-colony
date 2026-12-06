import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

const baseProps = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
});

export const MyceliumLogoIcon = ({ size = 24, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <polygon points="12,3 17,6 17,12 12,15 7,12 7,6" />
    <line x1="9" y1="13.5" x2="5.5" y2="18.5" />
    <line x1="15" y1="13.5" x2="18.5" y2="18.5" />
    <circle cx="5.5" cy="19.5" r="2" />
    <circle cx="18.5" cy="19.5" r="2" />
  </svg>
);

export const ShieldCheckIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const AlertCutIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <circle cx="12" cy="12" r="9" />
    <line x1="12" y1="8" x2="12" y2="13" />
    <circle cx="12" cy="16.5" r="0.5" fill="currentColor" />
  </svg>
);

export const InfoCircleIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <circle cx="12" cy="12" r="9" />
    <line x1="12" y1="11" x2="12" y2="16" />
    <circle cx="12" cy="8" r="0.5" fill="currentColor" />
  </svg>
);

export const UndoIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10a5 5 0 0 1 0 10h-2" />
  </svg>
);

export const ResetIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const RefreshIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M21 12a9 9 0 0 0-15.4-6.4L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 15.4 6.4L21 16" />
    <path d="M21 21v-5h-5" />
  </svg>
);

export const CloseIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <line x1="6" y1="6" x2="18" y2="18" />
    <line x1="18" y1="6" x2="6" y2="18" />
  </svg>
);

export const KeyboardIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <line x1="7" y1="10" x2="7.01" y2="10" />
    <line x1="11" y1="10" x2="11.01" y2="10" />
    <line x1="15" y1="10" x2="15.01" y2="10" />
    <line x1="8" y1="14" x2="16" y2="14" />
  </svg>
);

export const SunIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2" />
    <path d="M12 20v2" />
    <path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" />
    <path d="M2 12h2" />
    <path d="M20 12h2" />
    <path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </svg>
);

export const MoonIcon = ({ size = 16, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />
  </svg>
);

export const PlayIcon = ({ size = 14, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <polygon points="7 5 19 12 7 19 7 5" fill="currentColor" />
  </svg>
);

export const PauseIcon = ({ size = 14, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
    <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
  </svg>
);

export const StepPrevIcon = ({ size = 14, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <line x1="6" y1="6" x2="6" y2="18" />
    <polygon points="18 6 9 12 18 18 18 6" fill="currentColor" />
  </svg>
);

export const StepNextIcon = ({ size = 14, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <polygon points="6 6 15 12 6 18 6 6" fill="currentColor" />
    <line x1="18" y1="6" x2="18" y2="18" />
  </svg>
);

export const BookOpenIcon = ({ size = 15, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 1 2 17.5v-12Z" />
    <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5a2.5 2.5 0 0 0 2.5-2.5v-12Z" />
  </svg>
);

export const ExternalLinkIcon = ({ size = 14, ...rest }: IconProps) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M14 4h6v6" />
    <path d="M10 14 20 4" />
    <path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
  </svg>
);
