import { User, ClipboardCheck, FileText, Share2, UsersRound, Palette, Calendar, MessageSquare } from 'lucide-react';

export const settingsSections = [
  {
    title: 'User',
    items: [
      { path: '/settings/profile', label: 'Profile', icon: User },
      { path: '/settings/sharing', label: 'Sharing', icon: Share2 },
    ],
  },
  {
    title: 'Communication',
    items: [
      { path: '/settings/messages', label: 'Messages', icon: MessageSquare },
    ],
  },
  {
    title: 'Company',
    items: [
      { path: '/settings/company', label: 'Branding', icon: Palette },
      { path: '/settings/team', label: 'Team', icon: UsersRound },
      { path: '/settings/diligence', label: 'Diligence', icon: ClipboardCheck },
      { path: '/settings/documents', label: 'Documents', icon: FileText },
      { path: '/settings/calendar', label: 'Calendar', icon: Calendar },
    ],
  },
];