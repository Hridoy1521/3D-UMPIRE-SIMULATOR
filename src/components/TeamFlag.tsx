import React from 'react';

interface TeamFlagProps {
  teamId: string;
  className?: string;
}

export const TeamFlag: React.FC<TeamFlagProps> = ({ teamId, className = 'h-4 w-6' }) => {
  switch (teamId) {
    case 'bangladesh':
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="20" fill="#006a4e" />
          <circle cx="13.5" cy="10" r="5.5" fill="#f42a41" />
        </svg>
      );
    case 'india':
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="6.67" y="0" fill="#ff9933" />
          <rect width="30" height="6.67" y="6.67" fill="#ffffff" />
          <rect width="30" height="6.67" y="13.33" fill="#138808" />
          <circle cx="15" cy="10" r="2.3" fill="none" stroke="#000080" strokeWidth="0.9" />
          <circle cx="15" cy="10" r="0.6" fill="#000080" />
        </svg>
      );
    case 'australia':
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="20" fill="#012169" />
          <rect width="13" height="9" fill="#012169" />
          <path d="M0 0 L13 9 M13 0 L0 9" stroke="#ffffff" strokeWidth="1.5" />
          <path d="M0 0 L13 9 M13 0 L0 9" stroke="#c8102e" strokeWidth="0.7" />
          <path d="M6.5 0 V9 M0 4.5 H13" stroke="#ffffff" strokeWidth="2.2" />
          <path d="M6.5 0 V9 M0 4.5 H13" stroke="#c8102e" strokeWidth="1.2" />
          <circle cx="7" cy="14" r="1.4" fill="#ffffff" />
          <circle cx="22" cy="5.5" r="0.9" fill="#ffffff" />
          <circle cx="25" cy="9" r="0.9" fill="#ffffff" />
          <circle cx="20" cy="10.5" r="0.9" fill="#ffffff" />
          <circle cx="22.5" cy="15" r="1.0" fill="#ffffff" />
        </svg>
      );
    case 'england':
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="20" fill="#ffffff" />
          <rect x="12.5" y="0" width="5" height="20" fill="#ce1124" />
          <rect x="0" y="7.5" width="30" height="5" fill="#ce1124" />
        </svg>
      );
    case 'pakistan':
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="20" fill="#01411c" />
          <rect width="7.5" height="20" fill="#ffffff" />
          <circle cx="19" cy="10" r="4.6" fill="#ffffff" />
          <circle cx="20.4" cy="9.2" r="3.9" fill="#01411c" />
          <polygon points="21.5,6.8 22.1,8.4 23.8,8.4 22.4,9.4 22.9,11 21.5,10 20.1,11 20.6,9.4 19.2,8.4 20.9,8.4" fill="#ffffff" />
        </svg>
      );
    case 'south_africa':
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="10" y="0" fill="#e03c31" />
          <rect width="30" height="10" y="10" fill="#001489" />
          <polygon points="0,0 13,10 0,20" fill="#000000" />
          <path d="M0 0 L13 10 L30 10 M0 20 L13 10" stroke="#ffffff" strokeWidth="4.2" fill="none" />
          <path d="M0 0 L13 10 L30 10 M0 20 L13 10" stroke="#007749" strokeWidth="2.8" fill="none" />
          <polygon points="0,2.5 9.5,10 0,17.5" fill="none" stroke="#ffb81c" strokeWidth="1.4" />
        </svg>
      );
    case 'new_zealand':
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="20" fill="#00247d" />
          <path d="M0 0 L13 9 M13 0 L0 9" stroke="#ffffff" strokeWidth="1.5" />
          <path d="M0 0 L13 9 M13 0 L0 9" stroke="#cc142b" strokeWidth="0.7" />
          <path d="M6.5 0 V9 M0 4.5 H13" stroke="#ffffff" strokeWidth="2.2" />
          <path d="M6.5 0 V9 M0 4.5 H13" stroke="#cc142b" strokeWidth="1.2" />
          <circle cx="22" cy="5.2" r="1.2" fill="#cc142b" stroke="#ffffff" strokeWidth="0.5" />
          <circle cx="25.2" cy="9" r="1.1" fill="#cc142b" stroke="#ffffff" strokeWidth="0.5" />
          <circle cx="19.3" cy="9.8" r="1.1" fill="#cc142b" stroke="#ffffff" strokeWidth="0.5" />
          <circle cx="22.3" cy="14.8" r="1.3" fill="#cc142b" stroke="#ffffff" strokeWidth="0.5" />
        </svg>
      );
    case 'sri_lanka':
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="20" fill="#ffbe29" />
          <rect x="1.5" y="1.5" width="4" height="17" fill="#00534e" />
          <rect x="5.5" y="1.5" width="4" height="17" fill="#eb7400" />
          <rect x="11" y="1.5" width="17.5" height="17" fill="#8d153a" />
          <rect x="16" y="7" width="8" height="5.5" rx="1" fill="#ffbe29" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 30 20" className={`${className} rounded-[3px] border border-white/20 shrink-0`} aria-hidden="true">
          <rect width="30" height="20" fill="#1e3a5f" />
          <circle cx="15" cy="10" r="4" fill="#f59e0b" />
        </svg>
      );
  }
};
