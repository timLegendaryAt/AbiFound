import { Star, Archive, Bell } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Notification } from '@/hooks/useNotifications';
import { format } from 'date-fns';

interface NotificationItemProps {
  notification: Notification;
  isActive: boolean;
  onClick: () => void;
}

export function NotificationItem({ notification, isActive, onClick }: NotificationItemProps) {
  const statusIcon = notification.status === 'saved' ? (
    <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
  ) : notification.status === 'archived' ? (
    <Archive className="h-4 w-4 text-muted-foreground" />
  ) : (
    <Bell className="h-4 w-4 text-muted-foreground" />
  );

  return (
    <div
      onClick={onClick}
      className={cn(
        "flex items-start gap-3 p-3 rounded-lg cursor-pointer transition-colors",
        isActive 
          ? "bg-accent" 
          : "hover:bg-accent/50"
      )}
    >
      <div className="flex-shrink-0 mt-0.5">
        {statusIcon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium text-sm truncate">{notification.title}</p>
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">
          {notification.content}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {format(new Date(notification.created_at), 'MMM d, h:mm a')}
        </p>
      </div>
    </div>
  );
}
