import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MentionChipProps {
  tag: string;
  onRemove?: () => void;
  className?: string;
}

export function MentionChip({ tag, onRemove, className }: MentionChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 bg-primary/20 text-primary rounded px-1 py-0.5 text-sm font-medium',
        className
      )}
    >
      //{tag}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }}
          className="ml-0.5 rounded-full p-0.5 hover:bg-primary/30 transition-colors"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}
