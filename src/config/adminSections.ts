import { User, Building2, Palette, Plug, Presentation, AlertTriangle, CircleDot, Bot, ShieldCheck, FileText, Mail, Layers, LucideIcon } from 'lucide-react';

export interface MenuItem {
  path: string;
  label: string;
  icon: LucideIcon;
  comingSoon?: boolean;
}

export interface MenuSection {
  title: string;
  items: MenuItem[];
}

export const adminSections: MenuSection[] = [
  {
    title: 'General',
    items: [
      { path: '/admin/profile', label: 'Profile', icon: User },
      { path: '/admin/branding', label: 'Branding', icon: Palette },
      { path: '/admin/integrations', label: 'Integrations', icon: Plug },
    ],
  },
  {
    title: 'Management',
    items: [
      { path: '/admin/companies', label: 'Companies', icon: Building2 },
      { path: '/admin/errors', label: 'Errors', icon: AlertTriangle },
      { path: '/admin/access', label: 'Access', icon: Layers },
    ],
  },
  {
    title: 'Canvas',
    items: [
      { path: '/admin/canvas', label: 'Canvas Overview', icon: CircleDot },
      { path: '/admin/datapoints', label: 'Data Architecture', icon: CircleDot },
    ],
  },
  {
    title: 'Builders',
    items: [
      { path: '/admin/forms', label: 'Forms', icon: FileText },
    ],
  },
  {
    title: 'AI',
    items: [
      { path: '/admin/systems', label: 'Systems', icon: Bot },
      { path: '/admin/agents', label: 'Agents', icon: User },
      { path: '/admin/gates', label: 'Gates', icon: ShieldCheck },
    ],
  },
  {
    title: 'Communications',
    items: [
      { path: '/admin/communications', label: 'Communications', icon: Mail },
    ],
  },
  {
    title: 'External',
    items: [
      { path: '/admin/deck', label: 'Deck', icon: Presentation },
    ],
  },
];