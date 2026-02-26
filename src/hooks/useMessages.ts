import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  content: string;
  html_content?: string | null;
  subject?: string | null;
  message_type?: string | null;  // 'accept', 'reject', or null
  created_at: string;
  updated_at: string;
  is_external: boolean;
  external_sender_name: string | null;
  sender?: {
    full_name: string | null;
    avatar_url: string | null;
    email: string;
  };
}

export function useMessages(conversationId: string | null) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchMessages = useCallback(async () => {
    if (!conversationId || !user) return;

    try {
      setLoading(true);
      
      const { data, error: fetchError } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (fetchError) throw fetchError;

      // Get sender profiles
      const messagesWithSenders = await Promise.all(
        (data || []).map(async (msg) => {
          if (msg.sender_id) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('full_name, avatar_url, email')
              .eq('user_id', msg.sender_id)
              .single();

            return {
              ...msg,
              sender: profile || undefined
            };
          }
          return msg;
        })
      );

      setMessages(messagesWithSenders);
    } catch (err) {
      console.error('Error fetching messages:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch messages');
    } finally {
      setLoading(false);
    }
  }, [conversationId, user]);

  const sendMessage = async (content: string, conversation?: { type?: string }, htmlContent?: string) => {
    if (!conversationId || !content.trim()) return null;

    // Get fresh user from Supabase auth instead of React state (fixes impersonation bug)
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) return null;

    try {
      const { data, error: sendError } = await supabase
        .from('messages')
        .insert({
          conversation_id: conversationId,
          sender_id: currentUser.id,
          content: content.trim(),
          html_content: htmlContent || null
        })
        .select()
        .single();

      if (sendError) throw sendError;

      // Update conversation updated_at
      await supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', conversationId);

      // Update last_read_at so the message we just sent doesn't count as unread
      await supabase
        .from('conversation_participants')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', conversationId)
        .eq('user_id', currentUser.id);

      // If this is an external conversation, forward to AbiVC
      if (conversation?.type === 'external') {
        try {
          const { error: forwardError } = await supabase.functions.invoke('send-external-message', {
            body: {
              conversation_id: conversationId,
              message_id: data.id,
              content: content.trim()
            }
          });

          if (forwardError) {
            console.error('Failed to forward message to external platform:', forwardError);
            // Don't throw - message was saved locally, external forward is secondary
          }
        } catch (forwardErr) {
          console.error('Error forwarding message:', forwardErr);
        }
      }

      return data;
    } catch (err) {
      console.error('Error sending message:', err);
      throw err;
    }
  };

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Subscribe to realtime messages
  useEffect(() => {
    if (!conversationId || !user) return;

    const channel = supabase
      .channel(`messages-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`
        },
        async (payload) => {
          const newMessage = payload.new as Message;
          
          // Get sender profile if exists
          if (newMessage.sender_id) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('full_name, avatar_url, email')
              .eq('user_id', newMessage.sender_id)
              .single();

            newMessage.sender = profile || undefined;
          }

          setMessages(prev => [...prev, newMessage]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, user]);

  return {
    messages,
    loading,
    error,
    sendMessage,
    refetch: fetchMessages
  };
}
