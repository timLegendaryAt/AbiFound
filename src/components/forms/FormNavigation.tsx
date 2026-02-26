import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface FormNavigationProps {
  current: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
}

export function FormNavigation({ current, total, onPrev, onNext }: FormNavigationProps) {
  if (total === 0) return null;

  return (
    <div className="flex items-center justify-center gap-4 py-4 border-t bg-background">
      <Button
        variant="ghost"
        size="icon"
        onClick={onPrev}
        disabled={current <= 1}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      
      <span className="text-sm text-muted-foreground">
        {current} of {total}
      </span>
      
      <Button
        variant="ghost"
        size="icon"
        onClick={onNext}
        disabled={current >= total}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
