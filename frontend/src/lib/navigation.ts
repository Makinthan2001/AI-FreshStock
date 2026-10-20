import { Role } from './api/types';

export interface NavItem {
  title: string;
  href: string;
  iconName: string;
  badge?: string;
  section?: 'operations' | 'management' | 'intelligence' | 'system';
}

export const ADMIN_NAV_ITEMS: NavItem[] = [
  // Operations
  { title: 'Dashboard', href: '/dashboard', iconName: 'LayoutDashboard', section: 'operations' },
  { title: 'Weighing Station', href: '/admin/weighing', iconName: 'Scale', section: 'operations' },
  { title: 'QR Labels', href: '/admin/labels', iconName: 'QrCode', section: 'operations' },
  { title: 'POS and Sales', href: '/admin/pos', iconName: 'CreditCard', section: 'operations' },
  { title: 'Refunds', href: '/refunds', iconName: 'RotateCcw', section: 'operations' },

  // Management
  { title: 'Products', href: '/products', iconName: 'Package', section: 'management' },
  { title: 'Categories', href: '/categories', iconName: 'Tags', section: 'management' },
  { title: 'Suppliers', href: '/suppliers', iconName: 'Truck', section: 'management' },
  { title: 'Purchases', href: '/purchases', iconName: 'ShoppingBag', section: 'management' },
  { title: 'Inventory', href: '/inventory', iconName: 'Boxes', section: 'management' },
  { title: 'Batches and Expiry', href: '/batches', iconName: 'Clock', section: 'management' },
  { title: 'Wastage', href: '/wastage', iconName: 'Trash2', section: 'management' },

  // Intelligence
  { title: 'Demand Forecasts', href: '/forecasts', iconName: 'TrendingUp', section: 'intelligence' },
  { title: 'Smart Replenishment', href: '/replenishment', iconName: 'Sparkles', section: 'intelligence' },
  { title: 'Profit Optimisation', href: '/profit-optimisation', iconName: 'BarChart3', section: 'intelligence' },
  { title: 'AI Assistant', href: '/ai-assistant', iconName: 'Bot', section: 'intelligence' },

  // System
  { title: 'Reports', href: '/reports', iconName: 'FileText', section: 'system' },
  { title: 'Notifications', href: '/notifications', iconName: 'Bell', section: 'system' },
  { title: 'User Management', href: '/users', iconName: 'Users', section: 'system' },
  { title: 'Audit Logs', href: '/audit-logs', iconName: 'ShieldCheck', section: 'system' },
  { title: 'Settings', href: '/settings', iconName: 'Settings', section: 'system' },
];

export const WEIGHER_NAV_ITEMS: NavItem[] = [
  { title: 'Weighing Station', href: '/weighing', iconName: 'Scale', section: 'operations' },
  { title: 'Generate Label', href: '/weighing', iconName: 'QrCode', section: 'operations' },
  { title: 'Label History', href: '/labels', iconName: 'History', section: 'operations' },
  { title: 'My Activity', href: '/weigher/activity', iconName: 'Activity', section: 'operations' },
];

export const CASHIER_NAV_ITEMS: NavItem[] = [
  { title: 'POS Checkout', href: '/pos', iconName: 'CreditCard', section: 'operations' },
  { title: 'Scan QR Label', href: '/pos', iconName: 'QrCode', section: 'operations' },
  { title: 'Cart and Payment', href: '/pos', iconName: 'ShoppingBag', section: 'operations' },
  { title: 'Receipts', href: '/receipts', iconName: 'Receipt', section: 'operations' },
  { title: 'My Sales', href: '/sales', iconName: 'BarChart3', section: 'operations' },
  { title: 'Shift Summary', href: '/shift', iconName: 'Clock', section: 'operations' },
];

export function getNavItemsForRole(role: Role): NavItem[] {
  switch (role) {
    case 'ADMIN':
      return ADMIN_NAV_ITEMS;
    case 'WEIGHER':
      return WEIGHER_NAV_ITEMS;
    case 'CASHIER':
      return CASHIER_NAV_ITEMS;
    default:
      return [];
  }
}

export function getDefaultHomeRouteForRole(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/dashboard';
    case 'WEIGHER':
      return '/weighing';
    case 'CASHIER':
      return '/pos';
    default:
      return '/login';
  }
}
