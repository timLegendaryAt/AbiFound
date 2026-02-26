import { useState } from 'react';
import { Search, ChevronDown, Bell, MessageSquare, FileText, Star, Archive } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { NotificationItem } from './NotificationItem';
import { Notification } from '@/hooks/useNotifications';

interface NotificationsListProps {
  savedNotifications: Notification[];
  archivedNotifications: Notification[];
  activeNotificationId: string | null;
  onSelectNotification: (id: string) => void;
  onSwitchToMessages: () => void;
  onSwitchToUpdates: () => void;
  loading?: boolean;
}

export function NotificationsList({
  savedNotifications,
  archivedNotifications,
  activeNotificationId,
  onSelectNotification,
  onSwitchToMessages,
  onSwitchToUpdates,
  loading = false,
}: NotificationsListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'saved' | 'archived'>('saved');

  const currentNotifications = activeTab === 'saved' ? savedNotifications : archivedNotifications;
  
  const filteredNotifications = currentNotifications.filter(
    (notification) =>
      notification.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      notification.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full border-r">
      {/* Header */}
      <div className="p-4 border-b space-y-3">
        <div className="flex items-center justify-between">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-1 px-2 font-semibold text-lg">
                Notifications
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={onSwitchToMessages}>
                <MessageSquare className="h-4 w-4 mr-2" />
                Messages
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onSwitchToUpdates}>
                <FileText className="h-4 w-4 mr-2" />
                Announcements
              </DropdownMenuItem>
              <DropdownMenuItem disabled>
                <Bell className="h-4 w-4 mr-2" />
                Notifications
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search notifications..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'saved' | 'archived')}>
          <TabsList className="w-full">
            <TabsTrigger value="saved" className="flex-1 gap-1">
              <Star className="h-3 w-3" />
              Saved
            </TabsTrigger>
            <TabsTrigger value="archived" className="flex-1 gap-1">
              <Archive className="h-3 w-3" />
              Archived
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Notification List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-3 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ))
          ) : filteredNotifications.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground text-sm">
              {searchQuery 
                ? 'No notifications match your search' 
                : activeTab === 'saved' 
                  ? 'No saved notifications' 
                  : 'No archived notifications'
              }
            </div>
          ) : (
            filteredNotifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                isActive={notification.id === activeNotificationId}
                onClick={() => onSelectNotification(notification.id)}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
