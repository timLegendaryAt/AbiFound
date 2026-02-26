import { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface FirmMessage {
  id: string;
  channel_id: string;
  organization_id: string;
  sender_id: string | null;
  sender_name: string;
  sender_avatar_url: string | null;
  content: string;
  is_from_founder: boolean;
  metadata: Record<string, any>;
  created_at: string;
  read_by: string[];
  edited_at: string | null;
  is_edited: boolean;
}

export interface SearchedMessage extends FirmMessage {
  channel_name: string;
}

// Module-level set so it persists across re-renders/channel switches
export const manuallyMarkedUnreadChannels = new Set<string>();

export function useSearchFirmMessages(organizationId: string | undefined, query: string) {
  const [debounced, setDebounced] = useState(query);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  return useQuery({
    queryKey: ['firm-messages-search', organizationId, debounced],
    queryFn: async (): Promise<SearchedMessage[]> => {
      if (!organizationId || !debounced.trim()) return [];
      const { data, error } = await supabase
        .from('firm_messages')
        .select('*, firm_channels!inner(name, organization_id)')
        .eq('organization_id', organizationId)
        .ilike('content', `%${debounced}%`)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data || []).map((row: any) => ({
        ...row,
        channel_name: row.firm_channels?.name ?? '',
      }));
    },
    enabled: !!organizationId && !!debounced.trim(),
  });
}

