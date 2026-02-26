// Cards renderer for entity lists
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FileText, User, Building, Package, Star, Folder } from 'lucide-react';
import type { CardsConfig } from '../types';

interface CardsRendererProps {
  config: CardsConfig;
}

function getIcon(iconName?: string) {
  switch (iconName?.toLowerCase()) {
    case 'user':
    case 'person':
      return User;
    case 'building':
    case 'company':
    case 'organization':
      return Building;
    case 'package':
    case 'product':
      return Package;
    case 'star':
    case 'favorite':
      return Star;
    case 'folder':
    case 'category':
      return Folder;
    default:
      return FileText;
  }
}

export function CardsRenderer({ config }: CardsRendererProps) {
  const { items } = config;

  if (!items?.length) {
    return (
      <p className="text-sm text-muted-foreground italic">No cards available</p>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {items.map((item, idx) => {
        const IconComponent = getIcon(item.icon);
        
        return (
          <Card key={idx} className="overflow-hidden hover:shadow-md transition-shadow">
            <CardHeader className="pb-2">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-primary/10 rounded-md">
                  <IconComponent className="h-4 w-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-base font-semibold text-foreground truncate">
                    {item.title}
                  </CardTitle>
                  {item.subtitle && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {item.subtitle}
                    </p>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <p className="text-sm text-muted-foreground line-clamp-3">
                {item.content}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
