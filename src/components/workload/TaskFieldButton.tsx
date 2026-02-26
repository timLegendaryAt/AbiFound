import { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface TaskFieldButtonProps {
  icon: ReactNode;
  label: string;
  value?: string;
  hasValue?: boolean;
  children: ReactNode;
  className?: string;
  align?: 'start' | 'center' | 'end';
}

export function TaskFieldButton({
  icon,
  label,
  value,
  hasValue = false,
  children,
  className,
  align = 'start',
}: TaskFieldButtonProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            'h-8 justify-start text-left font-normal',
            !hasValue && 'text-muted-foreground',
            className
          )}
        >
          <span className="mr-2 h-3.5 w-3.5 shrink-0">{icon}</span>
          <span className="truncate">{value || label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2 z-50" align={align}>
        {children}
      </PopoverContent>
    </Popover>
  );
}

interface TaskFieldOptionProps {
  selected?: boolean;
  onClick: () => void;
  children: ReactNode;
  icon?: ReactNode;
}

export function TaskFieldOption({
  selected,
  onClick,
  children,
  icon,
}: TaskFieldOptionProps) {
  return (
    <Button
      variant={selected ? 'secondary' : 'ghost'}
      size="sm"
      className="w-full justify-start gap-2"
      onClick={onClick}
    >
      {icon}
      {children}
    </Button>
  );
}
