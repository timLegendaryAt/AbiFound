import { useState } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Users,
  TrendingUp,
  Shield,
  Target,
  DollarSign,
  BarChart3,
  Lightbulb,
  Globe,
  Building2,
  Cpu,
  Heart,
  Scale,
  Megaphone,
  Rocket,
  Briefcase,
  Eye,
  Layers,
  Puzzle,
  Handshake,
  Award,
  Gauge,
  Network,
  Leaf,
  Crown,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const DOMAIN_ICONS: { name: string; icon: LucideIcon }[] = [
  { name: 'users', icon: Users },
  { name: 'trending-up', icon: TrendingUp },
  { name: 'shield', icon: Shield },
  { name: 'target', icon: Target },
  { name: 'dollar-sign', icon: DollarSign },
  { name: 'bar-chart-3', icon: BarChart3 },
  { name: 'lightbulb', icon: Lightbulb },
  { name: 'globe', icon: Globe },
  { name: 'building-2', icon: Building2 },
  { name: 'cpu', icon: Cpu },
  { name: 'heart', icon: Heart },
  { name: 'scale', icon: Scale },
  { name: 'megaphone', icon: Megaphone },
  { name: 'rocket', icon: Rocket },
  { name: 'briefcase', icon: Briefcase },
  { name: 'eye', icon: Eye },
  { name: 'layers', icon: Layers },
  { name: 'puzzle', icon: Puzzle },
  { name: 'handshake', icon: Handshake },
  { name: 'award', icon: Award },
  { name: 'gauge', icon: Gauge },
  { name: 'network', icon: Network },
  { name: 'leaf', icon: Leaf },
  { name: 'crown', icon: Crown },
];

export function getDomainIcon(iconName: string | null): LucideIcon {
  const found = DOMAIN_ICONS.find((i) => i.name === iconName);
  return found?.icon || BarChart3;
}

interface DomainIconPickerProps {
  value: string | null;
  onIconChange: (iconName: string) => void;
}

export function DomainIconPicker({ value, onIconChange }: DomainIconPickerProps) {
  const [open, setOpen] = useState(false);
  const CurrentIcon = getDomainIcon(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <CurrentIcon className="h-4 w-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-56 p-2"
        align="start"
        onClick={(e) => e.stopPropagation()}
      >
        <ScrollArea className="h-48">
          <div className="grid grid-cols-6 gap-1">
            {DOMAIN_ICONS.map(({ name, icon: Icon }) => (
              <Button
                key={name}
                variant="ghost"
                size="icon"
                className={cn(
                  'h-8 w-8',
                  value === name && 'bg-primary/10 text-primary'
                )}
                onClick={() => {
                  onIconChange(name);
                  setOpen(false);
                }}
              >
                <Icon className="h-4 w-4" />
              </Button>
            ))}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
