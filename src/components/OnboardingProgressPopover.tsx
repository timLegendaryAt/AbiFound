import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Rocket, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useOnboardingStages, type OnboardingStage } from '@/hooks/useOnboardingStages';

interface OnboardingProgressPopoverProps {
  onOpenStage: (stage: OnboardingStage) => void;
  className?: string;
  style?: React.CSSProperties;
}

export function OnboardingProgressPopover({ onOpenStage, className, style }: OnboardingProgressPopoverProps) {
  const { stages, completedStageIds, allComplete } = useOnboardingStages();
  const [popoverOpen, setPopoverOpen] = useState(false);

  if (allComplete || stages.length === 0) return null;

  const completedCount = completedStageIds.length;
  const totalCount = stages.length;

  const handleStageClick = (stage: OnboardingStage) => {
    setPopoverOpen(false);
    onOpenStage(stage);
  };

  return (
    <Tooltip>
      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className={cn("relative", className)} style={style}>
              <Rocket className="h-4 w-4" />
              <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
                {totalCount - completedCount}
              </span>
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="right">Set up your account</TooltipContent>
        <PopoverContent align="start" side="right" className="w-72 p-0">
          <div className="p-4 border-b">
            <p className="font-semibold text-sm">Set up your account</p>
            <p className="text-xs text-muted-foreground">{completedCount} of {totalCount} complete</p>
          </div>
          <div className="py-1">
            {stages.map(stage => {
              const done = completedStageIds.includes(stage.id);
              return (
                <button
                  key={stage.id}
                  onClick={() => handleStageClick(stage)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-accent transition-colors"
                >
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${done ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground/40'}`}>
                    {done && <Check className="h-3 w-3" />}
                  </span>
                  <span className={done ? 'text-muted-foreground line-through' : 'text-foreground'}>{stage.title}</span>
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </Tooltip>
  );
}
