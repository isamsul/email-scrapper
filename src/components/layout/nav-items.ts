import {
  Briefcase,
  Download,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Settings,
  Target,
  Upload,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  admin?: boolean;
}

export const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/upload', label: 'Upload lists', icon: Upload },
  { href: '/dashboard/lists', label: 'Lists', icon: ListChecks },
  { href: '/dashboard/jobs', label: 'Jobs', icon: Briefcase },
  { href: '/dashboard/exports', label: 'Export', icon: Download },
  { href: '/dashboard/targets', label: 'Target lists', icon: Target },
  { href: '/dashboard/config', label: 'Scraper config', icon: Settings },
  { href: '/dashboard/users', label: 'Users', icon: Users, admin: true },
  { href: '/dashboard/health', label: 'System health', icon: Gauge, admin: true },
];
