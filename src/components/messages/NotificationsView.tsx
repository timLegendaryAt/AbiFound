import { Bell } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { NotificationCard } from './NotificationCard';
import { Notification } from '@/hooks/useNotifications';

interface NotificationsViewProps {
  notifications: Notification[];
  onSave: (id: string) => void;
  onArchive: (id: string) => void;
  onDelete: (id: string) => void;
  onMarkAsRead: (id: string) => void;
  loading?: boolean;
}

export function NotificationsView({
  notifications,
  onSave,
  onArchive,
  onDelete,
  onMarkAsRead,
  loading = false,
}: NotificationsViewProps) {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground">Loading notifications...</div>
      </div>
    );
  }

  if (notifications.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <Bell className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="text-lg font-medium mb-2">No new notifications</h3>
        <p className="text-muted-foreground text-sm max-w-md">
          You're all caught up! New notifications will appear here when you receive them.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <h2 className="text-lg font-semibold">New Notifications</h2>
        <p className="text-sm text-muted-foreground">
          {notifications.length} notification{notifications.length !== 1 ? 's' : ''}
        </p>
      </div>
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4 max-w-2xl">
          {notifications.map((notification) => (
            <NotificationCard
              key={notification.id}
              notification={notification}
              onSave={onSave}
              onArchive={onArchive}
              onDelete={onDelete}
              onMarkAsRead={onMarkAsRead}
            />
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
