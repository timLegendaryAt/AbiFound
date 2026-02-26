import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface GoogleCalendarConnectionStatus {
  connected: boolean;
  email?: string;
  domain?: string;
  isExpired?: boolean;
}

export function useGoogleCalendarConnection() {
  const { company } = useAuth();
  const queryClient = useQueryClient();
  const companyId = company?.id;

  const { data: status, isLoading } = useQuery<GoogleCalendarConnectionStatus>({
    queryKey: ["google-calendar-connection", companyId],
    queryFn: async () => {
      if (!companyId) return { connected: false };

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { connected: false };

      const { data, error } = await supabase
        .from("company_oauth_tokens" as any)
        .select("id, expires_at, metadata, refresh_token")
        .eq("company_id", companyId)
        .eq("provider", "google_calendar")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) {
        console.error("Error checking Google connection:", error);
        return { connected: false };
      }

      if (!data) return { connected: false };

      // Only truly expired/broken if there's no refresh_token — the sync function
      // will automatically refresh the access token, so expires_at alone doesn't mean disconnected.
      const hasRefreshToken = !!(data as any).refresh_token;
      const isExpired = !hasRefreshToken;
      const meta = (data as any).metadata as { email?: string } | null;
      const email = meta?.email;
      const domain = email?.split("@")[1];

      return { connected: true, isExpired, email, domain };
    },
    enabled: !!companyId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["google-calendar-connection"] });
  };

  return {
    isConnected: status?.connected && !status?.isExpired,
    isExpired: status?.isExpired,
    isLoading,
    email: status?.email,
    domain: status?.domain,
    invalidate,
  };
}
