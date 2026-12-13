import React from "react";

interface IconProps {
  size?: number;
  color?: string;
  className?: string;
}

const iconDefaults = { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const ParasitologyIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2a4 4 0 0 0-4 4c0 1.5.8 2.8 2 3.5" />
    <path d="M12 2a4 4 0 0 1 4 4c0 1.5-.8 2.8-2 3.5" />
    <path d="M8.5 9.5C7 10.5 6 12 6 14a6 6 0 0 0 12 0c0-2-1-3.5-2.5-4.5" />
    <path d="M15 17.5c.5.8.5 1.7.5 2.5" />
    <path d="M9 17.5c-.5.8-.5 1.7-.5 2.5" />
  </svg>
);

export const HistoryIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    <path d="M8 7h6" />
    <path d="M8 11h8" />
    <path d="M8 15h4" />
  </svg>
);

export const LatinIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    <path d="M9 7l3 4-3 4" />
    <path d="M14 7l3 4-3 4" />
    <line x1="12" y1="7" x2="12" y2="15" />
  </svg>
);

export const ChemistryIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <path d="M9 3h6" />
    <path d="M10 3v6.5L5 18.5A2 2 0 0 0 6.6 22h10.8a2 2 0 0 0 1.6-3.5L14 9.5V3" />
    <path d="M7 15h10" />
  </svg>
);

export const BiologyIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <path d="M12 2v4" />
    <path d="M12 18v4" />
    <circle cx="12" cy="12" r="4" />
    <path d="M8 8C6 10 6 14 8 16" />
    <path d="M16 8c2 2 2 6 0 8" />
  </svg>
);

export const StethoscopeIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <path d="M6 18h4" />
    <path d="M10 18v-4a2 2 0 1 1 4 0v4" />
    <path d="M14 18h4" />
    <path d="M18 18a2 2 0 1 0 0-4h-2" />
    <path d="M4 14V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v8" />
    <circle cx="12" cy="6" r="1" fill="currentColor" />
  </svg>
);

export const TelegramIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} xmlns="http://www.w3.org/2000/svg">
    <path d="M21.198 2.433a2.242 2.242 0 0 0-1.022.215l-16.5 7.5a2.25 2.25 0 0 0 .126 4.073l3.9 1.205 1.83-3.56a.75.75 0 0 1 1.342.05l2.45 4.18a.75.75 0 0 0 1.32.068l2.1-3.26 3.81 2.82a2.25 2.25 0 0 0 3.18-1.26l3.03-14.5a2.25 2.25 0 0 0-2.53-2.637ZM9.542 14.22l-.012 3.37-1.83-5.55 4.32-3.27c.24-.18.56.12.42.36L9.542 14.22Z" />
  </svg>
);

export const BookOpenIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

export const CogIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

export const EditIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

export const UsersIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

export const BarChartIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <line x1="12" y1="20" x2="12" y2="10" />
    <line x1="18" y1="20" x2="18" y2="4" />
    <line x1="6" y1="20" x2="6" y2="16" />
  </svg>
);

export const ArrowRightIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

export const CheckIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const XIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

export const MenuIcon = ({ size = 24, color = "currentColor" }: IconProps) => (
  <svg {...iconDefaults} width={size} height={size} color={color}>
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
);

export const ChevronIcon = ({ size = 24, color = "currentColor", direction = "down" }: IconProps & { direction?: "up" | "down" }) => (
  <svg {...iconDefaults} width={size} height={size} color={color} style={{ transform: direction === "up" ? "rotate(180deg)" : undefined }}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);
