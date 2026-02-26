import { Star, Archive, Bell, Trash2, ClipboardList, Calendar, Clock, AtSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Notification } from '@/hooks/useNotifications';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

interface NotificationCardProps {
  notification: Notification;
  onSave: (id: string) => void;
  onArchive: (id: string) => void;
  onDelete: (id: string) => void;
  onMarkAsRead: (id: string) => void;
}

export function NotificationCard({ 
  notification, 
  onSave, 
  onArchive, 
  onDelete,
  onMarkAsRead 
}: NotificationCardProps) {
  const navigate = useNavigate();
  const isUnread = notification.status === 'unread';

  // Mark as read when card is viewed
  if (isUnread) {
    onMarkAsRead(notification.id);
  }

  const handleNavigate = () => {
    if (notification.reference_type === 'workload_task') {
      navigate('/workload');
    } else if (notification.reference_type === 'diligence_plan') {
      navigate('/diligence');
    } else if (notification.reference_type === 'conversation') {
      navigate('/messages');
    }
  };

  const getIcon = () => {
    switch (notification.type) {
      case 'reminder':
        return <Calendar className={cn("h-4 w-4", isUnread ? "text-primary" : "text-muted-foreground")} />;
      case 'due_date':
        return <Clock className={cn("h-4 w-4", isUnread ? "text-orange-500" : "text-muted-foreground")} />;
      case 'mention':
        return <AtSign className={cn("h-4 w-4", isUnread ? "text-blue-500" : "text-muted-foreground")} />;
      case 'diligence':
        return <ClipboardList className={cn("h-4 w-4", isUnread ? "text-primary" : "text-muted-foreground")} />;
      default:
        return <Bell className={cn("h-4 w-4", isUnread ? "text-primary" : "text-muted-foreground")} />;
    }
  };

  const isClickable = notification.reference_type === 'workload_task' || 
                      notification.reference_type === 'diligence_plan' ||
                      notification.reference_type === 'conversation';

  return (
    <Card 
      className={cn(
        "transition-all",
        isUnread && "border-primary/50 bg-primary/5",
        isClickable && "cursor-pointer hover:bg-muted/50"
      )}
      onClick={isClickable ? handleNavigate : undefined}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            {getIcon()}
            <CardTitle className="text-base">{notification.title}</CardTitle>
          </div>
          <div className="flex items-center gap-1">
            <Badge variant="secondary" className="text-xs">
              {notification.type}
            </Badge>
            {isUnread && (
              <Badge variant="default" className="text-xs">
                New
              </Badge>
            )}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {format(new Date(notification.created_at), 'MMMM d, yyyy at h:mm a')}
        </p>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-foreground whitespace-pre-wrap mb-4">
          {notification.content}
        </p>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => onSave(notification.id)}
            className="gap-1"
          >
            <Star className="h-3 w-3" />
            Save
          </Button>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => onArchive(notification.id)}
            className="gap-1"
          >
            <Archive className="h-3 w-3" />
            Archive
          </Button>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => onDelete(notification.id)}
            className="gap-1 text-destructive hover:text-destructive"
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
