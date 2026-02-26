import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface CompanyMember {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string;
  avatar_url: string | null;
  company_role: 'owner' | 'admin' | 'member' | null;
}

export function useCompanyMembers() {
  const { company } = useAuth();

  return useQuery({
    queryKey: ['company-members', company?.id],
    queryFn: async () => {
      if (!company?.id) return [];

      const { data, error } = await supabase
        .from('profiles')
        .select('id, user_id, full_name, email, avatar_url, company_role')
        .eq('company_id', company.id)
        .order('full_name', { ascending: true });

      if (error) throw error;
      return data as CompanyMember[];
    },
    enabled: !!company?.id,
  });
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}
