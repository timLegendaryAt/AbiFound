import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import type { Update } from '@/hooks/useUpdates';

interface UpdateItemProps {
  update: Update;
  isActive: boolean;
  onClick: () => void;
}

export function UpdateItem({ update, isActive, onClick }: UpdateItemProps) {
  const statusColors = {
    sent: 'bg-green-500/10 text-green-600 border-green-500/20',
    scheduled: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
    draft: 'bg-muted text-muted-foreground border-muted',
  };

  const previewContent = update.content
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // Remove markdown links, keep text
    .slice(0, 60);

  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left p-3 rounded-lg transition-colors',
        'hover:bg-accent/50',
        isActive && 'bg-accent'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-medium text-sm truncate flex-1">{update.title}</h4>
        <Badge 
          variant="outline" 
          className={cn('text-xs capitalize shrink-0', statusColors[update.status])}
        >
          {update.status}
        </Badge>
      </div>
      
      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
        {previewContent}
        {update.content.length > 60 && '...'}
      </p>
      
      <div className="flex items-center justify-between mt-2">
        <span className="text-xs text-muted-foreground">
          {format(new Date(update.created_at), 'MMM d, yyyy')}
        </span>
        {update.status === 'scheduled' && update.scheduled_for && (
          <span className="text-xs text-yellow-600">
            {format(new Date(update.scheduled_for), 'MMM d, h:mm a')}
          </span>
        )}
      </div>
    </button>
  );
}
