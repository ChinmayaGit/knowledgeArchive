import { CalendarClock, FolderTree, House, Inbox, Library, Network, Search, Settings, Waypoints, type LucideIcon } from 'lucide-react';
import type { View } from '../../lib/store';

export interface NavItem { view: View; label: string; icon: LucideIcon }

export const NAV: NavItem[] = [
  { view: 'home', label: 'Home', icon: House },
  { view: 'inbox', label: 'Inbox', icon: Inbox },
  { view: 'explore', label: 'Explore', icon: Network },
  { view: 'categories', label: 'Categories', icon: FolderTree },
  { view: 'collections', label: 'Collections', icon: Library },
  { view: 'connections', label: 'Connections', icon: Waypoints },
  { view: 'timeline', label: 'Timeline', icon: CalendarClock },
  { view: 'search', label: 'Search', icon: Search },
];

export const SETTINGS_NAV: NavItem = { view: 'settings', label: 'Settings', icon: Settings };
export const MOBILE_NAV: View[] = ['home', 'inbox', 'explore', 'search', 'settings'];
export const ALL_NAV = [...NAV, SETTINGS_NAV];
