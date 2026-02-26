import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface Conversation {
  id: string;
  created_at: string;
  updated_at: string;
  title: string | null;
  type: 'direct' | 'group' | 'external';
  external_source: string | null;
  external_channel_id: string | null;
  external_organization_id: string | null;
  external_logo_url?: string | null;
  external_org_name?: string | null;
  participants: {
    user_id: string;
    full_name: string | null;
    avatar_url: string | null;
    email: string;
  }[];
  last_message?: {
    content: string;
    created_at: string;
    sender_id: string | null;
    is_external?: boolean;
    external_sender_name?: string | null;
  };
  unread_count: number;
}

export function useConversations() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConversations = async () => {
    if (!user) return;

    try {
      setLoading(true);
      
      // Get conversations the user is part of
      const { data: convData, error: convError } = await supabase
        .from('conversations')
        .select(`
          id,
          created_at,
          updated_at,
          title,
          type,
          external_source,
          external_channel_id,
          external_organization_id
        `)
        .neq('external_source', 'email')
        .order('updated_at', { ascending: false });

      if (convError) throw convError;

      // For each conversation, get participants and last message
      const conversationsWithDetails = await Promise.all(
        (convData || []).map(async (conv) => {
          // Get participant profiles using SECURITY DEFINER function
          // This allows cross-company profile visibility for conversation participants
          const { data: participantProfiles } = await supabase
            .rpc('get_conversation_participant_profiles', { 
              p_conversation_id: conv.id 
            });
          
          const profiles = (participantProfiles || []).map((p: { user_id: string; full_name: string | null; avatar_url: string | null; email: string }) => ({
            user_id: p.user_id,
            full_name: p.full_name || null,
            avatar_url: p.avatar_url || null,
            email: p.email || ''
          }));

          // Get last message
          const { data: lastMessage } = await supabase
            .from('messages')
            .select('content, created_at, sender_id, is_external, external_sender_name')
            .eq('conversation_id', conv.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

          // Get user's last read time
          const { data: participation } = await supabase
            .from('conversation_participants')
            .select('last_read_at')
            .eq('conversation_id', conv.id)
            .eq('user_id', user.id)
            .single();

          // Count unread messages
          const { count: unreadCount } = await supabase
            .from('messages')
            .select('*', { count: 'exact', head: true })
            .eq('conversation_id', conv.id)
            .gt('created_at', participation?.last_read_at || '1970-01-01');

          // For external conversations, try to get the organization name and logo
          let externalLogoUrl: string | null = null;
          let externalOrgName: string | null = null;
          if (conv.type === 'external' && conv.external_organization_id) {
            const { data: org } = await supabase
              .from('external_organizations')
              .select('logo_url, name')
              .eq('external_id', conv.external_organization_id)
              .maybeSingle();
            externalLogoUrl = org?.logo_url || null;
            externalOrgName = org?.name || null;
          }

          return {
            ...conv,
            type: conv.type as 'direct' | 'group' | 'external',
            participants: profiles,
            last_message: lastMessage || undefined,
            unread_count: unreadCount || 0,
            external_logo_url: externalLogoUrl,
            external_org_name: externalOrgName
          };
        })
      );

      setConversations(conversationsWithDetails);
    } catch (err) {
      console.error('Error fetching conversations:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch conversations');
    } finally {
      setLoading(false);
    }
  };

  const createConversation = async (participantIds: string[], title?: string, type: 'direct' | 'group' = 'direct') => {
    if (!user) return null;

    try {
      // Create the conversation
      const { data: conv, error: convError } = await supabase
        .from('conversations')
        .insert({
          title: title || null,
          type,
          created_by: user.id
        })
        .select()
        .single();

      if (convError) throw convError;

      // Add current user as participant first
      const { error: selfParticipantError } = await supabase
        .from('conversation_participants')
        .insert({
          conversation_id: conv.id,
          user_id: user.id
        });

      if (selfParticipantError) throw selfParticipantError;

      // Add other participants
      const participantInserts = participantIds
        .filter(id => id !== user.id)
        .map(userId => ({
          conversation_id: conv.id,
          user_id: userId
        }));

      if (participantInserts.length > 0) {
        const { error: participantError } = await supabase
          .from('conversation_participants')
          .insert(participantInserts);

        if (participantError) throw participantError;
      }

      await fetchConversations();
      return conv;
    } catch (err) {
      console.error('Error creating conversation:', err);
      throw err;
    }
  };

  const markAsRead = async (conversationId: string) => {
    if (!user) return;

    try {
      await supabase
        .from('conversation_participants')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', conversationId)
        .eq('user_id', user.id);

      // Update local state
      setConversations(prev => 
        prev.map(c => 
          c.id === conversationId ? { ...c, unread_count: 0 } : c
        )
      );
    } catch (err) {
      console.error('Error marking as read:', err);
    }
  };

  const createConversationWithMessage = async (
    participantIds: string[],
    initialMessage: string
  ) => {
    if (!user) return null;

    try {
      // Determine conversation type based on participant count
      const type = participantIds.length > 1 ? 'group' : 'direct';
      
      // 1. Create the conversation
      const conv = await createConversation(participantIds, undefined, type);
      if (!conv) throw new Error('Failed to create conversation');

      // 2. Send the first message
      const { error: messageError } = await supabase
        .from('messages')
        .insert({
          conversation_id: conv.id,
          sender_id: user.id,
          content: initialMessage
        });

      if (messageError) throw messageError;

      // 3. Refetch conversations to update the list
      await fetchConversations();
      
      return conv;
    } catch (err) {
      console.error('Error creating conversation with message:', err);
      throw err;
    }
  };

  useEffect(() => {
    fetchConversations();
  }, [user]);

  // Subscribe to realtime updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('conversations-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages'
        },
        () => {
          fetchConversations();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversations'
        },
        () => {
          fetchConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const deleteConversation = async (conversationId: string) => {
    if (!user) return;

    try {
      // Delete messages first
      const { error: msgError } = await supabase
        .from('messages')
        .delete()
        .eq('conversation_id', conversationId);
      if (msgError) throw msgError;

      // Delete participants
      const { error: partError } = await supabase
        .from('conversation_participants')
        .delete()
        .eq('conversation_id', conversationId);
      if (partError) throw partError;

      // Delete conversation
      const { error: convError } = await supabase
        .from('conversations')
        .delete()
        .eq('id', conversationId);
      if (convError) throw convError;

      // Update local state
      setConversations(prev => prev.filter(c => c.id !== conversationId));
    } catch (err) {
      console.error('Error deleting conversation:', err);
      throw err;
    }
  };

  return {
    conversations,
    loading,
    error,
    createConversation,
    createConversationWithMessage,
    markAsRead,
    deleteConversation,
    refetch: fetchConversations
  };
}
