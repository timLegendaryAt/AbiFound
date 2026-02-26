import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";

interface Reaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
}

export interface GroupedReaction {
  emoji: string;
  count: number;
  userIds: string[];
}

export function useMessageReactions(channelId: string | null) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ["message-reactions", channelId];

  const { data: reactions = [] } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!channelId) return [];
      const { data, error } = await supabase
        .from("message_reactions")
        .select("*, firm_messages!inner(channel_id)")
        .eq("firm_messages.channel_id", channelId);
      if (error) throw error;
      return (data || []) as unknown as Reaction[];
    },
    enabled: !!channelId,
  });

  useEffect(() => {
    if (!channelId) return;
    const channel = supabase
      .channel(`reactions-${channelId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, () => {
        queryClient.invalidateQueries({ queryKey });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [channelId, queryClient]);

  const getReactionsForMessage = (messageId: string): GroupedReaction[] => {
    const messageReactions = reactions.filter(r => r.message_id === messageId);
    const grouped = new Map<string, string[]>();
    for (const r of messageReactions) {
      const existing = grouped.get(r.emoji) || [];
      existing.push(r.user_id);
      grouped.set(r.emoji, existing);
    }
    return Array.from(grouped.entries()).map(([emoji, userIds]) => ({ emoji, count: userIds.length, userIds }));
  };

  const addReaction = useMutation({
    mutationFn: async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      const { error } = await supabase
        .from("message_reactions")
        .insert({ message_id: messageId, user_id: user!.id, emoji });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const removeReaction = useMutation({
    mutationFn: async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      const { error } = await supabase
        .from("message_reactions")
        .delete()
        .eq("message_id", messageId)
        .eq("user_id", user!.id)
        .eq("emoji", emoji);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const toggleReaction = (messageId: string, emoji: string) => {
    if (!user) return;
    const hasReacted = reactions.some(r => r.message_id === messageId && r.emoji === emoji && r.user_id === user.id);
    if (hasReacted) {
      removeReaction.mutate({ messageId, emoji });
    } else {
      addReaction.mutate({ messageId, emoji });
    }
  };

  return { getReactionsForMessage, toggleReaction, userId: user?.id };
}
