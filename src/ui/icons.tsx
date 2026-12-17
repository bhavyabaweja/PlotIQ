import type { ReactNode } from 'react';
const I = ({ children, size = 16 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
);
export const IconPlus = () => <I><path d="M12 5v14M5 12h14" /></I>;
export const IconMinus = () => <I><path d="M5 12h14" /></I>;
export const IconRotL = () => <I><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /></I>;
export const IconRotR = () => <I><path d="M21 12a9 9 0 1 1-3-6.7" /><path d="M21 4v5h-5" /></I>;
export const IconFit = () => <I><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></I>;
export const IconCube = () => <I><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" /></I>;
export const IconPlan = () => <I><rect x="4" y="4" width="16" height="16" rx="1.5" /><path d="M4 12h16M12 4v16" /></I>;
export const IconNorth = () => <I><path d="M12 3l4 9-4-2-4 2z" fill="currentColor" /><path d="M12 14v7" /></I>;
export const IconLayers = () => <I><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 13l9 5 9-5" /></I>;
export const IconChevron = ({ open }: { open: boolean }) => <span className={`chev ${open ? 'open' : ''}`}><I size={14}><path d="M9 6l6 6-6 6" /></I></span>;
export const IconSidebar = () => <I><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></I>;
export const IconInfo = () => <I><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></I>;
export const IconPin = () => <I><path d="M12 21s-6-5.6-6-10a6 6 0 0 1 12 0c0 4.4-6 10-6 10z" /><circle cx="12" cy="11" r="2" /></I>;
export const IconBuilding = () => <I><path d="M5 21V5l9-2v18M14 8h5v13M8 8h2M8 12h2M8 16h2" /></I>;
export const IconCheck = () => <I size={14}><path d="M5 12l5 5 9-10" /></I>;
export const IconWarn = () => <I><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></I>;

/** Small silhouettes for the design cards. */
export function Silhouette({ strategy }: { strategy: 'tower' | 'garden' | 'wide' }) {
  return (
    <svg width="44" height="40" viewBox="0 0 44 40" aria-hidden="true" focusable="false">
      <rect x="0" y="36" width="44" height="2" rx="1" fill="#cbd5e1" />
      {strategy === 'tower' && <><rect x="15" y="3" width="14" height="33" rx="1.5" fill="#0f766e" /><path d="M15 9h14M15 15h14M15 21h14M15 27h14" stroke="#fff" strokeOpacity=".55" /></>}
      {strategy === 'garden' && <><rect x="10" y="14" width="24" height="22" rx="1.5" fill="#0f766e" /><path d="M10 20h24M10 26h24M10 32h24" stroke="#fff" strokeOpacity=".55" /></>}
      {strategy === 'wide' && <><rect x="3" y="24" width="38" height="12" rx="1.5" fill="#0f766e" /><path d="M3 30h38" stroke="#fff" strokeOpacity=".55" /></>}
    </svg>
  );
}
export function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="7" fill="#0f766e" />
      <path d="M8 24V12l7-3v15M15 14h9v10" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M10.5 15.5h2M10.5 19h2M18 18h3M18 21h3" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
