import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { X, Pencil, Trash2, CheckCircle2, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import type { Update } from '@/hooks/useUpdates';

interface UpdateDetailsProps {
  update: Update;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function UpdateDetails({ update, onClose, onEdit, onDelete }: UpdateDetailsProps) {
  const statusColors = {
    sent: 'bg-green-500/10 text-green-600 border-green-500/20',
    scheduled: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
    draft: 'bg-muted text-muted-foreground border-muted',
  };

  const tagColors: Record<string, string> = {
    funding: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    product: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
    partnership: 'bg-purple-500/10 text-purple-600 border-purple-500/20',
    team: 'bg-orange-500/10 text-orange-600 border-orange-500/20',
    market: 'bg-pink-500/10 text-pink-600 border-pink-500/20',
    milestone: 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
  };

  const priorityColors: Record<string, string> = {
    high: 'bg-red-500/10 text-red-600 border-red-500/20',
    medium: 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20',
    low: 'bg-gray-500/10 text-gray-600 border-gray-500/20',
  };

  // Render content with clickable links
  const renderContent = () => {
    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
    const parts: (string | JSX.Element)[] = [];
    let lastIndex = 0;
    let match;

    while ((match = linkRegex.exec(update.content)) !== null) {
      if (match.index > lastIndex) {
        parts.push(update.content.slice(lastIndex, match.index));
      }
      parts.push(
        <a
          key={match.index}
          href={match[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline hover:text-primary/80"
        >
          {match[1]}
        </a>
      );
      lastIndex = match.index + match[0].length;
    }
    
    if (lastIndex < update.content.length) {
      parts.push(update.content.slice(lastIndex));
    }

    return parts.length > 0 ? parts : update.content;
  };

  // Simplified sync status (no error details for users)
  const getSyncStatus = () => {
    if (update.synced_at) {
      return { label: 'Synced', icon: CheckCircle2, color: 'text-green-600' };
    }
    return { label: 'Pending', icon: Clock, color: 'text-muted-foreground' };
  };

  const syncStatus = getSyncStatus();
  const SyncIcon = syncStatus.icon;

  return (
    <div className="h-full flex flex-col border-l">
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between">
        <h3 className="font-semibold">Update Details</h3>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Status badges */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge 
              variant="outline" 
              className={cn('capitalize', statusColors[update.status])}
            >
              {update.status}
            </Badge>
            <Badge 
              variant="outline" 
              className={cn('capitalize', tagColors[update.tag] || tagColors.milestone)}
            >
              {update.tag || 'milestone'}
            </Badge>
            <Badge 
              variant="outline" 
              className={cn('capitalize', priorityColors[update.priority] || priorityColors.medium)}
            >
              {update.priority || 'medium'}
            </Badge>
          </div>

          {/* Sync status - simplified for users */}
          <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
            <SyncIcon className={cn('h-4 w-4', syncStatus.color)} />
            <span className={cn('text-sm', syncStatus.color)}>{syncStatus.label}</span>
          </div>

          {/* Title */}
          <div>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
              Title
            </h4>
            <p className="font-medium">{update.title}</p>
          </div>

          {/* Content */}
          <div>
            <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
              Content
            </h4>
            <div className="text-sm whitespace-pre-wrap">
              {renderContent()}
            </div>
          </div>

          {/* Timestamps */}
          <div className="space-y-2 pt-4 border-t">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Created</span>
              <span>{format(new Date(update.created_at), 'MMM d, yyyy h:mm a')}</span>
            </div>
            
            {update.sent_at && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Sent</span>
                <span>{format(new Date(update.sent_at), 'MMM d, yyyy h:mm a')}</span>
              </div>
            )}
            
            {update.scheduled_for && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Scheduled for</span>
                <span className="text-yellow-600">
                  {format(new Date(update.scheduled_for), 'MMM d, yyyy h:mm a')}
                </span>
              </div>
            )}

            {update.synced_at && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Synced to AbiVC</span>
                <span className="text-green-600">
                  {format(new Date(update.synced_at), 'MMM d, yyyy h:mm a')}
                </span>
              </div>
            )}
          </div>

          {/* Author */}
          {update.author && (
            <div className="pt-4 border-t">
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Author
              </h4>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-medium">
                  {update.author.full_name?.[0] || update.author.email[0].toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-medium">
                    {update.author.full_name || 'Unknown'}
                  </p>
                  <p className="text-xs text-muted-foreground">{update.author.email}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Actions */}
      <div className="p-4 border-t flex gap-2">
        <Button variant="outline" size="sm" className="flex-1 gap-2" onClick={onEdit}>
          <Pencil className="h-4 w-4" />
          Edit
        </Button>
        <Button 
          variant="outline" 
          size="sm" 
          className="flex-1 gap-2 text-destructive hover:text-destructive" 
          onClick={onDelete}
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      </div>
    </div>
  );
}
