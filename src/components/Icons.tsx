import type { ReactNode } from 'react';

const P = (d: ReactNode) => function Icon({ size = 22 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
};

export const IconHome = P(<><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>);
export const IconPos = P(<><rect x="4" y="3" width="16" height="6" rx="1" /><path d="M6 9v12h12V9" /><path d="M9 13h6M9 17h6" /></>);
export const IconSales = P(<><path d="M3 20h18" /><path d="M5 20V12M10 20V6M15 20v-9M20 20V9" /><path d="M4 8l5-4 4 3 7-5" /></>);
export const IconProducts = P(<><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M3 7l9 5 9-5M12 12v10" /></>);
export const IconInventory = P(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3v3h6V3" /><path d="M9 12l2 2 4-4" /></>);
export const IconCustomers = P(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-7 8-7s8 3 8 7" /></>);
export const IconReports = P(<><path d="M3 20h18" /><path d="M6 20v-7M11 20V8M16 20v-5M21 20V5" /></>);
export const IconSettings = P(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></>);
export const IconUsers = P(<><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6" /><path d="M17 4.5a3.5 3.5 0 010 7M22 20c0-3-2-5-5-5.7" /></>);
export const IconSearch = P(<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>);
export const IconBell = P(<><path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 21a2 2 0 004 0" /></>);
export const IconBarcode = P(<><path d="M4 5v14M7 5v14M11 5v14M14 5v14M18 5v14M20 5v14" strokeWidth="2.2" /></>);
export const IconCart = P(<><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /><path d="M2 3h3l2.7 12.4a1 1 0 001 .8h9.1a1 1 0 001-.8L21 7H6" /></>);
export const IconTrash = P(<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>);
export const IconPlus = P(<><path d="M12 5v14M5 12h14" /></>);
export const IconMinus = P(<><path d="M5 12h14" /></>);
export const IconUserPlus = P(<><circle cx="10" cy="8" r="4" /><path d="M2 21c0-4 3.5-7 8-7M19 8v6M16 11h6" /></>);
export const IconReturn = P(<><path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.4" /><path d="M3 4v4h4" /></>);
export const IconDrawer = P(<><rect x="2" y="9" width="20" height="10" rx="2" /><path d="M6 9l2-5h8l2 5M9 14h6" /></>);
export const IconWallet = P(<><rect x="3" y="6" width="18" height="14" rx="3" /><path d="M3 10h18M16 15h2" /></>);
export const IconCard = P(<><rect x="2" y="5" width="20" height="14" rx="2.5" /><path d="M2 10h20M6 15h4" /></>);
export const IconPhone = P(<><rect x="7" y="2" width="10" height="20" rx="2.5" /><path d="M11 18h2" /></>);
export const IconPrinter = P(<><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="9" rx="2" /><path d="M7 14h10v7H7z" /></>);
export const IconChevron = P(<><path d="M6 9l6 6 6-6" /></>);
export const IconGrid = P(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>);
export const IconShirt = P(<><path d="M8 3L3 6l2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 01-8 0z" /></>);
export const IconShoe = P(<><path d="M2 16c0-1 1-2 2-2l5-3 3 2 4 1c3 1 6 1 6 4v2H2z" /><path d="M9 11l2-3" /></>);
export const IconBag = P(<><path d="M5 8h14l1 13H4z" /><path d="M9 8V6a3 3 0 016 0v2" /></>);
export const IconHat = P(<><path d="M3 17h18" /><path d="M5 17c0-5 3-9 7-9s7 4 7 9" /><path d="M12 8V5" /></>);
export const IconLotus = P(<><path d="M12 21c-4 0-7-3-8-8 3 0 5 1 6 3 0-4 1-8 2-11 1 3 2 7 2 11 1-2 3-3 6-3-1 5-4 8-8 8z" /></>);
export const IconBall = P(<><circle cx="12" cy="12" r="9" /><path d="M12 3v18M3 12h18M5.6 5.6c4 3 9 3 12.8 0M5.6 18.4c4-3 9-3 12.8 0" /></>);
export const IconBox = P(<><path d="M12 2l9 5v10l-9 5-9-5V7z" /></>);
export const IconStore = P(<><path d="M3 9l1.5-5h15L21 9" /><path d="M3 9a3 3 0 006 0 3 3 0 006 0 3 3 0 006 0" /><path d="M5 12v9h14v-9" /></>);
export const IconX = P(<><path d="M6 6l12 12M18 6L6 18" /></>);
export const IconCheck = P(<><path d="M5 12l5 5 9-10" /></>);

export const CATEGORY_ICONS: Record<string, (p: { size?: number }) => ReactNode> = {
  grid: IconGrid, shirt: IconShirt, shoe: IconShoe, bag: IconBag, hat: IconHat, phone: IconPhone, home: IconHome, lotus: IconLotus, ball: IconBall, box: IconBox
};
export function CategoryIcon({ name, size = 22 }: { name: string; size?: number }) {
  const C = CATEGORY_ICONS[name] ?? IconBox;
  return <C size={size} />;
}
