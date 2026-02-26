import { useState } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { FirmChannelSidebar } from '@/components/messages/firm/FirmChannelSidebar';
import { FirmChannelThread } from '@/components/messages/firm/FirmChannelThread';
import { NewFirmChannelView } from '@/components/messages/firm/NewFirmChannelView';
import { UpdatesList } from '@/components/messages/UpdatesList';
import { UpdateEditor } from '@/components/messages/UpdateEditor';
import { UpdateDetails } from '@/components/messages/UpdateDetails';
import { useFirmChannels } from '@/hooks/useFirmChannels';
import { useSearchFirmMessages } from '@/hooks/useFirmMessages';
import { useUpdates } from '@/hooks/useUpdates';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/input';
import { Hash, Search, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { toast } from 'sonner';

type NewChannelMode = 'channel' | 'dm' | null;
type ViewMode = 'messages' | 'announcements';

function MessagesOverview({
  organizationId,
  onSelectChannel,
}: {
  organizationId: string | undefined;
  onSelectChannel: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const { data: results = [], isLoading } = useSearchFirmMessages(organizationId, query);

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b shrink-0">
        <h2 className="font-semibold text-base mb-3">Communication Overview</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search all messages..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="pl-9 h-9 rounded-full"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {!query.trim() ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-6 py-12">
            <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
              <Hash className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-foreground">Select a channel to start messaging</p>
            <p className="text-xs text-muted-foreground mt-1">Or search across all messages above</p>
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-6">
            <p className="text-sm text-muted-foreground">No messages found for "{query}"</p>
          </div>
        ) : (
          <div className="divide-y">
            {results.map(msg => (
              <button
                key={msg.id}
                onClick={() => onSelectChannel(msg.channel_id)}
                className="w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-baseline gap-2 mb-0.5">
                  <span className="text-sm font-medium truncate">{msg.sender_name}</span>
                  <span className="text-xs text-muted-foreground shrink-0">in #{msg.channel_name}</span>
                  <span className="text-xs text-muted-foreground shrink-0 ml-auto">
                    {format(new Date(msg.created_at), 'MMM d, h:mm a')}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {msg.content.replace(/<[^>]*>/g, '')}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Messages() {
  const { user, company } = useAuth();
  const { channels, isLoading: channelsLoading } = useFirmChannels();
  const { updates, loading: updatesLoading, createUpdate, updateUpdate, deleteUpdate } = useUpdates();

  const organizationId = company?.id;
  const userId = user?.id;

  const { data: allUnreadMessages = [] } = useQuery({
    queryKey: ['firm-messages-unread', organizationId, userId],
    queryFn: async () => {
      if (!organizationId || !userId) return [];
      const { data, error } = await supabase
        .from('firm_messages')
        .select('id, channel_id, read_by')
        .eq('organization_id', organizationId);
      if (error) throw error;
      return (data || []).filter((m: any) => !((m.read_by as string[]) || []).includes(userId));
    },
    enabled: !!organizationId && !!userId,
    refetchInterval: 30000,
  });

  const unreadByChannel = new Map<string, number>();
  for (const msg of allUnreadMessages) {
    const prev = unreadByChannel.get(msg.channel_id) ?? 0;
    unreadByChannel.set(msg.channel_id, prev + 1);
  }

  const [mode, setMode] = useState<ViewMode>('messages');
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [isOverview, setIsOverview] = useState(true);
  const [newChannelMode, setNewChannelMode] = useState<NewChannelMode>(null);

  // Announcements state
  const [activeUpdateId, setActiveUpdateId] = useState<string | null>(null);
  const [isEditingUpdate, setIsEditingUpdate] = useState(false);
  const [isNewUpdate, setIsNewUpdate] = useState(false);

  const activeChannel = channels.find(c => c.id === activeChannelId) || null;
  const activeUpdate = updates.find(u => u.id === activeUpdateId) || null;

  const handleSelectChannel = (id: string) => {
    setActiveChannelId(id);
    setIsOverview(false);
    setNewChannelMode(null);
  };

  const handleSelectOverview = () => {
    setActiveChannelId(null);
    setIsOverview(true);
    setNewChannelMode(null);
  };

  const handleSwitchToAnnouncements = () => {
    setMode('announcements');
    setActiveUpdateId(null);
    setIsEditingUpdate(false);
    setIsNewUpdate(false);
  };

  const handleSwitchToMessages = () => {
    setMode('messages');
  };

  const handleSaveUpdate = async (
    title: string,
    content: string,
    tag: any,
    priority: any,
    scheduledFor?: Date,
    imageUrl?: string | null
  ) => {
    if (isEditingUpdate && activeUpdateId) {
      await updateUpdate(activeUpdateId, title, content, tag, priority, scheduledFor, imageUrl);
      setIsEditingUpdate(false);
      toast.success('Announcement updated');
    } else {
      await createUpdate(title, content, tag, priority, scheduledFor, imageUrl);
      setIsNewUpdate(false);
      toast.success('Announcement posted');
    }
  };

  const handleDeleteUpdate = async () => {
    if (!activeUpdateId) return;
    await deleteUpdate(activeUpdateId);
    setActiveUpdateId(null);
    toast.success('Announcement deleted');
  };

  const messagesMainVisible = activeChannelId || isOverview || newChannelMode;

  if (mode === 'announcements') {
    return (
      <AppLayout>
        <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
          {/* Announcements Sidebar */}
          <div className="w-80 shrink-0">
            <UpdatesList
              updates={updates}
              activeUpdateId={activeUpdateId}
              onSelectUpdate={(id) => { setActiveUpdateId(id); setIsEditingUpdate(false); setIsNewUpdate(false); }}
              loading={updatesLoading}
              onNewUpdate={() => { setActiveUpdateId(null); setIsNewUpdate(true); setIsEditingUpdate(false); }}
              onSwitchToMessages={handleSwitchToMessages}
            />
          </div>

          {/* Main Content */}
          <div className="flex-1 flex min-w-0">
            {isNewUpdate || isEditingUpdate ? (
              <div className="flex-1">
                <UpdateEditor
                  update={isEditingUpdate ? activeUpdate : null}
                  onSave={handleSaveUpdate}
                  onBack={() => { setIsNewUpdate(false); setIsEditingUpdate(false); }}
                />
              </div>
            ) : activeUpdate ? (
              <div className="flex-1">
                <UpdateDetails
                  update={activeUpdate}
                  onClose={() => setActiveUpdateId(null)}
                  onEdit={() => setIsEditingUpdate(true)}
                  onDelete={handleDeleteUpdate}
                />
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
                Select an announcement or create a new one
              </div>
            )}
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="h-[calc(100vh-128px)] flex bg-background rounded-3xl border overflow-hidden">
        {/* Left Sidebar */}
        <div className={cn('w-64 shrink-0', 'max-lg:absolute max-lg:inset-0 max-lg:w-full max-lg:z-10 max-lg:bg-background', messagesMainVisible && 'max-lg:hidden')}>
          <FirmChannelSidebar
            channels={channels}
            activeChannelId={activeChannelId}
            isOverview={isOverview}
            onSelectChannel={handleSelectChannel}
            onSelectOverview={handleSelectOverview}
            loading={channelsLoading}
            onNewChannel={(type) => { setNewChannelMode(type); setActiveChannelId(null); setIsOverview(false); }}
            unreadByChannel={unreadByChannel}
            onSwitchToAnnouncements={handleSwitchToAnnouncements}
          />
        </div>

        {/* Main Content */}
        <div className={cn('flex-1 flex flex-col min-w-0', !messagesMainVisible && 'max-lg:hidden')}>
          {newChannelMode ? (
            <NewFirmChannelView
              channelType={newChannelMode}
              onBack={() => { setNewChannelMode(null); setIsOverview(true); }}
              onChannelCreated={(id) => { setActiveChannelId(id); setIsOverview(false); setNewChannelMode(null); }}
            />
          ) : activeChannel ? (
            <FirmChannelThread channel={activeChannel} />
          ) : (
            <MessagesOverview
              organizationId={organizationId}
              onSelectChannel={handleSelectChannel}
            />
          )}
        </div>
      </div>
    </AppLayout>
  );
}
