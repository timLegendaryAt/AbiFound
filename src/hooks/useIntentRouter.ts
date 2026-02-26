import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const ACTION_ROUTER_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/action-router`;

export function useIntentRouter() {
  const { company } = useAuth();

  const routeAction = useCallback(
    async (messages: Array<{ role: string; content: string }>): Promise<{ needs_action: boolean }> => {
      if (!company?.id) {
        return { needs_action: false };
      }

      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) {
          return { needs_action: false };
        }

        const resp = await fetch(ACTION_ROUTER_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            messages: messages.slice(-3),
          }),
        });

        if (!resp.ok) {
          console.error('Action router failed:', resp.status);
          return { needs_action: false };
        }

        return await resp.json();
      } catch (e) {
        console.error('Action router error:', e);
        return { needs_action: false };
      }
    },
    [company?.id]
  );

  return { routeAction };
}
