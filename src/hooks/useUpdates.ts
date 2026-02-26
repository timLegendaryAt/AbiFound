import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type UpdateTag = 'funding' | 'product' | 'partnership' | 'team' | 'market' | 'milestone';
export type UpdatePriority = 'high' | 'medium' | 'low';

export interface Update {
  id: string;
  author_id: string;
  title: string;
  content: string;
  status: 'draft' | 'sent' | 'scheduled';
  tag: UpdateTag;
  priority: UpdatePriority;
  scheduled_for: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
  external_update_id: string | null;
  synced_at: string | null;
  sync_error: string | null;
  image_url?: string | null;
  author?: {
    full_name: string | null;
    avatar_url: string | null;
    email: string;
  };
}

export const UPDATE_TAGS: { value: UpdateTag; label: string }[] = [
  { value: 'funding', label: 'Funding' },
  { value: 'product', label: 'Product' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'team', label: 'Team' },
  { value: 'market', label: 'Market' },
  { value: 'milestone', label: 'Milestone' },
];

export const UPDATE_PRIORITIES: { value: UpdatePriority; label: string }[] = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export function useUpdates() {
  const { user } = useAuth();
  const [updates, setUpdates] = useState<Update[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const uploadUpdateImage = useCallback(async (file: File): Promise<string | null> => {
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) return null;

    const ext = file.name.split('.').pop();
    const filePath = `${currentUser.id}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('update-images')
      .upload(filePath, file);

    if (uploadError) {
      console.error('Image upload failed:', uploadError);
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('update-images')
      .getPublicUrl(filePath);

    return publicUrl;
  }, []);

  const fetchUpdates = useCallback(async () => {
    if (!user) return;

    try {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from('updates')
        .select('*')
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;

      // Fetch author info separately
      const authorIds = [...new Set(data?.map(u => u.author_id) || [])];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, avatar_url, email')
        .in('user_id', authorIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      const updatesWithAuthors = (data || []).map(update => ({
        ...update,
        tag: update.tag as UpdateTag,
        priority: update.priority as UpdatePriority,
        author: profileMap.get(update.author_id) 
          ? {
              full_name: profileMap.get(update.author_id)!.full_name,
              avatar_url: profileMap.get(update.author_id)!.avatar_url,
              email: profileMap.get(update.author_id)!.email,
            }
          : undefined,
      }));

      setUpdates(updatesWithAuthors);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch updates');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const syncToAbiVC = useCallback(async (updateId: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const { data, error } = await supabase.functions.invoke('send-external-update', {
        body: { update_id: updateId },
      });

      if (error) {
        console.error('Sync error:', error);
        return { success: false, error: error.message };
      }

      if (data?.skipped) {
        console.log('Sync skipped:', data.reason);
        return { success: true }; // Not an error, just skipped
      }

      if (!data?.success) {
        return { success: false, error: data?.error || 'Unknown sync error' };
      }

      return { success: true };
    } catch (err) {
      console.error('Sync exception:', err);
      return { success: false, error: err instanceof Error ? err.message : 'Sync failed' };
    }
  }, []);

  const createUpdate = useCallback(async (
    title: string,
    content: string,
    tag: UpdateTag = 'milestone',
    priority: UpdatePriority = 'medium',
    scheduledFor?: Date,
    imageUrl?: string | null
  ): Promise<Update | null> => {
    // Get fresh user from Supabase auth instead of React state (fixes impersonation bug)
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) return null;

    try {
      const status = scheduledFor ? 'scheduled' : 'sent';
      const { data, error: insertError } = await supabase
        .from('updates')
        .insert({
          author_id: currentUser.id,
          title,
          content,
          tag,
          priority,
          status,
          scheduled_for: scheduledFor?.toISOString() || null,
          sent_at: scheduledFor ? null : new Date().toISOString(),
          image_url: imageUrl || null,
        })
        .select()
        .single();

      if (insertError) throw insertError;
      
      // Sync to AbiVC (fire and forget, but log errors)
      if (data && status === 'sent') {
        syncToAbiVC(data.id).then(result => {
          if (!result.success) {
            console.warn('Failed to sync update to AbiVC:', result.error);
          }
        });
      }

      await fetchUpdates();
      return data ? {
        ...data,
        tag: data.tag as UpdateTag,
        priority: data.priority as UpdatePriority,
      } : null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create update');
      return null;
    }
  }, [fetchUpdates, syncToAbiVC]);

  const updateUpdate = useCallback(async (
    id: string,
    title: string,
    content: string,
    tag: UpdateTag = 'milestone',
    priority: UpdatePriority = 'medium',
    scheduledFor?: Date,
    imageUrl?: string | null
  ): Promise<Update | null> => {
    // Get fresh user from Supabase auth instead of React state (fixes impersonation bug)
    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) return null;

    try {
      const status = scheduledFor ? 'scheduled' : 'sent';
      const { data, error: updateError } = await supabase
        .from('updates')
        .update({
          title,
          content,
          tag,
          priority,
          status,
          scheduled_for: scheduledFor?.toISOString() || null,
          sent_at: scheduledFor ? null : new Date().toISOString(),
          image_url: imageUrl !== undefined ? (imageUrl || null) : undefined,
          // Reset sync status on update
          synced_at: null,
          sync_error: null,
        })
        .eq('id', id)
        .select()
        .single();

      if (updateError) throw updateError;
      
      // Re-sync to AbiVC
      if (data && status === 'sent') {
        syncToAbiVC(data.id).then(result => {
          if (!result.success) {
            console.warn('Failed to sync update to AbiVC:', result.error);
          }
        });
      }

      await fetchUpdates();
      return data ? {
        ...data,
        tag: data.tag as UpdateTag,
        priority: data.priority as UpdatePriority,
      } : null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
      return null;
    }
  }, [fetchUpdates, syncToAbiVC]);

  const deleteUpdate = useCallback(async (id: string): Promise<boolean> => {
    try {
      const { error: deleteError } = await supabase
        .from('updates')
        .delete()
        .eq('id', id);

      if (deleteError) throw deleteError;
      
      await fetchUpdates();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete update');
      return false;
    }
  }, [fetchUpdates]);

  const retrySyncUpdate = useCallback(async (id: string): Promise<{ success: boolean; error?: string }> => {
    const result = await syncToAbiVC(id);
    if (result.success) {
      await fetchUpdates();
    }
    return result;
  }, [syncToAbiVC, fetchUpdates]);

  useEffect(() => {
    fetchUpdates();
  }, [fetchUpdates]);

  // Real-time subscription
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('updates-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'updates',
        },
        () => {
          fetchUpdates();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, fetchUpdates]);

  return {
    updates,
    loading,
    error,
    createUpdate,
    updateUpdate,
    deleteUpdate,
    retrySyncUpdate,
    uploadUpdateImage,
    refetch: fetchUpdates,
  };
}
