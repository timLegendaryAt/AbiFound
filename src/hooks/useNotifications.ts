import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  content: string;
  type: string;
  status: 'unread' | 'read' | 'saved' | 'archived';
  reference_type: string | null;
  reference_id: string | null;
  created_at: string;
  read_at: string | null;
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  const fetchNotifications = async () => {
    if (!user) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const { data, error: fetchError } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      
      setNotifications((data as Notification[]) || []);
    } catch (err) {
      console.error('Error fetching notifications:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch notifications');
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id: string): Promise<boolean> => {
    try {
      const { error: updateError } = await supabase
        .from('notifications')
        .update({ status: 'read', read_at: new Date().toISOString() })
        .eq('id', id);

      if (updateError) throw updateError;
      
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, status: 'read' as const, read_at: new Date().toISOString() } : n)
      );
      return true;
    } catch (err) {
      console.error('Error marking notification as read:', err);
      return false;
    }
  };

  const saveNotification = async (id: string): Promise<boolean> => {
    try {
      const { error: updateError } = await supabase
        .from('notifications')
        .update({ status: 'saved' })
        .eq('id', id);

      if (updateError) throw updateError;
      
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, status: 'saved' as const } : n)
      );
      return true;
    } catch (err) {
      console.error('Error saving notification:', err);
      return false;
    }
  };

  const archiveNotification = async (id: string): Promise<boolean> => {
    try {
      const { error: updateError } = await supabase
        .from('notifications')
        .update({ status: 'archived' })
        .eq('id', id);

      if (updateError) throw updateError;
      
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, status: 'archived' as const } : n)
      );
      return true;
    } catch (err) {
      console.error('Error archiving notification:', err);
      return false;
    }
  };

  const deleteNotification = async (id: string): Promise<boolean> => {
    try {
      const { error: deleteError } = await supabase
        .from('notifications')
        .delete()
        .eq('id', id);

      if (deleteError) throw deleteError;
      
      setNotifications(prev => prev.filter(n => n.id !== id));
      return true;
    } catch (err) {
      console.error('Error deleting notification:', err);
      return false;
    }
  };

  const markAllAsRead = async (): Promise<boolean> => {
    const unreadIds = notifications.filter(n => n.status === 'unread').map(n => n.id);
    if (unreadIds.length === 0) return true;

    try {
      const { error: updateError } = await supabase
        .from('notifications')
        .update({ status: 'read', read_at: new Date().toISOString() })
        .in('id', unreadIds);

      if (updateError) throw updateError;

      setNotifications(prev =>
        prev.map(n =>
          unreadIds.includes(n.id)
            ? { ...n, status: 'read' as const, read_at: new Date().toISOString() }
            : n
        )
      );
      return true;
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
      return false;
    }
  };

  useEffect(() => {
    fetchNotifications();

    if (!user) return;

    const channel = supabase
      .channel('notifications-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Helper getters for filtered notifications
  const newNotifications = notifications.filter(n => n.status === 'unread' || n.status === 'read');
  const savedNotifications = notifications.filter(n => n.status === 'saved');
  const archivedNotifications = notifications.filter(n => n.status === 'archived');

  return {
    notifications,
    newNotifications,
    savedNotifications,
    archivedNotifications,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    saveNotification,
    archiveNotification,
    deleteNotification,
    refetch: fetchNotifications,
  };
}
