import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type ChannelType = 'channel' | 'dm' | 'group' | 'founder_dm' | 'support';

export interface FirmChannel {
  id: string;
  organization_id: string;
  name: string;
  type: ChannelType;
  participants: string[];
  company_id: string | null;
  founder_name: string | null;
  created_at: string;
  updated_at: string;
  last_message_at: string | null;
  last_message_preview: string | null;
  related_organization_id: string | null;
  related_user_id: string | null;
  created_by_user_id: string | null;
}

export function useFirmChannels() {
  const queryClient = useQueryClient();
  const { user, company } = useAuth();
  const userId = user?.id;
  const organizationId = company?.id;

  const {
    data: channels = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['firm-channels', organizationId, userId],
    queryFn: async () => {
      if (!organizationId || !userId) return [];
      const { data, error } = await supabase
        .from('firm_channels')
        .select('*')
        .or(`organization_id.eq.${organizationId},participants.cs.{${userId}}`)
        .order('last_message_at', { ascending: false, nullsFirst: false });
      if (error) throw error;
      return data as FirmChannel[];
    },
    enabled: !!organizationId && !!userId,
  });

  const handleRealtimePayload = (payload: any) => {
    const qk = ['firm-channels', organizationId, userId];
    if (payload.eventType === 'INSERT') {
      queryClient.setQueryData<FirmChannel[]>(qk, (old = []) => [payload.new as FirmChannel, ...old]);
    } else if (payload.eventType === 'UPDATE') {
      queryClient.setQueryData<FirmChannel[]>(qk, (old = []) => {
        const updated = old.map(c =>
          c.id === (payload.new as FirmChannel).id ? payload.new as FirmChannel : c
        );
        return updated.sort((a, b) => {
          const aTime = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
          const bTime = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
          return bTime - aTime;
        });
      });
    } else if (payload.eventType === 'DELETE') {
      queryClient.setQueryData<FirmChannel[]>(qk, (old = []) =>
        old.filter(c => c.id !== (payload.old as FirmChannel).id)
      );
    }
  };

  useEffect(() => {
    if (!organizationId || !userId) return;

    const orgChannel = supabase
      .channel(`firm-channels-${organizationId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'firm_channels',
        filter: `organization_id=eq.${organizationId}`,
      }, handleRealtimePayload)
      .subscribe();

    return () => {
      supabase.removeChannel(orgChannel);
    };
  }, [organizationId, userId, queryClient]);

  const createChannel = useMutation({
    mutationFn: async (channelData: {
      name: string;
      type: ChannelType;
      participants?: string[];
      company_id?: string;
      founder_name?: string;
      related_user_id?: string;
    }) => {
      if (!organizationId) throw new Error('No company found');
      const { data, error } = await supabase
        .from('firm_channels')
        .insert({
          organization_id: organizationId,
          name: channelData.name,
          type: channelData.type,
          participants: channelData.participants || [],
          company_id: channelData.company_id || null,
          founder_name: channelData.founder_name || null,
          related_user_id: channelData.related_user_id || null,
        })
        .select()
        .single();
      if (error) throw error;
      return data as FirmChannel;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['firm-channels', organizationId, userId] });
    },
    onError: () => {
      toast.error('Failed to create channel');
    },
  });

  const deleteChannel = useMutation({
    mutationFn: async (channelId: string) => {
      const { error } = await supabase.from('firm_channels').delete().eq('id', channelId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Channel deleted');
      queryClient.invalidateQueries({ queryKey: ['firm-channels', organizationId, userId] });
    },
    onError: () => {
      toast.error('Failed to delete channel');
    },
  });

  return {
    channels,
    isLoading,
    error,
    organizationId,
    createChannel,
    deleteChannel,
  };
}
