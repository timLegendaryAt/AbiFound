import { useState } from "react";
import { Hash, MessageSquare, Plus, ChevronDown, ChevronRight, Search, LayoutDashboard, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { FirmChannel } from "@/hooks/useFirmChannels";

interface FirmChannelSidebarProps {
  channels: FirmChannel[];
  activeChannelId: string | null;
  isOverview: boolean;
  onSelectChannel: (id: string) => void;
  onSelectOverview: () => void;
  loading: boolean;
  onNewChannel: (type: 'channel' | 'dm') => void;
  unreadByChannel?: Map<string, number>;
  onSwitchToAnnouncements?: () => void;
}

export function FirmChannelSidebar({
  channels, activeChannelId, isOverview, onSelectChannel, onSelectOverview, loading,
  onNewChannel, unreadByChannel = new Map(), onSwitchToAnnouncements,
}: FirmChannelSidebarProps) {
  const [search, setSearch] = useState("");
  const [channelsOpen, setChannelsOpen] = useState(true);
  const [dmsOpen, setDmsOpen] = useState(true);

  const filtered = channels.filter(c =>
    !search || c.name.toLowerCase().includes(search.toLowerCase())
  );

  const regularChannels = filtered.filter(c => c.type === 'channel' || c.type === 'support');
  const dms = filtered.filter(c => c.type !== 'channel' && c.type !== 'support');

  const ChannelRow = ({ channel }: { channel: FirmChannel }) => {
    const unread = unreadByChannel.get(channel.id) ?? 0;
    const isActive = activeChannelId === channel.id;
    return (
      <button
        onClick={() => onSelectChannel(channel.id)}
        className={cn(
          "w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors text-left",
          isActive
            ? "bg-muted text-foreground font-medium"
            : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
        )}
      >
        {channel.type === 'channel' || channel.type === 'support' ? (
          <Hash className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <MessageSquare className="h-3.5 w-3.5 shrink-0" />
        )}
        <span className={cn("truncate flex-1", unread > 0 && "font-semibold text-foreground")}>{channel.name}</span>
        {unread > 0 && (
          <span className="ml-auto shrink-0 min-w-[18px] h-[18px] bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center px-1">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex flex-col h-full border-r">
      <div className="p-4 border-b space-y-3">
        <div className="flex items-center justify-between">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-1 px-2 font-semibold text-lg">
                Messages
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="bg-popover">
              <DropdownMenuItem disabled>
                <MessageSquare className="h-4 w-4 mr-2" />
                Messages
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onSwitchToAnnouncements}>
                <FileText className="h-4 w-4 mr-2" />
                Announcements
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="ghost" className="h-8 w-8">
                  <Plus className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onNewChannel('channel')}>
                  <Hash className="h-4 w-4 mr-2" />
                  New Channel
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onNewChannel('dm')}>
                  <MessageSquare className="h-4 w-4 mr-2" />
                  New Direct Message
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search channels..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 rounded-full text-xs"
          />
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {/* Overview row */}
          <button
            onClick={onSelectOverview}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors text-left",
              isOverview
                ? "bg-muted text-foreground font-medium"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            )}
          >
            <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
            <span>Overview</span>
          </button>

          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2 px-3 py-1.5">
                <Skeleton className="h-3.5 w-3.5 rounded" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))
          ) : (
            <>
              {/* Channels section */}
              {regularChannels.length > 0 && (
                <div>
                  <button
                    onClick={() => setChannelsOpen(o => !o)}
                    className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-muted-foreground uppercase tracking-wide w-full hover:text-foreground transition-colors"
                  >
                    {channelsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    Channels
                  </button>
                  {channelsOpen && regularChannels.map(c => <ChannelRow key={c.id} channel={c} />)}
                </div>
              )}

              {/* DMs section */}
              {dms.length > 0 && (
                <div>
                  <button
                    onClick={() => setDmsOpen(o => !o)}
                    className="flex items-center gap-1 px-2 py-1 text-xs font-semibold text-muted-foreground uppercase tracking-wide w-full hover:text-foreground transition-colors"
                  >
                    {dmsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    Direct Messages
                  </button>
                  {dmsOpen && dms.map(c => <ChannelRow key={c.id} channel={c} />)}
                </div>
              )}

              {channels.length === 0 && !loading && (
                <div className="px-3 py-6 text-center">
                  <p className="text-xs text-muted-foreground">No channels yet</p>
                  <Button size="sm" variant="outline" className="mt-2 text-xs h-7 rounded-full" onClick={() => onNewChannel('channel')}>
                    <Plus className="h-3 w-3 mr-1" />
                    Create a channel
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
