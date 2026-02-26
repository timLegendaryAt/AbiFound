import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import type { MenuSection } from '@/config/adminSections';

interface SettingsSidebarProps {
  sections: MenuSection[];
}

export function SettingsSidebar({ sections }: SettingsSidebarProps) {
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="w-64 h-full bg-sidebar-background border-r border-sidebar-border p-4 overflow-auto">
      {/* Menu sections */}
      <nav className="space-y-3">
        {sections.map((section) => (
          <div key={section.title}>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 px-2">
              {section.title}
            </h3>
            <ul className="space-y-0">
              {section.items.map((item) => (
                <li key={item.path}>
                  {item.comingSoon ? (
                    <div
                      className={cn(
                        'flex items-center gap-2 px-2 py-1 rounded-md text-sm',
                        'text-muted-foreground cursor-not-allowed opacity-60'
                      )}
                    >
                      <item.icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                      <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0">
                        Soon
                      </Badge>
                    </div>
                  ) : (
                    <Link
                      to={item.path}
                      className={cn(
                        'flex items-center gap-2 px-2 py-1 rounded-md text-sm transition-colors',
                        isActive(item.path)
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground font-medium'
                          : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
                      )}
                    >
                      <item.icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}
