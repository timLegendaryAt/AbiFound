import { AppLayout } from './AppLayout';
import { SettingsSidebar } from './SettingsSidebar';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MenuItem {
  path: string;
  label: string;
  icon: LucideIcon;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
}

export interface SettingsLayoutProps {
  children: React.ReactNode;
  sections: MenuSection[];
  fullHeight?: boolean;
}

export function SettingsLayout({ children, sections, fullHeight }: SettingsLayoutProps) {
  return (
    <AppLayout>
      <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
        {/* Sidebar inside the frame */}
        <SettingsSidebar sections={sections} />
        
        {/* Main content */}
        <main className={cn(
          "flex-1 overflow-auto",
          fullHeight ? "p-0" : "p-6"
        )}>
          {children}
        </main>
      </div>
    </AppLayout>
  );
}
