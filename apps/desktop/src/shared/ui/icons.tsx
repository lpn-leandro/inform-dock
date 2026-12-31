import type { ReactNode } from "react";

type IconProps = {
  size?: number;
  strokeWidth?: number;
  className?: string;
};

function Svg({ size = 16, className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function CheckIcon({ size = 15, strokeWidth = 2.2, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M5 12.5l4.5 4.5L19 7"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PencilIcon({ size = 12, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 6.5l4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function CloseIcon({ size = 14, strokeWidth = 1.8, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M7 7l10 10M17 7L7 17"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function TagIcon({ size = 14, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M20 13l-7 7-9-9V4h7l9 9z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" />
    </Svg>
  );
}

export function ArchiveIcon({
  size = 14,
  archived = false,
  className,
}: IconProps & { archived?: boolean }) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M5 14v5h14v-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {archived ? (
        <path
          d="M12 16V6m0 0L8.5 9.5M12 6l3.5 3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M12 5v10m0 0L8.5 11.5M12 15l3.5-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </Svg>
  );
}

export function GearIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M19.4 15a1.7 1.7 0 00.34 1.87l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.7 1.7 0 00-1.87-.34 1.7 1.7 0 00-1.03 1.56V21a2 2 0 11-4 0v-.09A1.7 1.7 0 008.98 19.4a1.7 1.7 0 00-1.87.34l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.7 1.7 0 004.6 15a1.7 1.7 0 00-1.56-1.03H3a2 2 0 110-4h.09A1.7 1.7 0 004.6 8.98a1.7 1.7 0 00-.34-1.87l-.06-.06a2 2 0 112.83-2.83l.06.06A1.7 1.7 0 008.98 4.6 1.7 1.7 0 0010 3.04V3a2 2 0 114 0v.09a1.7 1.7 0 001.03 1.56 1.7 1.7 0 001.87-.34l.06-.06a2 2 0 112.83 2.83l-.06.06A1.7 1.7 0 0019.4 8.98c.22.66.86 1.1 1.56 1.11H21a2 2 0 110 4h-.09a1.7 1.7 0 00-1.51 1.01z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PlusIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M12 5v14M5 12h14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ChevronRightIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M9 6l6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ChevronLeftIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M15 6l-6 6 6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function MenuIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M4 7h16M4 12h16M4 17h16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function RefreshIcon({ size = 14, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4h-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ArrowUpRightIcon({ size = 12, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M7 17L17 7M9 7h8v8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SearchIcon({ size = 14, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M16 16l4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function SlidersIcon({ size = 14, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="10" cy="12" r="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="18" cy="17" r="2" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </Svg>
  );
}

export function ChecklistIcon({ size = 14, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M4 7.5l1.5 1.5L8.5 6M11 7.5h9M4 12.5l1.5 1.5 3-3M11 12.5h9M4 17.5l1.5 1.5 3-3M11 17.5h9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function PlayIcon({ size = 15, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path d="M8 5.5v13l10.5-6.5L8 5.5z" fill="currentColor" />
    </Svg>
  );
}

export function PauseIcon({ size = 15, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" />
      <rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" />
    </Svg>
  );
}

export function ChevronDownIcon({ size = 15, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M6 9l6 6 6-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ChevronUpIcon({ size = 15, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M18 15l-6-6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function GripVerticalIcon({ size = 14, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="9" cy="6" r="1.4" fill="currentColor" />
      <circle cx="15" cy="6" r="1.4" fill="currentColor" />
      <circle cx="9" cy="12" r="1.4" fill="currentColor" />
      <circle cx="15" cy="12" r="1.4" fill="currentColor" />
      <circle cx="9" cy="18" r="1.4" fill="currentColor" />
      <circle cx="15" cy="18" r="1.4" fill="currentColor" />
    </Svg>
  );
}

export function DesktopIcon({ size = 15, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <rect
        x="3"
        y="4.5"
        width="18"
        height="12"
        rx="1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M8.5 20h7M12 16.5V20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function GiftIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <rect
        x="4"
        y="9"
        width="16"
        height="11"
        rx="1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M3 9h18M12 9v11M12 9c-2 0-4.5-1.2-4.5-3S9 3.5 10.5 5 12 9 12 9zm0 0c2 0 4.5-1.2 4.5-3S15 3.5 13.5 5 12 9 12 9z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function TimerIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <circle cx="12" cy="13" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M9.5 3h5M12 9v4l2.5 1.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function BellIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M6.5 16.5h11l-1.3-2.2V10a4.2 4.2 0 1 0-8.4 0v4.3l-1.3 2.2zM10 19.2a2.2 2.2 0 0 0 4 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ActivityIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M3.5 12h3.5l2.2-6 3.6 12 2.4-6h5.3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function MusicIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M9 17.5V6.5l10-2v11"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="17.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="16.5" cy="15.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </Svg>
  );
}

export function WrenchIcon({ size = 16, className }: IconProps) {
  return (
    <Svg size={size} className={className}>
      <path
        d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5 5a1.6 1.6 0 1 0 2.3 2.3l5-5a4 4 0 0 0 5.4-5.4l-2.1 2.1-2.3-2.3 2.1-2.1z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