export function useFirmMessages(channelId: string | null) {
  const { user, company, profileAvatarUrl } = useAuth();
  const queryClient = useQueryClient();
  const scrollRef = useRef<HTMLDivElement>(null);
  const skipScrollRef = useRef(false);
  const organizationId = company?.id;
  const userId = user?.id;
  const senderName = user?.user_metadata?.full_name || user?.email || 'Unknown User';

  const { data: messages = [], isLoading, error } = useQuery({
    queryKey: ['firm-messages', channelId],
    queryFn: async () => {
      if (!channelId) return [];
      const { data, error } = await supabase
        .from('firm_messages')
        .select('*')
        .eq('channel_id', channelId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data as FirmMessage[];
    },
    enabled: !!channelId,
  });

  // Compute firstUnreadMessageId
  const firstUnreadMessageId = userId
    ? (messages.find(m => !m.read_by?.includes(userId))?.id ?? null)
    : null;

  // Mark messages as read when viewing channel (unless manually marked unread)
  useEffect(() => {
    if (!channelId || !userId || messages.length === 0) return;
    if (manuallyMarkedUnreadChannels.has(channelId)) return;

    const unreadMessages = messages.filter(m => !m.read_by?.includes(userId));
    if (unreadMessages.length === 0) return;

    const unreadIds = new Set(unreadMessages.map(m => m.id));
    queryClient.setQueryData<FirmMessage[]>(
      ['firm-messages', channelId],
      (old = []) => old.map(m => unreadIds.has(m.id) ? { ...m, read_by: [...(m.read_by || []), userId] } : m)
    );
    const markRead = async () => {
      for (const msg of unreadMessages) {
        await supabase.from('firm_messages').update({ read_by: [...(msg.read_by || []), userId] }).eq('id', msg.id);
      }
      queryClient.invalidateQueries({ queryKey: ['firm-messages-unread', organizationId, userId] });
      queryClient.invalidateQueries({ queryKey: ['unread-message-count'] });
    };
    markRead();
  }, [channelId, userId, messages.length]);

  // Realtime subscription
  useEffect(() => {
    if (!channelId) return;
    const channel = supabase
      .channel(`firm-messages-${channelId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'firm_messages', filter: `channel_id=eq.${channelId}` },
        (payload) => { queryClient.setQueryData<FirmMessage[]>(['firm-messages', channelId], (old = []) => [...old, payload.new as FirmMessage]); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'firm_messages', filter: `channel_id=eq.${channelId}` },
        (payload) => { queryClient.setQueryData<FirmMessage[]>(['firm-messages', channelId], (old = []) => old.map(m => m.id === (payload.new as FirmMessage).id ? payload.new as FirmMessage : m)); })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'firm_messages', filter: `channel_id=eq.${channelId}` },
        (payload) => { queryClient.setQueryData<FirmMessage[]>(['firm-messages', channelId], (old = []) => old.filter(m => m.id !== (payload.old as FirmMessage).id)); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [channelId, queryClient]);

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      if (!channelId || !organizationId || !userId) throw new Error('Missing required data');
      const { data, error } = await supabase
        .from('firm_messages')
        .insert({
          channel_id: channelId,
          organization_id: organizationId,
          sender_id: userId,
          sender_name: senderName,
          sender_avatar_url: profileAvatarUrl || null,
          content,
          is_from_founder: true,
          metadata: {},
          read_by: [userId],
        })
        .select()
        .single();
      if (error) throw error;
      await supabase.from('firm_channels').update({
        last_message_at: new Date().toISOString(),
        last_message_preview: content.replace(/<[^>]*>/g, '').slice(0, 100),
      }).eq('id', channelId);

      // Fire-and-forget: forward message to AbiVC (non-blocking)
      const { data: profile } = await supabase
        .from('profiles')
        .select('email, avatar_url')
        .eq('user_id', userId)
        .single();

      supabase.functions.invoke('send-firm-message-to-abivc', {
        body: {
          message_id: data.id,
          channel_id: channelId,
          company_id: organizationId,
          content,
          sender_name: senderName,
          sender_email: profile?.email || '',
          sender_avatar_url: profile?.avatar_url || null,
        },
      }).catch(err => console.warn('AbiVC forward failed (non-fatal):', err));

      return data as FirmMessage;
    },
    onError: () => { toast.error('Failed to send message'); },
  });

  const editMessage = useMutation({
    mutationFn: async ({ messageId, content }: { messageId: string; content: string }) => {
      const { data, error } = await supabase
        .from('firm_messages')
        .update({ content, is_edited: true, edited_at: new Date().toISOString() })
        .eq('id', messageId).select().single();
      if (error) throw error;
      return data as FirmMessage;
    },
    onError: () => { toast.error('Failed to edit message'); },
  });

  const deleteMessage = useMutation({
    mutationFn: async (messageId: string) => {
      const { error } = await supabase.from('firm_messages').delete().eq('id', messageId);
      if (error) throw error;
    },
    onError: () => { toast.error('Failed to delete message'); },
  });

  const markAsUnread = async (messageId: string) => {
    if (!channelId || !userId) return;
    const messageIndex = messages.findIndex(m => m.id === messageId);
    if (messageIndex === -1) return;

    // Mark this message and all after it as unread for current user
    const toMark = messages.slice(messageIndex);
    manuallyMarkedUnreadChannels.add(channelId);
    skipScrollRef.current = true;

    // Update cache optimistically
    queryClient.setQueryData<FirmMessage[]>(['firm-messages', channelId], (old = []) =>
      old.map(m => toMark.some(tm => tm.id === m.id)
        ? { ...m, read_by: (m.read_by || []).filter(id => id !== userId) }
        : m
      )
    );

    // Persist to DB
    for (const msg of toMark) {
      const newReadBy = (msg.read_by || []).filter(id => id !== userId);
      await supabase.from('firm_messages').update({ read_by: newReadBy }).eq('id', msg.id);
    }

    queryClient.invalidateQueries({ queryKey: ['firm-messages-unread', organizationId, userId] });
    queryClient.invalidateQueries({ queryKey: ['unread-message-count'] });
  };

  return {
    messages, isLoading, error, sendMessage, editMessage, deleteMessage,
    senderName, scrollRef, skipScrollRef, userId, organizationId,
    firstUnreadMessageId, markAsUnread,
  };
}
