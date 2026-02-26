import { useState } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Folder,
  Briefcase,
  Code,
  Database,
  FileText,
  Globe,
  Heart,
  Home,
  Layers,
  LayoutGrid,
  Lightbulb,
  Mail,
  MessageSquare,
  Package,
  PieChart,
  Rocket,
  Search,
  Settings,
  ShoppingCart,
  Star,
  Target,
  TrendingUp,
  Users,
  Zap,
  Building2,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const AREA_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#ec4899',
  '#84cc16',
];

const AREA_ICONS: { name: string; icon: LucideIcon }[] = [
  { name: 'folder', icon: Folder },
  { name: 'briefcase', icon: Briefcase },
  { name: 'building', icon: Building2 },
  { name: 'code', icon: Code },
  { name: 'database', icon: Database },
  { name: 'file-text', icon: FileText },
  { name: 'globe', icon: Globe },
  { name: 'heart', icon: Heart },
  { name: 'home', icon: Home },
  { name: 'layers', icon: Layers },
  { name: 'layout-grid', icon: LayoutGrid },
  { name: 'lightbulb', icon: Lightbulb },
  { name: 'mail', icon: Mail },
  { name: 'message-square', icon: MessageSquare },
  { name: 'package', icon: Package },
  { name: 'pie-chart', icon: PieChart },
  { name: 'rocket', icon: Rocket },
  { name: 'search', icon: Search },
  { name: 'settings', icon: Settings },
  { name: 'shopping-cart', icon: ShoppingCart },
  { name: 'star', icon: Star },
  { name: 'target', icon: Target },
  { name: 'trending-up', icon: TrendingUp },
  { name: 'users', icon: Users },
  { name: 'zap', icon: Zap },
];

export function getAreaIcon(iconName: string | null): LucideIcon {
  const found = AREA_ICONS.find((i) => i.name === iconName);
  return found?.icon || Folder;
}

interface AreaIconPickerProps {
  value: string | null;
  color: string;
  onIconChange: (iconName: string) => void;
  onColorChange: (color: string) => void;
}

export function AreaIconPicker({ value, color, onIconChange, onColorChange }: AreaIconPickerProps) {
  const [open, setOpen] = useState(false);
  const CurrentIcon = getAreaIcon(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <CurrentIcon
            className="h-4 w-4"
            style={{ color: color || '#6366f1' }}
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-64 p-2"
        align="start"
        onClick={(e) => e.stopPropagation()}
      >
        <ScrollArea className="h-48">
          <div className="grid grid-cols-5 gap-1">
            {AREA_ICONS.map(({ name, icon: Icon }) => (
              <Button
                key={name}
                variant="ghost"
                size="icon"
                className={cn(
                  'h-10 w-10',
                  value === name && 'bg-primary/10 text-primary'
                )}
                onClick={() => onIconChange(name)}
              >
                <Icon className="h-5 w-5" />
              </Button>
            ))}
          </div>
        </ScrollArea>
        <Separator className="my-2" />
        <div className="px-1">
          <p className="text-xs text-muted-foreground mb-2">Color</p>
          <div className="flex gap-1.5 flex-wrap">
            {AREA_COLORS.map((c) => (
              <button
                key={c}
                className={cn(
                  'h-6 w-6 rounded-full transition-all',
                  color === c && 'ring-2 ring-offset-2 ring-primary'
                )}
                style={{ backgroundColor: c }}
                onClick={() => onColorChange(c)}
              />
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
