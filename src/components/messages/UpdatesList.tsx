import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Search, Plus, ChevronDown, MessageSquare, FileText } from 'lucide-react';
import { UpdateItem } from './UpdateItem';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Update } from '@/hooks/useUpdates';

interface UpdatesListProps {
  updates: Update[];
  activeUpdateId: string | null;
  onSelectUpdate: (id: string | null) => void;
  loading: boolean;
  onNewUpdate: () => void;
  onSwitchToMessages: () => void;
}

export function UpdatesList({
  updates,
  activeUpdateId,
  onSelectUpdate,
  loading,
  onNewUpdate,
  onSwitchToMessages,
}: UpdatesListProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredUpdates = updates.filter(
    (update) =>
      update.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      update.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col border-r">
      {/* Header */}
      <div className="p-4 border-b flex items-center justify-between">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-1 px-2 font-semibold text-lg">
              Announcements
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="bg-popover">
            <DropdownMenuItem onClick={onSwitchToMessages}>
              <MessageSquare className="h-4 w-4 mr-2" />
              Messages
            </DropdownMenuItem>
            <DropdownMenuItem disabled>
              <FileText className="h-4 w-4 mr-2" />
              Announcements
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button size="icon" variant="ghost" onClick={onNewUpdate}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      {/* Search */}
      <div className="p-3 border-b">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search announcements..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Updates List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {loading ? (
            <div className="p-4 text-center text-muted-foreground text-sm">
              Loading updates...
            </div>
          ) : filteredUpdates.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground text-sm">
              {searchQuery ? 'No announcements found' : 'No announcements yet'}
            </div>
          ) : (
            filteredUpdates.map((update) => (
              <UpdateItem
                key={update.id}
                update={update}
                isActive={update.id === activeUpdateId}
                onClick={() => onSelectUpdate(update.id)}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
